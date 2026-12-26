import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Loader2, Send } from 'lucide-react';
import { authFetch } from '../lib/firebase';

export interface StrategyQueryRecord {
  id: number;
  prompt: string;
  answer: string;
  thinkingSummary: string | null;
  createdAt: string;
}

interface StrategyLabTabProps {
  queries: StrategyQueryRecord[];
  onQuerySaved: (record: StrategyQueryRecord) => void;
}

const PRESET_PROMPTS = [
  'How should I budget RAM and VRAM preloading on a 4GB mobile device?',
  'Best braking and apex lines for a misty lakeside hairpin pass?',
  'How does Cache API plus Service Worker save cellular data across launches?',
];

export const StrategyLabTab: React.FC<StrategyLabTabProps> = ({
  queries,
  onQuerySaved,
}) => {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latestResult, setLatestResult] = useState<{
    prompt: string;
    answer: string;
    thinkingSummary: string | null;
  } | null>(null);
  const [showThought, setShowThought] = useState(false);

  const submitQuery = async (text: string) => {
    const cleaned = text.trim();
    if (!cleaned) {
      setError('Enter a question for the Strategy Lab.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await authFetch('/api/ai/strategy', {
        method: 'POST',
        body: JSON.stringify({ prompt: cleaned }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Could not complete deep reasoning request.');
        return;
      }
      setLatestResult({
        prompt: cleaned,
        answer: data.answer,
        thinkingSummary: data.thinkingSummary ?? null,
      });
      setPrompt('');
      if (data.savedQuery) {
        onQuerySaved(data.savedQuery);
      }
    } catch {
      setError('Network error while contacting Strategy Lab.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h3 className="font-display text-2xl font-bold tracking-tight text-[#f4f4ed]">
          Strategy Lab
        </h3>
        <p className="mt-1 text-xs text-[#f4f4ed]/70 leading-relaxed">
          High-depth reasoning for WebGL tuning, mobile cache budgets, data-saving
          architecture, and racing lines.
        </p>
      </div>

      <div className="space-y-1.5">
        <span className="block text-xs font-medium text-[#f4f4ed]/75">
          Quick Prompts
        </span>
        <div className="flex flex-col gap-1.5">
          {PRESET_PROMPTS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setPrompt(preset)}
              className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-left text-xs text-[#f4f4ed]/85 transition-colors hover:bg-white/10 cursor-pointer"
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuery(prompt);
        }}
        className="space-y-3"
      >
        <label
          htmlFor="strategy-prompt"
          className="block text-xs font-medium text-[#f4f4ed]/85"
        >
          Ask a Complex Question
        </label>
        <textarea
          id="strategy-prompt"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={3}
          maxLength={2000}
          placeholder="Ask about mobile frame pacing, caching strategies, or track technique..."
          className="w-full rounded-lg border border-white/15 bg-[#131818] px-3 py-2.5 text-sm text-[#f4f4ed] placeholder:text-[#f4f4ed]/40 focus:border-[#e85d2a] focus:outline-none selectable-text"
        />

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
              Analyzing with deep reasoning...
            </>
          ) : (
            <>
              <Send className="w-4 h-4" aria-hidden="true" />
              Run Analysis
            </>
          )}
        </button>
      </form>

      {latestResult && (
        <article className="space-y-3 rounded-lg border border-white/12 bg-[#131818] p-4">
          <div className="text-xs text-[#f4f4ed]/60 selectable-text">
            {latestResult.prompt}
          </div>
          {latestResult.thinkingSummary && (
            <div className="border-y border-white/10 py-2">
              <button
                type="button"
                onClick={() => setShowThought((v) => !v)}
                aria-expanded={showThought}
                className="flex w-full items-center justify-between text-xs font-medium text-[#f4b18f] cursor-pointer"
              >
                <span>Reasoning Summary</span>
                {showThought ? (
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
              {showThought && (
                <p className="mt-2 whitespace-pre-wrap text-xs text-[#f4f4ed]/65 leading-relaxed selectable-text">
                  {latestResult.thinkingSummary}
                </p>
              )}
            </div>
          )}
          <div className="whitespace-pre-wrap text-sm text-[#f4f4ed]/90 leading-relaxed selectable-text">
            {latestResult.answer}
          </div>
        </article>
      )}

      {queries.length > 0 && (
        <div className="border-t border-white/10 pt-4">
          <h4 className="text-xs font-medium text-[#f4f4ed]/75 mb-2.5">
            Saved History
          </h4>
          <ul className="space-y-3">
            {queries.map((q) => (
              <li
                key={q.id}
                className="border-b border-white/8 pb-3 text-xs space-y-1 selectable-text"
              >
                <div className="font-medium text-[#f4f4ed]/90">{q.prompt}</div>
                <p className="text-[#f4f4ed]/65 line-clamp-3 leading-relaxed">
                  {q.answer}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
