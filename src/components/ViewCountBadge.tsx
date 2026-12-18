import { useMatchViews } from '../data/api';

interface ViewCountBadgeProps {
  matchId: string;
  isLive?: boolean;
  variant?: 'hero' | 'surface';
}

export function ViewCountBadge({
  matchId,
  isLive = false,
  variant = 'hero',
}: ViewCountBadgeProps) {
  const { totalViews, liveViewers } = useMatchViews(matchId);

  const badgeClass =
    variant === 'hero'
      ? 'border border-chalk/25 bg-black/35 text-chalk'
      : 'border border-deep-green/20 bg-white text-deep-green shadow-sm dark:border-straw/25 dark:bg-[#0B2D22] dark:text-chalk';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 font-scoreboard text-xs font-extrabold tracking-wide ${badgeClass}`}
      title="Total match views"
    >
      <svg
        viewBox="0 0 24 24"
        className="h-3.5 w-3.5 shrink-0 fill-none stroke-current stroke-2 text-straw"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
        />
        <circle cx="12" cy="12" r="3" />
      </svg>
      <span>{totalViews.toLocaleString('en-IN')} views</span>
      {isLive && liveViewers > 0 && (
        <span className="ml-0.5 inline-flex items-center gap-1 border-l border-current/20 pl-1.5 text-[11px] font-bold text-straw">
          <span
            className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"
            aria-hidden="true"
          />
          {liveViewers} live
        </span>
      )}
    </span>
  );
}
