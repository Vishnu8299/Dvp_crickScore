import { m } from 'framer-motion';
import type { DeliveryDescriptor } from '../../engine/delivery';
import {
  PARTICLE_LIMITS,
  STAGE_COLORS,
  STAGE_VIEWBOX,
} from '../../motion/deliveryConfig';

interface StageBurstProps {
  delivery: DeliveryDescriptor | null;
  durationSec: number;
  reducedMotion: boolean;
}

const SIX_PARTICLE_OFFSETS = Array.from(
  { length: PARTICLE_LIMITS.sixBurstCount },
  (_, idx) => {
    const angle = (idx / PARTICLE_LIMITS.sixBurstCount) * Math.PI * 2;
    const dist = 14 + (idx % 3) * 5;
    return {
      dx: Math.round(Math.cos(angle) * dist * 10) / 10,
      dy: Math.round(Math.sin(angle) * dist * 10) / 10,
    };
  },
);

export function StageBurst({
  delivery,
  durationSec,
  reducedMotion,
}: StageBurstProps) {
  if (!delivery) return null;

  const { boundaryX, boundaryY } = delivery.direction;
  const cx = STAGE_VIEWBOX.centerX;
  const batY = STAGE_VIEWBOX.batterCreaseY;

  const isFour = delivery.kind === 'four';
  const isSix = delivery.kind === 'six';
  const isDot = delivery.kind === 'dot';
  const isWicket = delivery.kind === 'wicket';
  const isNoBall = delivery.kind === 'noball';

  let badgeX: number = cx;
  let badgeY = 50;
  let badgeFill: string = STAGE_COLORS.straw;
  let badgeTextColor: string = STAGE_COLORS.stripeDark;

  if (isFour) {
    badgeX = Math.min(345, Math.max(55, boundaryX));
    badgeY = Math.min(215, Math.max(26, boundaryY));
    badgeFill = STAGE_COLORS.straw;
    badgeTextColor = STAGE_COLORS.stripeDark;
  } else if (isSix) {
    badgeX = Math.min(345, Math.max(55, boundaryX));
    badgeY = Math.min(215, Math.max(26, boundaryY));
    badgeFill = STAGE_COLORS.ballRed;
    badgeTextColor = STAGE_COLORS.chalk;
  } else if (isWicket) {
    badgeFill = STAGE_COLORS.chalk;
    badgeTextColor = STAGE_COLORS.ballRed;
  } else if (isNoBall || delivery.kind === 'wide') {
    badgeFill = STAGE_COLORS.ballRed;
    badgeTextColor = STAGE_COLORS.chalk;
  } else if (delivery.kind === 'undo') {
    badgeFill = STAGE_COLORS.chalk;
    badgeTextColor = STAGE_COLORS.stripeDark;
  }

  return (
    <g>
      {/* Dot ball thud ring at bat */}
      {isDot && !reducedMotion && (
        <m.g
          key={`dot-ring-${delivery.ballId}`}
          initial={{ scale: 0.5, opacity: 0.8 }}
          animate={{ scale: 2.2, opacity: 0 }}
          transition={{ delay: durationSec * 0.45, duration: durationSec * 0.35 }}
          style={{ transformOrigin: `${cx}px ${batY}px` }}
        >
          <circle
            cx={cx}
            cy={batY}
            r={5}
            fill="none"
            stroke={STAGE_COLORS.chalk}
            strokeWidth={1.2}
          />
        </m.g>
      )}

      {/* FOUR: 3 dust puffs + straw ripple ring at boundary */}
      {isFour && !reducedMotion && (
        <>
          {[0.32, 0.5, 0.66].map((frac, idx) => {
            const px = cx + (boundaryX - cx) * frac;
            const py = batY + (boundaryY - batY) * frac;
            return (
              <m.g
                key={`dust-${delivery.ballId}-${idx}`}
                initial={{ scale: 0.4, opacity: 0 }}
                animate={{ scale: [0.4, 1.4], opacity: [0, 0.65, 0] }}
                transition={{ delay: durationSec * frac * 0.75, duration: 0.35 }}
                style={{ transformOrigin: `${px}px ${py}px` }}
              >
                <circle cx={px} cy={py} r={3.5} fill={STAGE_COLORS.dust} />
              </m.g>
            );
          })}

          <m.g
            key={`four-ripple-${delivery.ballId}`}
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: [0.5, 2.8], opacity: [0, 0.95, 0] }}
            transition={{
              delay: durationSec * 0.65,
              duration: durationSec * 0.34,
              ease: 'easeOut',
            }}
            style={{ transformOrigin: `${boundaryX}px ${boundaryY}px` }}
          >
            <circle
              cx={boundaryX}
              cy={boundaryY}
              r={8}
              fill="none"
              stroke={STAGE_COLORS.straw}
              strokeWidth={2.2}
            />
          </m.g>
        </>
      )}

      {/* SIX: 12 red burst particles at boundary crossing */}
      {isSix && !reducedMotion && (
        <g key={`six-burst-${delivery.ballId}`}>
          {SIX_PARTICLE_OFFSETS.map((pt, idx) => (
            <m.g
              key={idx}
              initial={{ x: boundaryX, y: boundaryY, scale: 1, opacity: 0 }}
              animate={{
                x: [boundaryX, boundaryX + pt.dx],
                y: [boundaryY, boundaryY + pt.dy],
                scale: [1.1, 0.4],
                opacity: [0, 1, 0],
              }}
              transition={{
                delay: durationSec * 0.48,
                duration: durationSec * 0.44,
                ease: 'easeOut',
              }}
            >
              <circle cx={0} cy={0} r={2.3} fill={STAGE_COLORS.ballRed} />
            </m.g>
          ))}
        </g>
      )}

      {/* NO BALL: bowler front-foot crease flashes red */}
      {isNoBall && (
        <m.g
          key={`nb-line-${delivery.ballId}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 0.2, 1, 0] }}
          transition={{ duration: durationSec * 0.75 }}
        >
          <line
            x1={STAGE_VIEWBOX.pitchX - 5}
            y1={STAGE_VIEWBOX.bowlerCreaseY}
            x2={STAGE_VIEWBOX.pitchX + STAGE_VIEWBOX.pitchW + 5}
            y2={STAGE_VIEWBOX.bowlerCreaseY}
            stroke={STAGE_COLORS.ballRed}
            strokeWidth={2.8}
            strokeLinecap="round"
          />
        </m.g>
      )}

      {/* Callout Pop Tag (FOUR, SIX, WICKET, RUN OUT, +1..+3, WD, NB, B, LB, UNDO) */}
      {delivery.kind !== 'dot' && (
        <m.g
          key={`badge-${delivery.ballId}`}
          initial={{ scale: 0.6, opacity: 0, y: 6 }}
          animate={{
            scale: [0.7, 1.08, 1],
            opacity: [0, 1, 1, 0],
            y: delivery.kind === 'runs' ? [4, -6, -12] : [4, 0, -4],
          }}
          transition={{
            delay: reducedMotion ? 0 : durationSec * 0.28,
            duration: reducedMotion ? 0.55 : durationSec * 0.7,
            times: [0, 0.22, 0.78, 1],
          }}
          style={{ transformOrigin: `${badgeX}px ${badgeY}px` }}
        >
          <rect
            x={badgeX - 34}
            y={badgeY - 12}
            width={68}
            height={22}
            rx={6}
            fill={badgeFill}
            stroke={isWicket ? STAGE_COLORS.ballRed : STAGE_COLORS.chalk}
            strokeWidth={1.4}
          />
          <text
            x={badgeX}
            y={badgeY + 3}
            textAnchor="middle"
            fill={badgeTextColor}
            fontSize={12}
            fontWeight={800}
            fontFamily="Barlow Condensed, sans-serif"
            letterSpacing="0.08em"
          >
            {delivery.label}
          </text>
        </m.g>
      )}
    </g>
  );
}
