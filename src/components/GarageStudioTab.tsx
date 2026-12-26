import React, { useState } from 'react';
import { Download, Loader2, Sparkles } from 'lucide-react';
import {
  SUPPORTED_ASPECT_RATIOS,
  SUPPORTED_IMAGE_SIZES,
  type AspectRatioOption,
  type ImageSizeOption,
} from '../utils/preloader';
import { authFetch } from '../lib/firebase';

export interface GarageRenderRecord {
  id: number;
  prompt: string;
  aspectRatio: string;
  imageSize: string;
  createdAt: string;
}

interface GarageStudioTabProps {
  renders: GarageRenderRecord[];
  onRenderSaved: (record: GarageRenderRecord) => void;
}

const PREVIEW_FALLBACK = '/src/assets/images/btg_garage_preview_1798259323309.jpg';

export const GarageStudioTab: React.FC<GarageStudioTabProps> = ({
  renders,
  onRenderSaved,
}) => {
  const [prompt, setPrompt] = useState(
    'Custom matte charcoal and burnt amber grand touring coupe on a misty mountain pass at twilight, editorial automotive photography'
  );
  const [aspectRatio, setAspectRatio] = useState<AspectRatioOption>('16:9');
  const [imageSize, setImageSize] = useState<ImageSizeOption>('1K');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = prompt.trim();
    if (!cleaned) {
      setError('Enter a description for your custom car wrap or backdrop.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await authFetch('/api/ai/garage-image', {
        method: 'POST',
        body: JSON.stringify({ prompt: cleaned, aspectRatio, imageSize }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Could not generate image.');
        return;
      }
      setGeneratedUrl(data.imageUrl);
      setPreviewFailed(false);
      if (data.savedRender) {
        onRenderSaved(data.savedRender);
      }
    } catch {
      setError('Network error while contacting Garage Studio.');
    } finally {
      setLoading(false);
    }
  };

  const displayImage = generatedUrl || (!previewFailed ? PREVIEW_FALLBACK : null);

  return (
    <div className="space-y-5">
      <div>
        <h3 className="font-display text-2xl font-bold tracking-tight text-[#f4f4ed]">
          Garage Studio
        </h3>
        <p className="mt-1 text-xs text-[#f4f4ed]/70 leading-relaxed">
          Generate custom car liveries, racing posters, or twilight backdrops at your
          exact aspect ratio and resolution.
        </p>
      </div>

      {/* Preview frame */}
      <div className="overflow-hidden rounded-lg border border-white/12 bg-[#131818]">
        {displayImage ? (
          <img
            src={displayImage}
            alt={generatedUrl ? prompt : 'BTG Online garage preview coupe'}
            referrerPolicy="no-referrer"
            onError={() => {
              if (!generatedUrl) setPreviewFailed(true);
            }}
            className="max-h-56 w-full object-cover"
          />
        ) : (
          <div className="flex h-40 w-full items-center justify-center bg-gradient-to-br from-[#1f2829] to-[#131818] text-xs text-[#f4f4ed]/60">
            Preview unavailable
          </div>
        )}
        {generatedUrl && (
          <div className="flex items-center justify-between gap-3 border-t border-white/10 px-3 py-2 text-xs text-[#f4f4ed]/75">
            <span className="font-mono tabular-nums">
              {aspectRatio} · {imageSize}
            </span>
            <a
              href={generatedUrl}
              download={`btg-online-${aspectRatio.replace(':', 'x')}-${imageSize}.png`}
              className="inline-flex items-center gap-1.5 font-medium text-[#f4b18f] hover:text-[#f4f4ed] transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Save Image
            </a>
          </div>
        )}
      </div>

      <form onSubmit={(e) => void handleGenerate(e)} className="space-y-4">
        <div>
          <label
            htmlFor="garage-prompt"
            className="block text-xs font-medium text-[#f4f4ed]/85 mb-1.5"
          >
            Design Prompt
          </label>
          <textarea
            id="garage-prompt"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={3}
            maxLength={1000}
            placeholder="Describe your car livery, camera angle, lighting, and setting..."
            className="w-full rounded-lg border border-white/15 bg-[#131818] px-3 py-2.5 text-sm text-[#f4f4ed] placeholder:text-[#f4f4ed]/40 focus:border-[#e85d2a] focus:outline-none selectable-text"
          />
        </div>

        {/* Aspect Ratio Selector */}
        <div>
          <span className="block text-xs font-medium text-[#f4f4ed]/85 mb-1.5">
            Aspect Ratio
          </span>
          <div
            role="radiogroup"
            aria-label="Aspect ratio"
            className="grid grid-cols-4 gap-1.5"
          >
            {SUPPORTED_ASPECT_RATIOS.map((ratio) => {
              const active = aspectRatio === ratio;
              return (
                <button
                  key={ratio}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setAspectRatio(ratio)}
                  className={`min-h-[38px] rounded-md px-2 py-1.5 font-mono text-xs tabular-nums transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#e85d2a] text-[#f4f4ed] font-medium'
                      : 'border border-white/12 bg-white/5 text-[#f4f4ed]/75 hover:bg-white/10 hover:text-[#f4f4ed]'
                  }`}
                >
                  {ratio}
                </button>
              );
            })}
          </div>
        </div>

        {/* Image Size Selector */}
        <div>
          <span className="block text-xs font-medium text-[#f4f4ed]/85 mb-1.5">
            Resolution
          </span>
          <div
            role="radiogroup"
            aria-label="Image resolution"
            className="grid grid-cols-3 gap-1.5"
          >
            {SUPPORTED_IMAGE_SIZES.map((size) => {
              const active = imageSize === size;
              return (
                <button
                  key={size}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setImageSize(size)}
                  className={`min-h-[40px] rounded-md px-3 py-1.5 font-mono text-xs tabular-nums transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#e85d2a] text-[#f4f4ed] font-medium'
                      : 'border border-white/12 bg-white/5 text-[#f4f4ed]/75 hover:bg-white/10 hover:text-[#f4f4ed]'
                  }`}
                >
                  {size}
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-200"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#e85d2a] px-4 py-2.5 text-sm font-semibold text-[#f4f4ed] transition-colors hover:bg-[#f26c3b] disabled:opacity-60 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              Generating {imageSize} image...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              Generate Image
            </>
          )}
        </button>
      </form>

      {renders.length > 0 && (
        <div className="border-t border-white/10 pt-4">
          <h4 className="text-xs font-medium text-[#f4f4ed]/75 mb-2.5">
            Saved Render Log
          </h4>
          <ul className="space-y-2">
            {renders.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-0.5 border-b border-white/8 pb-2 text-xs"
              >
                <span className="text-[#f4f4ed]/90 line-clamp-2">{item.prompt}</span>
                <span className="font-mono tabular-nums text-[#f4f4ed]/55">
                  {item.aspectRatio} · {item.imageSize} ·{' '}
                  {new Date(item.createdAt).toLocaleDateString()}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
