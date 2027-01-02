import { useState } from 'react';

interface SponsorSlotProps {
  name: string;
  label?: string;
  imageUrl?: string;
  tagline?: string;
  linkUrl?: string;
  className?: string;
}

export function SponsorSlot({
  name,
  label = 'Sponsor',
  imageUrl,
  linkUrl,
  className = '',
}: SponsorSlotProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const inner = (
    <div
      className={`group inline-flex min-h-[44px] items-center gap-3 rounded-xl border border-white/15 bg-[#132A55]/95 px-3.5 py-2 shadow-sm transition-colors hover:border-[#FFC233]/70 ${className}`}
    >
      {imageUrl && !imgFailed ? (
        <img
          src={imageUrl}
          alt={name}
          onError={() => setImgFailed(true)}
          className="h-8 w-14 shrink-0 rounded-lg border border-[#FFC233]/35 bg-[#0B1B3A] object-cover"
        />
      ) : (
        <span
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FFC233] font-display text-xs font-extrabold uppercase text-[#0B1B3A] shadow-sm"
          aria-hidden="true"
        >
          {name.slice(0, 2).toUpperCase()}
        </span>
      )}
      <div className="flex flex-col leading-tight">
        <span className="text-[10px] font-bold uppercase tracking-widest text-[#FFC233]/85">
          {label}
        </span>
        <span className="font-display text-base font-extrabold uppercase tracking-wide text-[#F7F9FF]">
          {name}
        </span>
      </div>
    </div>
  );

  if (linkUrl) {
    return (
      <a
        href={linkUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-block"
      >
        {inner}
      </a>
    );
  }

  return inner;
}
