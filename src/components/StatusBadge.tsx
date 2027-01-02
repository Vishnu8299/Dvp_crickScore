interface StatusBadgeProps {
  status: 'live' | 'completed' | 'upcoming' | 'win' | 'loss' | 'tie';
  className?: string;
}

const STYLES: Record<
  StatusBadgeProps['status'],
  { label: string; classes: string; dot?: boolean }
> = {
  live: {
    label: 'Live',
    classes: 'bg-[#E5332A] text-[#F7F9FF] ring-1 ring-white/25 shadow-sm',
    dot: true,
  },
  completed: {
    label: 'Completed',
    classes:
      'bg-[#1FA66A]/20 text-[#6EE7B7] ring-1 ring-[#1FA66A]/45',
  },
  upcoming: {
    label: 'Upcoming',
    classes:
      'bg-[#FFC233]/15 text-[#FFC233] ring-1 ring-[#FFC233]/40',
  },
  win: {
    label: 'Win',
    classes:
      'bg-[#1FA66A]/20 text-[#6EE7B7] ring-1 ring-[#1FA66A]/45',
  },
  loss: {
    label: 'Loss',
    classes:
      'bg-[#E5332A]/20 text-[#FCA5A5] ring-1 ring-[#E5332A]/45',
  },
  tie: {
    label: 'Tie',
    classes:
      'bg-[#FFC233]/20 text-[#FFC233] ring-1 ring-[#FFC233]/45',
  },
};

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const cfg = STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider ${cfg.classes} ${className}`}
    >
      {cfg.dot && (
        <span
          className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#F7F9FF]"
          aria-hidden="true"
        />
      )}
      {cfg.label}
    </span>
  );
}
