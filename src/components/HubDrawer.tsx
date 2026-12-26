import React, { useState } from 'react';
import {
  EyeOff,
  LogIn,
  LogOut,
  Maximize2,
  RefreshCw,
  RotateCw,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatBytes, type PreloadStats } from '../utils/preloader';
import { GarageStudioTab, type GarageRenderRecord } from './GarageStudioTab';
import { StrategyLabTab, type StrategyQueryRecord } from './StrategyLabTab';
import { PWAInstallButton } from './PWAInstallButton';

export interface ViewerPrefs {
  dataSaverMode: boolean;
  autoLockLandscape: boolean;
  ramPreloadEnabled: boolean;
  vramWarmupEnabled: boolean;
}

export interface CacheSnapshotRecord {
  id: number;
  cachedAssetsCount: number;
  cachedBytes: number;
  ramBytes: number;
  vramTexturesWarmed: number;
  loadDurationMs: number;
  createdAt: string;
}

type HubTab = 'performance' | 'garage' | 'strategy' | 'account';

interface HubDrawerProps {
  open: boolean;
  onClose: () => void;
  stats: PreloadStats;
  prefs: ViewerPrefs;
  onUpdatePrefs: (next: ViewerPrefs) => void;
  onPreloadNow: () => void;
  onClearCache: () => void;
  onReloadViewer: () => void;
  onToggleFullscreen: () => void;
  onLockLandscape: () => void;
  onUnlockAudio: () => void;
  onHideControls: () => void;
  audioUnlocked: boolean;
  isFullscreen: boolean;
  user: User | null;
  authLoading: boolean;
  authError: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  cacheSnapshots: CacheSnapshotRecord[];
  strategyQueries: StrategyQueryRecord[];
  garageRenders: GarageRenderRecord[];
  onStrategySaved: (rec: StrategyQueryRecord) => void;
  onRenderSaved: (rec: GarageRenderRecord) => void;
}

const ToggleRow: React.FC<{
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}> = ({ label, description, checked, onChange }) => (
  <label className="flex items-start justify-between gap-4 border-b border-white/8 py-3 cursor-pointer">
    <span>
      <span className="block text-sm font-medium text-[#f4f4ed]">{label}</span>
      <span className="mt-0.5 block text-xs text-[#f4f4ed]/60 leading-relaxed">
        {description}
      </span>
    </span>
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="mt-1 h-5 w-5 accent-[#e85d2a] shrink-0 cursor-pointer"
    />
  </label>
);

