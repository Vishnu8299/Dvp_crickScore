import type { MatchStatus } from '../data/api';

type BadgeVariant = MatchStatus | 'win' | 'loss' | 'tie';

interface StatusBadgeProps {
  status: BadgeVariant;
  className?: string;
}

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  if (status === 'live') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full bg-ball-red px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-chalk shadow-sm ${className}`}
      >
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-chalk opacity-80" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-chalk" />
        </span>
        Live
      </span>
    );
  }

  if (status === 'completed') {
    return (
      <span
        className={`inline-flex items-center rounded-full border border-deep-green/15 bg-deep-green/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-deep-green dark:border-chalk/20 dark:bg-white/10 dark:text-chalk ${className}`}
      >
        Completed
      </span>
    );
  }

  if (status === 'upcoming') {
    return (
      <span
        className={`inline-flex items-center rounded-full border border-straw/50 bg-straw/25 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-deep-green dark:border-straw/35 dark:bg-straw/15 dark:text-straw ${className}`}
      >
        Upcoming
      </span>
    );
  }

  if (status === 'win') {
    return (
      <span
        className={`inline-flex items-center rounded-full bg-straw px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-deep-green ${className}`}
      >
        Win
      </span>
    );
  }

  if (status === 'loss') {
    return (
      <span
        className={`inline-flex items-center rounded-full bg-ball-red px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-chalk ${className}`}
      >
        Loss
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center rounded-full bg-deep-green/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-deep-green dark:bg-white/15 dark:text-chalk ${className}`}
    >
      Tie
    </span>
  );
}
