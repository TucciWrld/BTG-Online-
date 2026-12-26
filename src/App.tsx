import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { SlidersHorizontal } from 'lucide-react';
import {
  DEFAULT_TARGET_URL,
  createInitialPreloadStats,
  shouldAutoLockLandscape,
  type PreloadStats,
} from './utils/preloader';
import {
  clearPersistentAssetCache,
  runAssetPreload,
  unlockWebAudio,
} from './lib/preloadEngine';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase';
import { SplashScreen } from './components/SplashScreen';
import {
  HubDrawer,
  type CacheSnapshotRecord,
  type ViewerPrefs,
} from './components/HubDrawer';
import { OrientationOverlay } from './components/OrientationOverlay';
import { OfflineIndicator } from './components/OfflineIndicator';
import type { GarageRenderRecord } from './components/GarageStudioTab';
import type { StrategyQueryRecord } from './components/StrategyLabTab';

const PREFS_STORAGE_KEY = 'btg-online-prefs-v1';

const DEFAULT_PREFS: ViewerPrefs = {
  dataSaverMode: true,
  autoLockLandscape: true,
  ramPreloadEnabled: true,
  vramWarmupEnabled: true,
};

function readLocalPrefs(): ViewerPrefs {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<ViewerPrefs>;
    return {
      dataSaverMode: parsed.dataSaverMode ?? DEFAULT_PREFS.dataSaverMode,
      autoLockLandscape:
        parsed.autoLockLandscape ?? DEFAULT_PREFS.autoLockLandscape,
      ramPreloadEnabled:
        parsed.ramPreloadEnabled ?? DEFAULT_PREFS.ramPreloadEnabled,
      vramWarmupEnabled:
        parsed.vramWarmupEnabled ?? DEFAULT_PREFS.vramWarmupEnabled,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export default function App() {
  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [enteredViewer, setEnteredViewer] = useState(autostart);
  const [hubOpen, setHubOpen] = useState(false);
  const [controlsHidden, setControlsHidden] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const [stats, setStats] = useState<PreloadStats>(createInitialPreloadStats);
  const [prefs, setPrefs] = useState<ViewerPrefs>(readLocalPrefs);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [orientationDismissed, setOrientationDismissed] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cacheSnapshots, setCacheSnapshots] = useState<CacheSnapshotRecord[]>([]);
  const [strategyQueries, setStrategyQueries] = useState<StrategyQueryRecord[]>([]);
  const [garageRenders, setGarageRenders] = useState<GarageRenderRecord[]>([]);

  const preloadAbortRef = useRef<AbortController | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const persistSnapshotIfSignedIn = useCallback(async (result: PreloadStats) => {
    if (!auth.currentUser) return;
    try {
      const response = await authFetch('/api/cache-snapshots', {
        method: 'POST',
        body: JSON.stringify({
          targetUrl: DEFAULT_TARGET_URL,
          cachedAssetsCount: result.completedAssets,
          cachedBytes: result.cachedBytes,
          ramBytes: result.ramBytes,
          vramTexturesWarmed: result.vramTexturesWarmed,
          loadDurationMs: result.durationMs,
        }),
      });
      if (response.ok) {
        const data = (await response.json()) as { snapshot?: CacheSnapshotRecord };
        if (data.snapshot) {
          setCacheSnapshots((prev) => [data.snapshot!, ...prev].slice(0, 8));
        }
      }
    } catch {
      // Ignore background snapshot sync failure
    }
  }, []);

  const startPreload = useCallback(
    async (activePrefs: ViewerPrefs) => {
      preloadAbortRef.current?.abort();
      const controller = new AbortController();
      preloadAbortRef.current = controller;

      const result = await runAssetPreload({
        targetUrl: DEFAULT_TARGET_URL,
        dataSaverMode: activePrefs.dataSaverMode,
        ramPreloadEnabled: activePrefs.ramPreloadEnabled,
        vramWarmupEnabled: activePrefs.vramWarmupEnabled,
        onProgress: (next) => setStats(next),
        signal: controller.signal,
      });

      if (!controller.signal.aborted) {
        void persistSnapshotIfSignedIn(result);
      }
    },
    [persistSnapshotIfSignedIn]
  );

  useEffect(() => {
    void startPreload(prefs);
    return () => preloadAbortRef.current?.abort();
    // Run initial preload once at boot
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Track fullscreen and portrait mobile state
  useEffect(() => {
    const checkViewport = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
      const isTouch =
        window.matchMedia('(pointer: coarse)').matches ||
        navigator.maxTouchPoints > 0;
      const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 900;
      setIsPortraitMobile(Boolean(isTouch && portrait));
      // Hide mobile address bar whenever viewport shifts
      if (window.scrollY > 0) {
        window.scrollTo(0, 0);
      }
    };

    checkViewport();
    window.addEventListener('resize', checkViewport);
    window.addEventListener('orientationchange', checkViewport);
    document.addEventListener('fullscreenchange', checkViewport);
    return () => {
      window.removeEventListener('resize', checkViewport);
      window.removeEventListener('orientationchange', checkViewport);
      document.removeEventListener('fullscreenchange', checkViewport);
    };
  }, []);

  // Prevent accidental elastic page scrolling outside scrollable drawer panels
  useEffect(() => {
    const blockOverscroll = (event: TouchEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('.drawer-scroll')) return;
      if (event.touches.length > 1) return; // Keep multi-touch fluid for game iframe
    };
    document.addEventListener('touchmove', blockOverscroll, { passive: true });
    return () => document.removeEventListener('touchmove', blockOverscroll);
  }, []);

  // Subscribe to Firebase Auth state & hydrate synced Cloud SQL profile
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
      if (!nextUser) {
        setCacheSnapshots([]);
        setStrategyQueries([]);
        setGarageRenders([]);
        return;
      }

      try {
        const response = await authFetch('/api/me/state');
        if (!response.ok) return;
        const data = await response.json();
        if (data.preferences) {
          const synced: ViewerPrefs = {
            dataSaverMode: Boolean(data.preferences.dataSaverMode),
            autoLockLandscape: Boolean(data.preferences.autoLockLandscape),
            ramPreloadEnabled: Boolean(data.preferences.ramPreloadEnabled),
            vramWarmupEnabled: Boolean(data.preferences.vramWarmupEnabled),
          };
          setPrefs(synced);
          localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(synced));
        }
        setCacheSnapshots(Array.isArray(data.cacheSnapshots) ? data.cacheSnapshots : []);
        setStrategyQueries(Array.isArray(data.strategyQueries) ? data.strategyQueries : []);
        setGarageRenders(Array.isArray(data.garageRenders) ? data.garageRenders : []);
      } catch {
        // Keep local prefs if profile fetch fails temporarily
      }
    });
    return unsubscribe;
  }, []);

  const handleUnlockAudio = useCallback(() => {
    const ctx = unlockWebAudio();
    if (ctx) {
      setAudioUnlocked(true);
    }
  }, []);

  const requestLandscapeLock = useCallback(async () => {
    try {
      const target = rootRef.current ?? document.documentElement;
      if (!document.fullscreenElement && target.requestFullscreen) {
        await target.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
      }
    } catch {
      // Fullscreen may be blocked outside user gestures or on iOS Safari
    }

    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (mode: 'landscape' | 'landscape-primary') => Promise<void>;
      };
      if (orientation && typeof orientation.lock === 'function') {
        await orientation.lock('landscape');
      }
    } catch {
      // Orientation lock not supported on desktop/iOS Safari
    }
  }, []);

  const handleLaunch = useCallback(() => {
    handleUnlockAudio();
    const isTouch =
      window.matchMedia('(pointer: coarse)').matches ||
      navigator.maxTouchPoints > 0;
    if (shouldAutoLockLandscape(isTouch, prefs.autoLockLandscape)) {
      void requestLandscapeLock();
    } else if (prefs.autoLockLandscape) {
      void requestLandscapeLock();
    }
    setEnteredViewer(true);
    setOrientationDismissed(false);
    window.scrollTo(0, 0);
  }, [handleUnlockAudio, prefs.autoLockLandscape, requestLandscapeLock]);

  const handleToggleFullscreen = useCallback(async () => {
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // Ignore exit error
      }
    } else {
      await requestLandscapeLock();
    }
  }, [requestLandscapeLock]);

  const handleUpdatePrefs = useCallback((next: ViewerPrefs) => {
    setPrefs(next);
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    if (auth.currentUser) {
      void authFetch('/api/preferences', {
        method: 'PUT',
        body: JSON.stringify({
          targetUrl: DEFAULT_TARGET_URL,
          ...next,
        }),
      }).catch(() => {});
    }
  }, []);

  const handleClearCache = useCallback(async () => {
    await clearPersistentAssetCache();
    setStats(createInitialPreloadStats());
  }, []);

  const handleSignIn = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : 'Google sign-in was cancelled.'
      );
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setAuthError(null);
    try {
      await logOut();
    } catch {
      setAuthError('Could not sign out. Please try again.');
    }
  }, []);

  return (
    <div
      ref={rootRef}
      data-state={enteredViewer ? 'playing' : 'loading'}
      className="fixed inset-0 h-[100dvh] w-[100vw] overflow-hidden bg-[#131818] text-[#f4f4ed]"
      onPointerDown={() => {
        if (!audioUnlocked) handleUnlockAudio();
      }}
    >
      {/* Full-screen landscape webviewer mounts early so it renders instantly after splash */}
      <iframe
        key={iframeKey}
        data-testid="game-webview"
        title="BTG Online — Uga Hot Wheels"
        src={DEFAULT_TARGET_URL}
        allow="autoplay; fullscreen; gamepad; accelerometer; gyroscope; magnetometer; clipboard-write; xr-spatial-tracking"
        loading="eager"
        referrerPolicy="no-referrer-when-downgrade"
        className="fixed inset-0 h-[100dvh] w-[100vw] border-0 bg-[#131818]"
        style={{ touchAction: 'manipulation' }}
      />

      {/* Minimal top-right edge handle when controls are visible */}
      {enteredViewer && !hubOpen && !controlsHidden && (
        <button
          type="button"
          onClick={() => {
            handleUnlockAudio();
            setHubOpen(true);
          }}
          aria-label="Open BTG Online menu"
          className="fixed right-3 top-3 z-30 inline-flex min-h-[42px] min-w-[42px] items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#131818]/65 px-3 text-xs font-medium text-[#f4f4ed] shadow-lg backdrop-blur-md transition-colors hover:bg-[#1b2223]/90 cursor-pointer"
          style={{
            marginTop: 'env(safe-area-inset-top)',
            marginRight: 'env(safe-area-inset-right)',
          }}
        >
          <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline whitespace-nowrap">BTG Menu</span>
        </button>
      )}

      {/* Invisible double-tap zone to restore controls if hidden */}
      {enteredViewer && controlsHidden && (
        <button
          type="button"
          aria-label="Restore BTG Online menu"
          onDoubleClick={() => setControlsHidden(false)}
          onClick={() => setControlsHidden(false)}
          className="fixed right-0 top-0 z-30 h-14 w-14 bg-transparent opacity-0"
        />
      )}

      {/* Quick loading / preloader splash screen */}
      {!enteredViewer && (
        <SplashScreen
          stats={stats}
          onLaunch={handleLaunch}
          audioUnlocked={audioUnlocked}
          onUnlockAudio={handleUnlockAudio}
        />
      )}

      {/* Portrait mobile rotation prompt */}
      <OrientationOverlay
        visible={enteredViewer && isPortraitMobile && !orientationDismissed}
        onLockLandscape={() => void requestLandscapeLock()}
        onDismiss={() => setOrientationDismissed(true)}
      />

      {/* Slide-over hub drawer */}
      <HubDrawer
        open={hubOpen}
        onClose={() => setHubOpen(false)}
        stats={stats}
        prefs={prefs}
        onUpdatePrefs={handleUpdatePrefs}
        onPreloadNow={() => void startPreload(prefs)}
        onClearCache={() => void handleClearCache()}
        onReloadViewer={() => setIframeKey((k) => k + 1)}
        onToggleFullscreen={() => void handleToggleFullscreen()}
        onLockLandscape={() => void requestLandscapeLock()}
        onUnlockAudio={handleUnlockAudio}
        onHideControls={() => {
          setControlsHidden(true);
          setHubOpen(false);
        }}
        audioUnlocked={audioUnlocked}
        isFullscreen={isFullscreen}
        user={user}
        authLoading={authLoading}
        authError={authError}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        cacheSnapshots={cacheSnapshots}
        strategyQueries={strategyQueries}
        garageRenders={garageRenders}
        onStrategySaved={(rec) =>
          setStrategyQueries((prev) => [rec, ...prev].slice(0, 12))
        }
        onRenderSaved={(rec) =>
          setGarageRenders((prev) => [rec, ...prev].slice(0, 16))
        }
      />

      <OfflineIndicator />
    </div>
  );
}