export const HubDrawer: React.FC<HubDrawerProps> = ({
  open,
  onClose,
  stats,
  prefs,
  onUpdatePrefs,
  onPreloadNow,
  onClearCache,
  onReloadViewer,
  onToggleFullscreen,
  onLockLandscape,
  onUnlockAudio,
  onHideControls,
  audioUnlocked,
  isFullscreen,
  user,
  authLoading,
  authError,
  onSignIn,
  onSignOut,
  cacheSnapshots,
  strategyQueries,
  garageRenders,
  onStrategySaved,
  onRenderSaved,
}) => {
  const [activeTab, setActiveTab] = useState<HubTab>('performance');

  if (!open) return null;

  const tabs: { id: HubTab; label: string }[] = [
    { id: 'performance', label: 'Viewer' },
    { id: 'garage', label: 'Garage' },
    { id: 'strategy', label: 'Strategy' },
    { id: 'account', label: 'Account' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="BTG Online control hub"
    >
      <button
        type="button"
        aria-label="Close control hub backdrop"
        onClick={onClose}
        className="fixed inset-0 bg-black/55 backdrop-blur-[2px] cursor-pointer"
      />

      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-white/12 bg-[#1b2223] text-[#f4f4ed] shadow-2xl safe-area-inset">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <img
              src="/pwa-192x192.png"
              alt=""
              className="h-8 w-8 rounded-md shrink-0 object-cover"
              aria-hidden="true"
            />
            <span className="font-display text-2xl font-bold tracking-tight">
              BTG Online
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#f4f4ed]/75 hover:bg-white/10 hover:text-[#f4f4ed] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Segmented tabs */}
        <div
          role="tablist"
          aria-label="Hub sections"
          className="grid grid-cols-4 gap-1 border-b border-white/10 bg-[#131818]/60 p-1.5"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[40px] rounded-md px-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#2a3436] text-[#f4f4ed]'
                    : 'text-[#f4f4ed]/65 hover:text-[#f4f4ed]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Panel body */}
        <div className="drawer-scroll flex-1 px-5 py-5">
          {activeTab === 'performance' && (
            <div className="space-y-5">
              {/* Quick actions */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onToggleFullscreen}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#e85d2a] px-3 text-xs font-semibold text-[#f4f4ed] hover:bg-[#f26c3b] transition-colors cursor-pointer"
                >
                  <Maximize2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                </button>
                <button
                  type="button"
                  onClick={onLockLandscape}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-white/12 bg-white/5 px-3 text-xs font-medium text-[#f4f4ed] hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <RotateCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Lock Landscape
                </button>
                <button
                  type="button"
                  onClick={onUnlockAudio}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-white/12 bg-white/5 px-3 text-xs font-medium text-[#f4f4ed] hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {audioUnlocked ? 'Audio Ready' : 'Unlock Audio'}
                </button>
                <button
                  type="button"
                  onClick={onReloadViewer}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-white/12 bg-white/5 px-3 text-xs font-medium text-[#f4f4ed] hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Reload Game
                </button>
              </div>

              {/* Clean numeric metrics */}
              <div className="rounded-lg border border-white/10 bg-[#131818] p-4">
                <div className="text-xs font-medium text-[#f4f4ed]/70">
                  Preload &amp; Memory Pool
                </div>
                <div className="mt-3 grid grid-cols-2 gap-y-3 gap-x-4 font-mono tabular-nums">
                  <div>
                    <div className="text-lg font-medium text-[#f4f4ed]">
                      {stats.completedAssets}/{stats.totalAssets}
                    </div>
                    <div className="text-[11px] font-sans text-[#f4f4ed]/55">
                      Cached assets
                    </div>
                  </div>
                  <div>
                    <div className="text-lg font-medium text-[#f4f4ed]">
                      {formatBytes(stats.cachedBytes)}
                    </div>
                    <div className="text-[11px] font-sans text-[#f4f4ed]/55">
                      Stored offline
                    </div>
                  </div>
                  <div>
                    <div className="text-lg font-medium text-[#f4f4ed]">
                      {formatBytes(stats.ramBytes)}
                    </div>
                    <div className="text-[11px] font-sans text-[#f4f4ed]/55">
                      Pinned in RAM
                    </div>
                  </div>
                  <div>
                    <div className="text-lg font-medium text-[#f4f4ed]">
                      {stats.vramTexturesWarmed}
                    </div>
                    <div className="text-[11px] font-sans text-[#f4f4ed]/55">
                      VRAM bitmaps
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onPreloadNow}
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-3 text-xs font-medium text-[#f4f4ed] hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    Re-preload Assets
                  </button>
                  <button
                    type="button"
                    onClick={onClearCache}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md border border-red-400/25 bg-red-500/10 px-3 text-xs font-medium text-red-200 hover:bg-red-500/20 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Clear
                  </button>
                </div>
              </div>

              {/* Preferences */}
              <div>
                <ToggleRow
                  label="Offline Caching"
                  description="Keep game bundles and track models stored on your device for instant repeat launches."
                  checked={prefs.dataSaverMode}
                  onChange={(dataSaverMode) =>
                    onUpdatePrefs({ ...prefs, dataSaverMode })
                  }
                />
                <ToggleRow
                  label="RAM Preload Buffer"
                  description="Hold active binary assets in memory for instant iframe requests."
                  checked={prefs.ramPreloadEnabled}
                  onChange={(ramPreloadEnabled) =>
                    onUpdatePrefs({ ...prefs, ramPreloadEnabled })
                  }
                />
                <ToggleRow
                  label="VRAM Texture Warm-up"
                  description="Pre-decode image plates into GPU ImageBitmaps before gameplay begins."
                  checked={prefs.vramWarmupEnabled}
                  onChange={(vramWarmupEnabled) =>
                    onUpdatePrefs({ ...prefs, vramWarmupEnabled })
                  }
                />
                <ToggleRow
                  label="Auto-lock Landscape"
                  description="Automatically request landscape lock on mobile fullscreen entry."
                  checked={prefs.autoLockLandscape}
                  onChange={(autoLockLandscape) =>
                    onUpdatePrefs({ ...prefs, autoLockLandscape })
                  }
                />
              </div>

              <PWAInstallButton />

              <button
                type="button"
                onClick={onHideControls}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-white/12 bg-white/5 px-3 text-xs font-medium text-[#f4f4ed]/80 hover:bg-white/10 transition-colors cursor-pointer"
              >
                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                Hide floating bubble (double-tap top-right to restore)
              </button>

              {cacheSnapshots.length > 0 && (
                <div className="border-t border-white/10 pt-4">
                  <h4 className="text-xs font-medium text-[#f4f4ed]/75 mb-2">
                    Recent Synced Preloads
                  </h4>
                  <ul className="space-y-1.5 font-mono text-[11px] tabular-nums text-[#f4f4ed]/65">
                    {cacheSnapshots.slice(0, 5).map((snap) => (
                      <li
                        key={snap.id}
                        className="flex items-center justify-between border-b border-white/6 pb-1.5"
                      >
                        <span>
                          {snap.cachedAssetsCount} files · {formatBytes(snap.cachedBytes)}
                        </span>
                        <span>{snap.loadDurationMs} ms</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {activeTab === 'garage' && (
            <GarageStudioTab
              renders={garageRenders}
              onRenderSaved={onRenderSaved}
            />
          )}

          {activeTab === 'strategy' && (
            <StrategyLabTab
              queries={strategyQueries}
              onQuerySaved={onStrategySaved}
            />
          )}

          {activeTab === 'account' && (
            <div className="space-y-5">
              <div>
                <h3 className="font-display text-2xl font-bold tracking-tight text-[#f4f4ed]">
                  Account &amp; Sync
                </h3>
                <p className="mt-1 text-xs text-[#f4f4ed]/70 leading-relaxed">
                  Sign in with Google to sync your viewer settings, preload history,
                  Garage render log, and Strategy Lab threads across devices.
                </p>
              </div>

              {authError && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-200"
                >
                  {authError}
                </p>
              )}

              {authLoading ? (
                <div className="text-xs text-[#f4f4ed]/60">Checking session...</div>
              ) : user ? (
                <div className="space-y-4 rounded-lg border border-white/12 bg-[#131818] p-4">
                  <div className="flex items-center gap-3">
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName || 'User profile'}
                        referrerPolicy="no-referrer"
                        className="h-11 w-11 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#e85d2a]/20 font-display text-lg font-bold text-[#f4b18f]">
                        {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-[#f4f4ed]">
                        {user.displayName || 'BTG Driver'}
                      </div>
                      <div className="truncate text-xs text-[#f4f4ed]/60">
                        {user.email}
                      </div>
                    </div>
                  </div>
                  <div className="text-xs text-[#f4f4ed]/65 font-mono tabular-nums">
                    {cacheSnapshots.length} preloads · {garageRenders.length} renders ·{' '}
                    {strategyQueries.length} notes
                  </div>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 text-xs font-medium text-[#f4f4ed] hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="space-y-4 rounded-lg border border-white/12 bg-[#131818] p-5">
                  <p className="text-sm text-[#f4f4ed]/80 leading-relaxed">
                    You can play immediately without an account. Sign in anytime to save
                    your preferences and creative history.
                  </p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#e85d2a] px-4 text-sm font-semibold text-[#f4f4ed] hover:bg-[#f26c3b] transition-colors cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    Sign in with Google
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
