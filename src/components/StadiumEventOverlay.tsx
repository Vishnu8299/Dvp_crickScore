import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

export interface StadiumEventFlash {
  id: string;
  label: 'FOUR!' | 'SIX!' | 'WICKET!' | 'RUN OUT!';
  tone: 'four' | 'six' | 'wicket';
}

interface StadiumEventOverlayProps {
  event: StadiumEventFlash | null;
}

const BURST_RAYS = [0, 45, 90, 135, 180, 225, 270, 315];

function BoundaryBallEffect({ event }: { event: StadiumEventFlash }) {
  const prefersReducedMotion = useReducedMotion();
  const isSix = event.tone === 'six';

  return (
    <motion.div
      key={event.id}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden [perspective:900px]"
      aria-live="polite"
    >
      {/* Boundary Gold radial burst (< 1.4s total) */}
      <motion.div
        initial={{ scale: 0.25, opacity: 0 }}
        animate={
          prefersReducedMotion
            ? { scale: 1, opacity: [0, 0.6, 0] }
            : { scale: [0.25, 1.3, 1.65], opacity: [0, 0.85, 0] }
        }
        transition={{ duration: 1.05, ease: 'easeOut' }}
        className="absolute h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(255,194,51,0.72)_0%,rgba(229,51,42,0.28)_45%,rgba(11,27,58,0)_75%)]"
      />

      {/* Gold Burst Rays */}
      {!prefersReducedMotion &&
        BURST_RAYS.map((deg) => (
          <motion.span
            key={deg}
            initial={{ scaleY: 0.2, opacity: 0.95, rotate: deg }}
            animate={{ scaleY: 1.6, opacity: 0, rotate: deg }}
            transition={{ duration: 0.85, ease: 'easeOut' }}
            style={{ transformOrigin: '50% 100%' }}
            className="absolute h-28 w-1 -translate-y-14 rounded-full bg-gradient-to-t from-[#FFC233] via-[#FFC233] to-transparent"
          />
        ))}

      {/* 3D Red Leather Cricket Ball flying toward the viewer */}
      {!prefersReducedMotion && (
        <motion.div
          initial={{ scale: 0.25, y: 20, rotate: -180, opacity: 0.35 }}
          animate={{
            scale: [0.3, 1.15, 1.45],
            y: [16, -24, -44],
            rotate: [-160, 120, 260],
            opacity: [0.4, 1, 1, 0],
          }}
          transition={{ duration: 1.15, ease: [0.16, 1, 0.3, 1] }}
          className="relative mb-28 flex h-16 w-16 items-center justify-center rounded-full ring-2 ring-[#FFC233]/75 shadow-[0_14px_34px_rgba(229,51,42,0.85)]"
          style={{
            background:
              'radial-gradient(circle at 32% 28%, #ff9b94 0%, #E5332A 46%, #7d100a 100%)',
          }}
        >
          {/* Stitched White Seam */}
          <span className="h-14 w-3.5 rotate-12 rounded-full border-x-2 border-dashed border-[#F7F9FF]" />
        </motion.div>
      )}

      {/* Broadcast Callout Plate */}
      <motion.div
        initial={
          prefersReducedMotion
            ? { opacity: 0, scale: 0.9 }
            : { opacity: 0, scale: 0.65, rotateX: -35, y: 20 }
        }
        animate={{ opacity: 1, scale: 1, rotateX: 0, y: 18 }}
        exit={{ opacity: 0, scale: 0.9, y: -12 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className={`absolute mt-20 rounded-2xl px-7 py-2.5 font-display text-4xl font-extrabold uppercase tracking-[0.16em] shadow-2xl sm:text-5xl ${
          isSix
            ? 'bg-[#E5332A] text-[#F7F9FF] ring-4 ring-[#FFC233]'
            : 'bg-[#FFC233] text-[#0B1B3A] ring-4 ring-[#F7F9FF]/75'
        }`}
      >
        {event.label}
      </motion.div>
    </motion.div>
  );
}

function WicketStumpsEffect({ event }: { event: StadiumEventFlash }) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      key={event.id}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden [perspective:780px]"
      aria-live="polite"
    >
      {/* Red Impact Glow */}
      <motion.div
        initial={{ scale: 0.3, opacity: 0 }}
        animate={{ scale: [0.3, 1.2, 1.4], opacity: [0, 0.72, 0] }}
        transition={{ duration: 1.0, ease: 'easeOut' }}
        className="absolute h-60 w-60 rounded-full bg-[radial-gradient(circle,rgba(229,51,42,0.68)_0%,rgba(255,194,51,0.22)_45%,rgba(11,27,58,0)_75%)]"
      />

      {/* 3D Perspective Scattering Stumps & Bails (< 1.25s) */}
      <div className="relative mb-3 flex h-28 w-28 items-end justify-center gap-3 [transform-style:preserve-3d]">
        {/* Left Bail */}
        <motion.span
          initial={{ x: -10, y: -74, rotate: 0, opacity: 1 }}
          animate={
            prefersReducedMotion
              ? { opacity: 0 }
              : { x: -58, y: -120, rotate: -145, opacity: [1, 1, 0] }
          }
          transition={{ duration: 0.95, delay: 0.08, ease: 'easeOut' }}
          className="absolute h-1.5 w-7 rounded-full bg-[#FFC233] shadow-md"
        />
        {/* Right Bail */}
        <motion.span
          initial={{ x: 10, y: -74, rotate: 0, opacity: 1 }}
          animate={
            prefersReducedMotion
              ? { opacity: 0 }
              : { x: 62, y: -125, rotate: 155, opacity: [1, 1, 0] }
          }
          transition={{ duration: 0.95, delay: 0.08, ease: 'easeOut' }}
          className="absolute h-1.5 w-7 rounded-full bg-[#FFC233] shadow-md"
        />

        {/* Off / Left Stump */}
        <motion.div
          initial={{ x: 0, y: 0, rotateZ: 0, rotateX: 0, opacity: 1 }}
          animate={
            prefersReducedMotion
              ? { rotateZ: -18, opacity: 0.9 }
              : {
                  x: -44,
                  y: 12,
                  rotateZ: -46,
                  rotateX: 28,
                  opacity: [1, 1, 0],
                }
          }
          transition={{ duration: 1.05, delay: 0.06, ease: 'easeOut' }}
          style={{ transformOrigin: '50% 90%' }}
          className="h-20 w-2.5 rounded-t-full bg-gradient-to-b from-[#FFC233] via-[#F7F9FF] to-[#FFC233] shadow-lg"
        />

        {/* Middle Stump */}
        <motion.div
          initial={{ x: 0, y: 0, rotateZ: 0, rotateX: 0, opacity: 1 }}
          animate={
            prefersReducedMotion
              ? { rotateZ: 6, opacity: 0.9 }
              : {
                  x: 4,
                  y: -18,
                  rotateZ: 14,
                  rotateX: 62,
                  opacity: [1, 1, 0],
                }
          }
          transition={{ duration: 1.05, delay: 0.04, ease: 'easeOut' }}
          style={{ transformOrigin: '50% 85%' }}
          className="h-20 w-2.5 rounded-t-full bg-gradient-to-b from-[#E5332A] via-[#F7F9FF] to-[#FFC233] shadow-lg"
        />

        {/* Leg / Right Stump */}
        <motion.div
          initial={{ x: 0, y: 0, rotateZ: 0, rotateY: 0, opacity: 1 }}
          animate={
            prefersReducedMotion
              ? { rotateZ: 22, opacity: 0.9 }
              : {
                  x: 48,
                  y: 14,
                  rotateZ: 52,
                  rotateY: -36,
                  opacity: [1, 1, 0],
                }
          }
          transition={{ duration: 1.05, delay: 0.06, ease: 'easeOut' }}
          style={{ transformOrigin: '50% 90%' }}
          className="h-20 w-2.5 rounded-t-full bg-gradient-to-b from-[#FFC233] via-[#F7F9FF] to-[#FFC233] shadow-lg"
        />
      </div>

      {/* WICKET! / RUN OUT! Banner */}
      <motion.div
        initial={
          prefersReducedMotion
            ? { opacity: 0, scale: 0.9 }
            : { opacity: 0, scale: 0.7, rotateX: -30 }
        }
        animate={{ opacity: 1, scale: 1, rotateX: 0 }}
        exit={{ opacity: 0, scale: 0.9 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="rounded-2xl bg-[#E5332A] px-7 py-2.5 font-display text-4xl font-extrabold uppercase tracking-[0.16em] text-[#F7F9FF] ring-4 ring-[#F7F9FF] shadow-2xl sm:text-5xl"
      >
        {event.label}
      </motion.div>
    </motion.div>
  );
}

/**
 * Lazy-loaded 3D CSS/Framer event celebration overlay (< 1.5s, non-blocking).
 */
export default function StadiumEventOverlay({
  event,
}: StadiumEventOverlayProps) {
  return (
    <AnimatePresence>
      {event &&
        (event.tone === 'wicket' ? (
          <WicketStumpsEffect key={event.id} event={event} />
        ) : (
          <BoundaryBallEffect key={event.id} event={event} />
        ))}
    </AnimatePresence>
  );
}
