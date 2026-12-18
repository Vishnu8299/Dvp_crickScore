interface SponsorSlotProps {
  name: string;
  label?: string;
  className?: string;
}

export function SponsorSlot({
  name,
  label = 'Sponsor',
  className = '',
}: SponsorSlotProps) {
  return (
    <div
      className={`group inline-flex items-center gap-3 rounded-xl border border-deep-green/15 bg-white/90 px-3.5 py-2 shadow-sm transition-colors hover:border-straw/70 dark:border-straw/25 dark:bg-[#0B2D22]/90 ${className}`}
    >
      <span
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-deep-green font-display text-xs font-extrabold uppercase text-straw ring-1 ring-straw/40 dark:bg-straw dark:text-deep-green"
        aria-hidden="true"
      >
        {name.slice(0, 2).toUpperCase()}
      </span>
      <div className="flex flex-col leading-tight">
        <span className="text-[10px] font-bold uppercase tracking-widest text-deep-green/60 dark:text-straw/80">
          {label}
        </span>
        <span className="font-display text-base font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
          {name}
        </span>
      </div>
    </div>
  );
}
