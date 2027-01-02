import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useSponsors, type SponsorAd } from '../data/api';
import { SponsorSlot } from './SponsorSlot';

interface PartnerShowcaseProps {
  title?: string;
  variant?: 'full' | 'compact';
  className?: string;
}

const SLIDE_INTERVAL_MS = 2400;
const TRANSITION_DURATION_S = 0.22;

function PartnerTextSlide({ ad }: { ad: SponsorAd }) {
  return (
    <div className="stadium-hero-bg pitch-stripes shimmer-sweep flex h-full w-full flex-col justify-between px-5 py-4 text-chalk sm:flex-row sm:items-center sm:px-8 sm:py-6">
      <div className="min-w-0 space-y-1.5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-straw px-3 py-0.5 font-display text-xs font-extrabold uppercase tracking-widest text-deep-green shadow-sm">
          ★ {ad.label}
        </span>
        <h3 className="truncate font-display text-3xl font-extrabold uppercase tracking-wide text-chalk sm:text-5xl">
          {ad.name}
        </h3>
        {ad.tagline && (
          <p className="line-clamp-2 max-w-xl text-xs font-medium text-chalk/80 sm:text-sm">
            {ad.tagline}
          </p>
        )}
      </div>

      <div className="mt-3 flex shrink-0 items-center gap-3 sm:mt-0">
        {ad.handle && (
          <span className="rounded-xl border border-straw/40 bg-black/30 px-3 py-1.5 font-scoreboard text-xs font-bold text-straw">
            {ad.handle}
          </span>
        )}
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-straw/50 bg-straw/15 font-display text-xl font-extrabold uppercase text-straw shadow-inner sm:h-14 sm:w-14 sm:text-2xl">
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
  const [failedAdIds, setFailedAdIds] = useState<Record<string, boolean>>({});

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
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#FFC233]">
            {title}
          </p>
          <span className="font-scoreboard text-[10px] font-bold uppercase tracking-wider text-[#F7F9FF]/60">
            {sponsors.length} partner{sponsors.length === 1 ? '' : 's'}
          </span>
        </div>
        <div className="partner-marquee-shell overflow-hidden rounded-2xl border border-white/15 bg-[#0B1B3A]/75 p-2">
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

  const slideContent =
    currentAd.imageUrl && !failedAdIds[currentAd.id] ? (
      <div className="relative h-full w-full overflow-hidden bg-[#0B1B3A]">
        <img
          src={currentAd.imageUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl"
        />
        <img
          src={currentAd.imageUrl}
          alt={currentAd.name}
          onError={() =>
            setFailedAdIds((prev) =>
              prev[currentAd.id] ? prev : { ...prev, [currentAd.id]: true },
            )
          }
          className="relative z-10 h-full w-full object-contain"
        />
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
      className={`overflow-hidden rounded-2xl border border-white/15 bg-[#132A55] shadow-lg ${className}`}
    >
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0B1B3A]/75 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="h-2 w-2 shrink-0 rounded-full bg-[#E5332A] animate-pulse"
            aria-hidden="true"
          />
          <span className="font-display text-sm font-extrabold uppercase tracking-[0.18em] text-[#FFC233]">
            {title}
          </span>
          {currentAd.label && (
            <span className="hidden rounded-full border border-[#FFC233]/35 bg-[#132A55] px-2 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-[#F7F9FF] sm:inline-flex">
              {currentAd.label}
            </span>
          )}
        </div>

        {sponsors.length > 1 && (
          <div className="flex items-center gap-1.5">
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
                    ? 'w-5 bg-[#FFC233]'
                    : 'w-2 bg-white/25 hover:bg-white/45'
                }`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Subtle Slide Progress Bar */}
      {sponsors.length > 1 && !paused && !prefersReducedMotion && (
        <div className="h-0.5 w-full overflow-hidden bg-white/10">
          <motion.div
            key={`bar-${activeIndex}`}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: SLIDE_INTERVAL_MS / 1000, ease: 'linear' }}
            style={{ transformOrigin: '0% 50%' }}
            className="h-full w-full bg-gradient-to-r from-[#FFC233] via-[#E5332A] to-[#1FA66A]"
          />
        </div>
      )}

      {/* Fixed-Height Auto-Sliding Ad Banner Stage (zero layout shift across any image dimensions) */}
      <div className="relative h-[190px] w-full overflow-hidden bg-[#0B1B3A] sm:h-[260px] md:h-[310px] lg:h-[350px]">
        <AnimatePresence initial={false} custom={direction}>
          <motion.div
            key={currentAd.id}
            custom={direction}
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, x: direction * 96 }
            }
            animate={{ opacity: 1, x: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, x: direction * -96 }
            }
            transition={{ duration: TRANSITION_DURATION_S, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 h-full w-full"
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
    </section>
  );
}
