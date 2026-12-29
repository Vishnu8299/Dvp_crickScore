import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useSponsors, type SponsorAd } from '../data/api';
import { SponsorSlot } from './SponsorSlot';

interface PartnerShowcaseProps {
  title?: string;
  variant?: 'full' | 'compact';
  className?: string;
}

const SLIDE_INTERVAL_MS = 4500;

function PartnerTextSlide({ ad }: { ad: SponsorAd }) {
  return (
    <div className="stadium-hero-bg pitch-stripes shimmer-sweep flex h-full w-full flex-col justify-between px-5 py-5 text-chalk sm:flex-row sm:items-center sm:px-8">
      <div className="space-y-1.5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-straw px-3 py-0.5 font-display text-xs font-extrabold uppercase tracking-widest text-deep-green shadow-sm">
          ★ {ad.label}
        </span>
        <h3 className="font-display text-3xl font-extrabold uppercase tracking-wide text-chalk sm:text-5xl">
          {ad.name}
        </h3>
        {ad.tagline && (
          <p className="max-w-xl text-xs font-medium text-chalk/80 sm:text-sm">
            {ad.tagline}
          </p>
        )}
      </div>

      <div className="mt-4 flex items-center gap-3 sm:mt-0">
        {ad.handle && (
          <span className="rounded-xl border border-straw/40 bg-black/30 px-3 py-1.5 font-scoreboard text-xs font-bold text-straw">
            {ad.handle}
          </span>
        )}
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-straw/50 bg-straw/15 font-display text-2xl font-extrabold uppercase text-straw shadow-inner">
          {ad.name.slice(0, 2).toUpperCase()}
        </span>
      </div>
    </div>
  );
}

