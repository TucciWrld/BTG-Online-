import React, { useState } from 'react';
import { Maximize2, Volume2 } from 'lucide-react';
import { formatBytes, type PreloadStats } from '../utils/preloader';
import { PWAInstallButton } from './PWAInstallButton';

interface SplashScreenProps {
  stats: PreloadStats;
  onLaunch: () => void;
  audioUnlocked: boolean;
  onUnlockAudio: () => void;
}

const SPLASH_BACKDROP_SRC = '/src/assets/images/btg_splash_backdrop_1798259322906.jpg';

export const SplashScreen: React.FC<SplashScreenProps> = ({
  stats,
  onLaunch,
  audioUnlocked,
  onUnlockAudio,
}) => {
  const [imageFailed, setImageFailed] = useState(false);
  const isReady = stats.phase === 'ready';

  return (
    <div
      data-testid="splash-screen"
      className="fixed inset-0 z-40 flex flex-col justify-between overflow-hidden bg-[#131818] text-[#f4f4ed]"
    >
      {/* Full-bleed twilight mountain pass backdrop with resilient gradient fallback */}
      <div className="pointer-events-none absolute inset-0">
        {!imageFailed ? (
          <img
            src={SPLASH_BACKDROP_SRC}
            alt="Twilight mountain lakeside highway"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="h-full w-full object-cover object-center opacity-75"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-[#192329] via-[#131818] to-[#231915]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#131818] via-[#131818]/55 to-[#131818]/45" />
      </div>

      {/* Top edge bar: single clean wordmark + optional install trigger */}
      <header className="relative z-10 flex w-full max-w-6xl mx-auto items-center justify-between gap-6 px-6 py-5 sm:px-10">
        <div className="flex items-center gap-3">
          <img
            src="/pwa-192x192.png"
            alt=""
            className="h-9 w-9 rounded-lg shrink-0 object-cover"
            aria-hidden="true"
          />
          <span className="font-display text-2xl font-bold tracking-tight text-[#f4f4ed] whitespace-nowrap shrink-0">
            BTG Online
          </span>
        </div>
        <div className="flex items-center gap-3">
          {!audioUnlocked && (
            <button
              type="button"
              onClick={onUnlockAudio}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-white/15 bg-[#131818]/65 px-3.5 py-2 text-xs font-medium text-[#f4f4ed]/90 backdrop-blur-md transition-colors hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
              Enable Audio
            </button>
          )}
          <PWAInstallButton compact />
        </div>
      </header>

      {/* Bottom focal launch block */}
      <main className="relative z-10 flex flex-col gap-6 px-6 pb-8 sm:px-10 sm:pb-12 max-w-6xl w-full mx-auto">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wide text-[#f4f4ed]/70">
            Uga Hot Wheels · Landscape Webviewer · Data Saver
          </p>
          <h1
            className="mt-2 font-display text-5xl sm:text-7xl font-bold tracking-tight leading-[0.95] text-[#f4f4ed]"
            style={{ textWrap: 'balance' }}
          >
            Evening Pass, Preloaded &amp; Ready
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#f4f4ed]/78 max-w-xl leading-relaxed">
            Caches track assets into app storage, RAM, and GPU memory before launch for
            lower mobile data usage, full multi-touch control, and zero-scroll landscape play.
          </p>
        </div>

        {/* Progress meter + unboxed tabular telemetry */}
        <div className="flex flex-col gap-3 max-w-xl">
          <div className="flex items-center justify-between gap-4 text-xs text-[#f4f4ed]/75">
            <span className="truncate">{stats.currentAssetLabel}</span>
            <span className="font-mono tabular-nums text-[#f4f4ed] shrink-0">
              {stats.progressPercent}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={stats.progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Asset preload progress"
            className="h-1.5 w-full overflow-hidden rounded-full bg-white/15"
          >
            <div
              className="h-full bg-[#e85d2a] transition-[transform] duration-200 ease-out origin-left"
              style={{
                transform: `scaleX(${Math.max(0.03, stats.progressPercent / 100)})`,
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-[#f4f4ed]/70">
            <span>
              Cache {stats.completedAssets}/{stats.totalAssets || '—'}
            </span>
            <span aria-hidden="true">·</span>
            <span>RAM {formatBytes(stats.ramBytes)}</span>
            <span aria-hidden="true">·</span>
            <span>VRAM {stats.vramTexturesWarmed} textures</span>
            {stats.dataSavedBytes > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#f4b18f]">
                  Saved {formatBytes(stats.dataSavedBytes)}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onLaunch}
            className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-lg bg-[#e85d2a] px-6 py-3 text-sm font-semibold text-[#f4f4ed] shadow-lg transition-colors hover:bg-[#f26c3b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e85d2a] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Maximize2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            {isReady ? 'Play Fullscreen' : 'Enter Viewer Now'}
          </button>
          <span className="text-xs text-[#f4f4ed]/60">
            Auto-locks landscape on supported mobile browsers
          </span>
        </div>
      </main>
    </div>
  );
};
