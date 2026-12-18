import { domAnimation, LazyMotion, m } from 'framer-motion';
import type { ActiveDeliveryPlayback } from '../motion/useDeliveryFeed';
import {
  PARTICLE_LIMITS,
  prefersReducedMotion,
  STAGE_COLORS,
  STAGE_VIEWBOX,
} from '../motion/deliveryConfig';
import { StageBall } from './stage/StageBall';
import { StageBurst } from './stage/StageBurst';
import { StageFielders } from './stage/StageFielders';
import { StageStumps } from './stage/StageStumps';

interface DeliveryStageProps {
  playback: ActiveDeliveryPlayback | null;
  freeHitActive?: boolean;
  enabled?: boolean;
  compact?: boolean;
  className?: string;
}

/**
 * Top-down GPU-friendly cricket broadcast pitch & oval stage.
 * Animates only transform and opacity on motion.g nodes via Framer Motion LazyMotion.
 */
export function DeliveryStage({
  playback,
  freeHitActive = false,
  enabled = true,
  compact = false,
  className = '',
}: DeliveryStageProps) {
  const reducedMotion = prefersReducedMotion() || !enabled;
  const delivery = enabled ? playback?.descriptor ?? null : null;
  const durationSec = playback ? playback.durationMs / 1000 : 1.2;

  const isSix = delivery?.kind === 'six';
  const isWicket = delivery?.kind === 'wicket';

  let brokenEnd: 'none' | 'batter' | 'bowler' = 'none';
  if (isWicket && delivery.wicket) {
    if (
      delivery.wicket === 'bowled' ||
      delivery.wicket === 'hitwicket' ||
      delivery.wicket === 'stumped'
    ) {
      brokenEnd = 'batter';
    } else if (delivery.wicket === 'runout') {
      brokenEnd = delivery.dismissedEnd;
    }
  }

  return (
    <LazyMotion features={domAnimation}>
      <div
        className={`relative overflow-hidden rounded-2xl border transition-colors ${
          freeHitActive
            ? 'border-straw ring-2 ring-straw/60'
            : 'border-chalk/15'
        } ${compact ? 'bg-[#07261C]/90' : 'bg-[#07261C]/80'} ${className}`}
      >
        {/* Free Hit Banner Pill inside Stage */}
        {freeHitActive && (
          <div className="pointer-events-none absolute left-2.5 top-2 z-10 rounded-md bg-straw px-2 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-widest text-deep-green shadow">
            Free Hit
          </div>
        )}

        {/* Speed indicator badge when catching up queue */}
        {playback && playback.speedMultiplier > 1 && (
          <div className="pointer-events-none absolute right-2.5 top-2 z-10 rounded-md bg-black/50 px-1.5 py-0.5 font-scoreboard text-[10px] font-bold text-straw">
            {playback.speedMultiplier}x
          </div>
        )}

        <svg
          viewBox={`0 0 ${STAGE_VIEWBOX.width} ${STAGE_VIEWBOX.height}`}
          className={
            compact
              ? 'block h-full w-full'
              : 'mx-auto block h-auto max-h-[200px] w-full sm:max-h-[220px]'
          }
          role="img"
          aria-label="Live cricket pitch delivery visualization"
        >
          <defs>
            <clipPath id="dvppl-stage-oval-clip">
              <ellipse
                cx={STAGE_VIEWBOX.centerX}
                cy={STAGE_VIEWBOX.centerY}
                rx={STAGE_VIEWBOX.outerRx}
                ry={STAGE_VIEWBOX.outerRy}
              />
            </clipPath>
          </defs>

          {/* Outer Shake Container (4px shake ONLY on SIX when motion is allowed) */}
          <m.g
            key={isSix && !reducedMotion ? `shake-${delivery?.ballId}` : 'stable'}
            initial={{ x: 0, y: 0 }}
            animate={
              isSix && !reducedMotion
                ? {
                    x: [
                      0,
                      -PARTICLE_LIMITS.stageShakePx,
                      PARTICLE_LIMITS.stageShakePx,
                      -2,
                      2,
                      0,
                    ],
                    y: [0, 2, -2, 1, 0],
                  }
                : { x: 0, y: 0 }
            }
            transition={{
              delay: durationSec * 0.45,
              duration: 0.34,
              ease: 'easeOut',
            }}
          >
            {/* Cricket Field Oval + Mowing Stripes */}
            <g clipPath="url(#dvppl-stage-oval-clip)">
              <rect
                x={0}
                y={0}
                width={STAGE_VIEWBOX.width}
                height={STAGE_VIEWBOX.height}
                fill={STAGE_COLORS.stripeDark}
              />
              {[0, 2, 4, 6, 8, 10].map((stripeIdx) => (
                <rect
                  key={stripeIdx}
                  x={22 + stripeIdx * 32}
                  y={16}
                  width={16}
                  height={208}
                  fill={STAGE_COLORS.stripeLight}
                />
              ))}
            </g>

            {/* 30-yard Dashed Circle */}
            <ellipse
              cx={STAGE_VIEWBOX.centerX}
              cy={STAGE_VIEWBOX.centerY}
              rx={STAGE_VIEWBOX.innerRingRx}
              ry={STAGE_VIEWBOX.innerRingRy}
              fill="none"
              stroke={STAGE_COLORS.chalk}
              strokeOpacity={0.28}
              strokeWidth={1}
              strokeDasharray="4 4"
            />

            {/* Chalk Boundary Rope */}
            <ellipse
              cx={STAGE_VIEWBOX.centerX}
              cy={STAGE_VIEWBOX.centerY}
              rx={STAGE_VIEWBOX.outerRx}
              ry={STAGE_VIEWBOX.outerRy}
              fill="none"
              stroke={STAGE_COLORS.chalk}
              strokeOpacity={0.78}
              strokeWidth={2}
            />

            {/* SIX: Red Rope Glow for 0.6s */}
            {isSix && !reducedMotion && (
              <m.g
                key={`rope-glow-${delivery?.ballId}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 1, 0] }}
                transition={{ delay: durationSec * 0.46, duration: 0.6 }}
              >
                <ellipse
                  cx={STAGE_VIEWBOX.centerX}
                  cy={STAGE_VIEWBOX.centerY}
                  rx={STAGE_VIEWBOX.outerRx}
                  ry={STAGE_VIEWBOX.outerRy}
                  fill="none"
                  stroke={STAGE_COLORS.ballRed}
                  strokeWidth={4}
                />
              </m.g>
            )}

            {/* Sand-Coloured Pitch & Creases */}
            <rect
              x={STAGE_VIEWBOX.pitchX}
              y={STAGE_VIEWBOX.pitchY}
              width={STAGE_VIEWBOX.pitchW}
              height={STAGE_VIEWBOX.pitchH}
              rx={3}
              fill={STAGE_COLORS.pitch}
              stroke={STAGE_COLORS.pitchBorder}
              strokeWidth={0.9}
            />
            {/* Top Bowler Crease & Bottom Batter Popping Crease */}
            <line
              x1={STAGE_VIEWBOX.pitchX - 5}
              y1={STAGE_VIEWBOX.bowlerCreaseY}
              x2={STAGE_VIEWBOX.pitchX + STAGE_VIEWBOX.pitchW + 5}
              y2={STAGE_VIEWBOX.bowlerCreaseY}
              stroke={STAGE_COLORS.chalk}
              strokeOpacity={0.85}
              strokeWidth={1.1}
            />
            <line
              x1={STAGE_VIEWBOX.pitchX - 5}
              y1={STAGE_VIEWBOX.batterCreaseY}
              x2={STAGE_VIEWBOX.pitchX + STAGE_VIEWBOX.pitchW + 5}
              y2={STAGE_VIEWBOX.batterCreaseY}
              stroke={STAGE_COLORS.chalk}
              strokeOpacity={0.85}
              strokeWidth={1.1}
            />

            {/* Wicket Brief Field Dim (0.3s) */}
            {isWicket && !reducedMotion && (
              <m.g
                key={`dim-${delivery?.ballId}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0.35, 0] }}
                transition={{ delay: durationSec * 0.25, duration: 0.3 }}
              >
                <ellipse
                  cx={STAGE_VIEWBOX.centerX}
                  cy={STAGE_VIEWBOX.centerY}
                  rx={STAGE_VIEWBOX.outerRx}
                  ry={STAGE_VIEWBOX.outerRy}
                  fill="#000000"
                />
              </m.g>
            )}

            {/* Stumps, Fielders & Batters, Ball, Particles & Badges */}
            <StageStumps
              brokenEnd={brokenEnd}
              durationSec={durationSec}
              reducedMotion={reducedMotion}
            />
            <StageFielders
              delivery={delivery}
              durationSec={durationSec}
              reducedMotion={reducedMotion}
            />
            <StageBall
              delivery={delivery}
              durationSec={durationSec}
              reducedMotion={reducedMotion}
            />
            <StageBurst
              delivery={delivery}
              durationSec={durationSec}
              reducedMotion={reducedMotion}
            />
          </m.g>
        </svg>
      </div>
    </LazyMotion>
  );
}