export function PartnerShowcase({
  title = 'Tournament Partners',
  variant = 'full',
  className = '',
}: PartnerShowcaseProps) {
  const { sponsors } = useSponsors();
  const prefersReducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (sponsors.length === 0) return;
    setActiveIndex((prev) => prev % sponsors.length);
  }, [sponsors.length]);

  useEffect(() => {
    if (
      variant === 'compact' ||
      paused ||
      prefersReducedMotion ||
      sponsors.length <= 1
    ) {
      return;
    }
    const timer = setInterval(() => {
      setDirection(1);
      setActiveIndex((prev) => (prev + 1) % sponsors.length);
    }, SLIDE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [variant, paused, prefersReducedMotion, sponsors.length]);

  if (sponsors.length === 0) return null;

  // Compact moving marquee bar (used in Footer / tight layouts)
  if (variant === 'compact') {
    const loopItems = sponsors.length > 1 ? [...sponsors, ...sponsors] : sponsors;
    return (
      <div className={`w-full max-w-xl space-y-2 ${className}`}>
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] font-bold uppercase tracking-widest text-deep-green/60 dark:text-straw/75">
            {title}
          </p>
          <span className="font-scoreboard text-[10px] font-bold uppercase tracking-wider text-deep-green/50 dark:text-chalk/55">
            {sponsors.length} partner{sponsors.length === 1 ? '' : 's'}
          </span>
        </div>
        <div className="partner-marquee-shell overflow-hidden rounded-2xl border border-deep-green/10 bg-deep-green/[0.03] p-2 dark:border-straw/15 dark:bg-black/20">
          <div className="partner-marquee-track items-center gap-3">
            {loopItems.map((sp, idx) => (
              <div
                key={`${sp.id}-${idx}`}
                aria-hidden={idx >= sponsors.length}
                className="shrink-0"
              >
                <SponsorSlot
                  name={sp.name}
                  label={sp.label}
                  imageUrl={sp.imageUrl}
                  linkUrl={sp.linkUrl}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const currentAd = sponsors[activeIndex % sponsors.length];
  const loopChips =
    sponsors.length > 1
      ? [...sponsors, ...sponsors]
      : sponsors;

  const stepSlide = (delta: number) => {
    setDirection(delta >= 0 ? 1 : -1);
    setActiveIndex(
      (prev) => (prev + delta + sponsors.length) % sponsors.length,
    );
  };

  const slideContent = currentAd.imageUrl ? (
    <div className="relative h-full w-full bg-[#06131F]">
      <img
        src={currentAd.imageUrl}
        alt={currentAd.name}
        className="h-full w-full object-contain"
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-4 py-2 text-chalk">
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 rounded-md bg-straw px-2 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-deep-green">
            {currentAd.label}
          </span>
          <span className="truncate font-display text-sm font-extrabold uppercase tracking-wide sm:text-base">
            {currentAd.name}
          </span>
          {currentAd.handle && (
            <span className="hidden text-xs font-medium text-straw sm:inline">
              • {currentAd.handle}
            </span>
          )}
        </div>
        {currentAd.linkUrl && (
          <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-straw">
            Visit ↗
          </span>
        )}
      </div>
    </div>
  ) : (
    <PartnerTextSlide ad={currentAd} />
  );

  return (
    <section
      aria-label={title}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      className={`overflow-hidden rounded-2xl border border-deep-green/15 bg-white shadow-sm dark:border-straw/25 dark:bg-[#0B2D22] ${className}`}
    >
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-deep-green/10 px-4 py-2.5 dark:border-straw/15">
        <div className="flex items-center gap-2">
          <span
            className="h-2 w-2 rounded-full bg-straw animate-pulse"
            aria-hidden="true"
          />
          <span className="font-display text-sm font-extrabold uppercase tracking-[0.18em] text-deep-green dark:text-straw">
            {title}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {sponsors.length > 1 && (
            <>
              <span className="font-scoreboard text-xs font-bold text-deep-green/65 dark:text-chalk/70">
                {(activeIndex % sponsors.length) + 1} / {sponsors.length}
              </span>
              <div className="flex items-center gap-1">
                {sponsors.map((sp, idx) => (
                  <button
                    key={sp.id}
                    type="button"
                    aria-label={`Show partner ${sp.name}`}
                    onClick={() => {
                      setDirection(idx >= activeIndex ? 1 : -1);
                      setActiveIndex(idx);
                    }}
                    className={`h-2 rounded-full transition-all ${
                      idx === activeIndex % sponsors.length
                        ? 'w-5 bg-ball-red dark:bg-straw'
                        : 'w-2 bg-deep-green/20 hover:bg-deep-green/40 dark:bg-white/20 dark:hover:bg-white/40'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1 pl-1">
                <button
                  type="button"
                  aria-label="Previous partner ad"
                  onClick={() => stepSlide(-1)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-deep-green/15 bg-chalk text-sm font-bold text-deep-green hover:border-straw dark:border-straw/25 dark:bg-[#071F17] dark:text-straw"
                >
                  ‹
                </button>
                <button
                  type="button"
                  aria-label="Next partner ad"
                  onClick={() => stepSlide(1)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-deep-green/15 bg-chalk text-sm font-bold text-deep-green hover:border-straw dark:border-straw/25 dark:bg-[#071F17] dark:text-straw"
                >
                  ›
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Auto-Sliding Ad Banner Stage */}
      <div className="relative aspect-[2000/779] w-full max-h-[260px] overflow-hidden bg-[#06131F]">
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          <motion.div
            key={currentAd.id}
            custom={direction}
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, x: direction * 56 }
            }
            animate={{ opacity: 1, x: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, x: direction * -56 }
            }
            transition={{ duration: 0.38, ease: 'easeOut' }}
            className="h-full w-full"
          >
            {currentAd.linkUrl ? (
              <a
                href={currentAd.linkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block h-full w-full"
              >
                {slideContent}
              </a>
            ) : (
              slideContent
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Continuous Perimeter Marquee Strip */}
      <div className="partner-marquee-shell overflow-hidden border-t border-deep-green/10 bg-chalk/80 px-3 py-2.5 dark:border-straw/15 dark:bg-[#061812]">
        <div className="partner-marquee-track items-center gap-3">
          {loopChips.map((sp, idx) => {
            const isSelected = sp.id === currentAd.id;
            return (
              <button
                key={`${sp.id}-chip-${idx}`}
                type="button"
                aria-hidden={idx >= sponsors.length}
                tabIndex={idx >= sponsors.length ? -1 : 0}
                onClick={() => {
                  const targetIdx = sponsors.findIndex((s) => s.id === sp.id);
                  if (targetIdx !== -1) {
                    setDirection(targetIdx >= activeIndex ? 1 : -1);
                    setActiveIndex(targetIdx);
                  }
                }}
                className={`inline-flex shrink-0 items-center gap-2.5 rounded-xl border px-3 py-1.5 text-left transition-all ${
                  isSelected
                    ? 'border-straw bg-straw/20 shadow-sm dark:border-straw dark:bg-straw/15'
                    : 'border-deep-green/15 bg-white/90 hover:border-straw/60 dark:border-straw/20 dark:bg-[#0B2D22]'
                }`}
              >
                {sp.imageUrl ? (
                  <img
                    src={sp.imageUrl}
                    alt=""
                    className="h-7 w-12 shrink-0 rounded-md border border-straw/30 bg-[#06131F] object-cover"
                  />
                ) : (
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-deep-green font-display text-[11px] font-extrabold uppercase text-straw dark:bg-straw dark:text-deep-green">
                    {sp.name.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div className="leading-tight">
                  <span className="block text-[9px] font-bold uppercase tracking-widest text-deep-green/60 dark:text-straw/80">
                    {sp.label}
                  </span>
                  <span className="block font-display text-sm font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                    {sp.name}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
