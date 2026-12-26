import React from 'react';
import { Maximize2, RotateCw } from 'lucide-react';

interface OrientationOverlayProps {
  visible: boolean;
  onLockLandscape: () => void;
  onDismiss: () => void;
}

export const OrientationOverlay: React.FC<OrientationOverlayProps> = ({
  visible,
  onLockLandscape,
  onDismiss,
}) => {
  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="Rotate device to landscape"
      className="fixed inset-0 z-[55] flex items-center justify-center bg-[#131818]/95 p-6 text-[#f4f4ed] backdrop-blur-md"
    >
      <div className="w-full max-w-sm rounded-xl border border-white/12 bg-[#1b2223] p-6 text-center shadow-2xl">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-[#e85d2a]/15 text-[#e85d2a]">
          <RotateCw className="w-7 h-7" aria-hidden="true" />
        </div>
        <h2 className="font-display text-3xl font-bold tracking-tight">
          Rotate to Landscape
        </h2>
        <p className="mt-2 text-sm text-[#f4f4ed]/70 leading-relaxed">
          BTG Online plays best in full-screen landscape with multi-touch steering
          and no address bar.
        </p>
        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onLockLandscape}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#e85d2a] px-4 py-2.5 text-sm font-semibold text-[#f4f4ed] hover:bg-[#f26c3b] transition-colors cursor-pointer"
          >
            <Maximize2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            Lock Landscape &amp; Fullscreen
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-[44px] w-full rounded-lg border border-white/12 bg-white/5 px-4 py-2 text-xs font-medium text-[#f4f4ed]/80 hover:bg-white/10 transition-colors cursor-pointer"
          >
            Continue anyway
          </button>
        </div>
      </div>
    </div>
  );
};
