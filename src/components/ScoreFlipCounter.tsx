import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

interface ScoreFlipCounterProps {
  value: number;
  className?: string;
}

/**
 * 3D stadium scoreboard flip counter.
 * Uses initial={false} so digits never animate on initial mount/page reload,
 * and flips via rotateX + opacity only when a digit actually changes.
 */
export function ScoreFlipCounter({
  value,
  className = '',
}: ScoreFlipCounterProps) {
  const prefersReducedMotion = useReducedMotion();
  const chars = String(value).split('');

  return (
    <span
      className={`inline-flex items-baseline font-scoreboard tabular-nums [perspective:520px] ${className}`}
      aria-label={String(value)}
    >
      {chars.map((char, idx) => {
        // Key by position from right so tens/units stay aligned when value grows
        const placeIndex = chars.length - 1 - idx;
        return (
          <span
            key={placeIndex}
            className="relative inline-block overflow-hidden align-baseline"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={`${placeIndex}-${char}`}
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : {
                        rotateX: -88,
                        y: -6,
                        opacity: 0,
                      }
                }
                animate={{
                  rotateX: 0,
                  y: 0,
                  opacity: 1,
                }}
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : {
                        rotateX: 88,
                        y: 6,
                        opacity: 0,
                      }
                }
                transition={{
                  duration: prefersReducedMotion ? 0.08 : 0.26,
                  ease: [0.22, 1, 0.36, 1],
                }}
                style={{
                  transformOrigin: '50% 50%',
                  backfaceVisibility: 'hidden',
                }}
                className="inline-block"
              >
                {char}
              </motion.span>
            </AnimatePresence>
          </span>
        );
      })}
    </span>
  );
}
