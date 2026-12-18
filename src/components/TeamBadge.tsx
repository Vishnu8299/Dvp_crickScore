interface TeamBadgeProps {
  shortName: string;
  name?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  tone?: 'green' | 'gold' | 'red' | 'ghost';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<TeamBadgeProps['size']>, string> = {
  xs: 'h-7 w-7 text-[11px] rounded-lg',
  sm: 'h-9 w-9 text-xs rounded-xl',
  md: 'h-11 w-11 text-sm rounded-xl',
  lg: 'h-14 w-14 text-lg rounded-2xl',
};

const TONE_CLASSES: Record<NonNullable<TeamBadgeProps['tone']>, string> = {
  green:
    'bg-deep-green text-straw ring-1 ring-straw/30 dark:bg-[#071F17] dark:text-straw dark:ring-straw/40',
  gold: 'bg-straw text-deep-green ring-1 ring-deep-green/20',
  red: 'bg-ball-red text-chalk ring-1 ring-straw/40',
  ghost:
    'bg-white/10 text-chalk ring-1 ring-chalk/25 backdrop-blur-sm',
};

export function TeamBadge({
  shortName,
  name,
  size = 'sm',
  tone = 'green',
  className = '',
}: TeamBadgeProps) {
  const code = (shortName || 'TM').slice(0, 3).toUpperCase();
  return (
    <span
      title={name ?? shortName}
      aria-hidden={!name}
      className={`inline-flex shrink-0 items-center justify-center font-display font-extrabold uppercase tracking-wider shadow-sm ${SIZE_CLASSES[size]} ${TONE_CLASSES[tone]} ${className}`}
    >
      {code}
    </span>
  );
}
