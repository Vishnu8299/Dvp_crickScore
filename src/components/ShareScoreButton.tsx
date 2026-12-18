import { useState } from 'react';
import { useToast } from '../context/ToastContext';
import {
  buildCompletedMatchSharePayload,
  buildLiveMatchSharePayload,
} from '../engine/share';
import type { Innings, Match, MatchSummary } from '../types';

interface ShareScoreButtonProps {
  match?: Match;
  innings?: Innings;
  summary?: MatchSummary;
  variant?: 'hero' | 'surface';
}

export function ShareScoreButton({
  match,
  innings,
  summary,
  variant = 'hero',
}: ShareScoreButtonProps) {
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);

  const payload =
    match && innings
      ? buildLiveMatchSharePayload(match, innings)
      : buildCompletedMatchSharePayload({ match, summary });

  const pillClass =
    variant === 'hero'
      ? 'border border-chalk/25 bg-black/30 text-chalk hover:border-straw/60 hover:text-straw'
      : 'border border-deep-green/20 bg-white text-deep-green shadow-sm hover:border-deep-green/45 hover:text-ball-red dark:border-straw/25 dark:bg-[#0B2D22] dark:text-straw dark:hover:border-straw';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(payload.text);
      setCopied(true);
      showToast('Score summary copied to clipboard!', 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Copy failed — use WhatsApp or copy URL manually.', 'error');
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: payload.title,
          text: payload.text,
          url: payload.url,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    await handleCopy();
  };

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(payload.text)}`;

  return (
    <div
      className="flex flex-wrap items-center gap-1.5"
      role="group"
      aria-label="Share match score"
    >
      <button
        type="button"
        onClick={() => void handleNativeShare()}
        className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${pillClass}`}
        title="Share match score"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-3.5 w-3.5 fill-none stroke-current stroke-2"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
          />
        </svg>
        <span>Share</span>
      </button>

      <a
        href={whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${pillClass}`}
        title="Share score on WhatsApp"
      >
        <span>WhatsApp</span>
      </a>

      <button
        type="button"
        onClick={() => void handleCopy()}
        className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${pillClass}`}
        title="Copy score summary"
      >
        <span>{copied ? 'Copied ✓' : 'Copy'}</span>
      </button>
    </div>
  );
}
