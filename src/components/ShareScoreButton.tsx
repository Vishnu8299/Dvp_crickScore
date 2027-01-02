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
  const [shared, setShared] = useState(false);

  const payload =
    match && innings
      ? buildLiveMatchSharePayload(match, innings)
      : buildCompletedMatchSharePayload({ match, summary });

  const pillClass =
    variant === 'hero'
      ? 'border border-white/20 bg-[#0B1B3A]/70 text-flood-white hover:border-boundary-gold/60 hover:text-boundary-gold'
      : 'border border-white/15 bg-[#132A55] text-boundary-gold shadow-sm hover:border-boundary-gold';

  const handleShare = async () => {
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

    try {
      await navigator.clipboard.writeText(payload.text);
      setShared(true);
      showToast('Score summary copied to clipboard!', 'success');
      setTimeout(() => setShared(false), 2000);
    } catch {
      showToast('Unable to share or copy score.', 'error');
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleShare()}
      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${pillClass}`}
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
      <span>{shared ? 'Copied ✓' : 'Share'}</span>
    </button>
  );
}
