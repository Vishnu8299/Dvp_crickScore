import { m } from 'framer-motion';
import type { DeliveryDescriptor } from '../../engine/delivery';
import {
  STAGE_COLORS,
  STAGE_VIEWBOX,
  STANDARD_T10_FIELDERS,
} from '../../motion/deliveryConfig';

interface StageFieldersProps {
  delivery: DeliveryDescriptor | null;
  durationSec: number;
  reducedMotion: boolean;
}

export function StageFielders({
  delivery,
  durationSec,
  reducedMotion,
}: StageFieldersProps) {
  const cx = STAGE_VIEWBOX.centerX;
  const strikerHomeY = STAGE_VIEWBOX.batterCreaseY;
  const nonStrikerHomeY = STAGE_VIEWBOX.bowlerCreaseY;

  const isCaught = delivery?.kind === 'wicket' && delivery.wicket === 'caught';
  const isRunOut = delivery?.kind === 'wicket' && delivery.wicket === 'runout';
  const isStrikerOut =
    delivery?.kind === 'wicket' && delivery.dismissedEnd === 'batter';
  const isNonStrikerOut =
    delivery?.kind === 'wicket' && delivery.dismissedEnd === 'bowler';

  const swapDelta = nonStrikerHomeY - strikerHomeY; // -64 moves batter -> bowler end

  // Compute batter X/Y keyframe path for runs / bye / legbye
  let strikerSwapY: number[] = [0];
  let nonStrikerSwapY: number[] = [0];
  let runDelay = 0;
  let swapDur = 0.35;

  if (
    delivery &&
    !reducedMotion &&
    (delivery.kind === 'runs' ||
      delivery.kind === 'bye' ||
      delivery.kind === 'legbye')
  ) {
    const swaps = Math.min(3, Math.max(1, delivery.runs));
    runDelay = durationSec * 0.28;
    swapDur = Math.min(durationSec * 0.65, swaps * 0.35);
    const sFrames = [0];
    const nsFrames = [0];
    for (let i = 1; i <= swaps; i += 1) {
      const odd = i % 2 === 1;
      sFrames.push(odd ? swapDelta : 0);
      nsFrames.push(odd ? -swapDelta : 0);
    }
    strikerSwapY = sFrames;
    nonStrikerSwapY = nsFrames;
  }

  const targetFielder = isCaught
    ? STANDARD_T10_FIELDERS[delivery.direction.ringFielderIndex]
    : null;

  return (
    <g>
      {/* Static 11 T10 fielders */}
      {STANDARD_T10_FIELDERS.map((f) => {
        const isCatcher = targetFielder?.id === f.id;
        return (
          <g key={f.id}>
            <circle
              cx={f.x}
              cy={f.y}
              r={isCatcher ? 4.4 : 3.4}
              fill={isCatcher ? STAGE_COLORS.ballRed : STAGE_COLORS.fielderFill}
              stroke={STAGE_COLORS.chalk}
              strokeWidth={1.1}
            />
            {isCatcher && !reducedMotion && (
              <m.g
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: [0.9, 2.3], opacity: [0.9, 0] }}
                transition={{
                  delay: durationSec * 0.56,
                  duration: durationSec * 0.34,
                  ease: 'easeOut',
                }}
                style={{ transformOrigin: `${f.x}px ${f.y}px` }}
              >
                <circle
                  cx={f.x}
                  cy={f.y}
                  r={6}
                  fill="none"
                  stroke={STAGE_COLORS.straw}
                  strokeWidth={1.8}
                />
              </m.g>
            )}
            {isCatcher && delivery?.fielderName && (
              <text
                x={f.x}
                y={f.y - 8}
                textAnchor="middle"
                fill={STAGE_COLORS.straw}
                fontSize={8}
                fontWeight={700}
                fontFamily="Barlow Condensed, sans-serif"
              >
                {delivery.fielderName}
              </text>
            )}
          </g>
        );
      })}

      {/* Striker Dot (bottom crease) */}
      <m.g
        key={`striker-${delivery?.ballId ?? 'idle'}`}
        initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
        animate={
          reducedMotion || !delivery
            ? { opacity: isStrikerOut ? 0.35 : 1 }
            : delivery.kind === 'dot'
              ? { scale: [1, 1.35, 1] }
              : isRunOut && isStrikerOut
                ? { y: [0, -18, -14], opacity: [1, 1, 0.25] }
                : isStrikerOut
                  ? { opacity: [1, 1, 0] }
                  : strikerSwapY.length > 1
                    ? { y: strikerSwapY }
                    : { scale: 1 }
        }
        transition={
          delivery?.kind === 'dot'
            ? { delay: durationSec * 0.45, duration: durationSec * 0.28 }
            : isStrikerOut
              ? { delay: durationSec * 0.35, duration: durationSec * 0.4 }
              : strikerSwapY.length > 1
                ? { delay: runDelay, duration: swapDur, ease: 'easeInOut' }
                : { duration: 0.2 }
        }
        style={{ transformOrigin: `${cx}px ${strikerHomeY}px` }}
      >
        <circle
          cx={cx}
          cy={strikerHomeY}
          r={5}
          fill={STAGE_COLORS.strikerFill}
          stroke={STAGE_COLORS.stripeDark}
          strokeWidth={1.4}
        />
        <circle
          cx={cx}
          cy={strikerHomeY}
          r={7.5}
          fill="none"
          stroke={STAGE_COLORS.straw}
          strokeWidth={0.9}
          strokeOpacity={0.55}
        />
      </m.g>

      {/* Non-Striker Dot (top crease) */}
      <m.g
        key={`nonstriker-${delivery?.ballId ?? 'idle'}`}
        initial={{ x: 0, y: 0, opacity: 1 }}
        animate={
          reducedMotion || !delivery
            ? { opacity: isNonStrikerOut ? 0.35 : 1 }
            : isRunOut && isNonStrikerOut
              ? { y: [0, 18, 14], opacity: [1, 1, 0.25] }
              : nonStrikerSwapY.length > 1
                ? { y: nonStrikerSwapY }
                : { opacity: 1 }
        }
        transition={
          isNonStrikerOut
            ? { delay: durationSec * 0.35, duration: durationSec * 0.4 }
            : nonStrikerSwapY.length > 1
              ? { delay: runDelay, duration: swapDur, ease: 'easeInOut' }
              : { duration: 0.2 }
        }
        style={{ transformOrigin: `${cx - 8}px ${nonStrikerHomeY}px` }}
      >
        <circle
          cx={cx - 8}
          cy={nonStrikerHomeY}
          r={4.2}
          fill={STAGE_COLORS.nonStrikerFill}
          stroke={STAGE_COLORS.stripeDark}
          strokeWidth={1.2}
        />
      </m.g>

      {/* Red Cross on Dismissed End + New Batter Walking in on Striker Dismissal */}
      {delivery?.kind === 'wicket' && (
        <>
          <m.g
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: [0.6, 1.15, 1], opacity: [0, 1, 1, 0] }}
            transition={{
              delay: reducedMotion ? 0 : durationSec * 0.42,
              duration: reducedMotion ? 0.35 : durationSec * 0.55,
            }}
            style={{
              transformOrigin: `${isNonStrikerOut ? cx - 8 : cx}px ${
                isNonStrikerOut ? nonStrikerHomeY + 14 : strikerHomeY
              }px`,
            }}
          >
            <path
              d={
                isNonStrikerOut
                  ? `M ${cx - 13} ${nonStrikerHomeY + 9} L ${cx - 3} ${nonStrikerHomeY + 19} M ${cx - 3} ${nonStrikerHomeY + 9} L ${cx - 13} ${nonStrikerHomeY + 19}`
                  : `M ${cx - 5} ${strikerHomeY - 5} L ${cx + 5} ${strikerHomeY + 5} M ${cx + 5} ${strikerHomeY - 5} L ${cx - 5} ${strikerHomeY + 5}`
              }
              stroke={STAGE_COLORS.ballRed}
              strokeWidth={2.5}
              strokeLinecap="round"
            />
          </m.g>

          {!reducedMotion && isStrikerOut && (
            <m.g
              initial={{
                x: STAGE_VIEWBOX.pavilionEntryX - cx,
                y: STAGE_VIEWBOX.pavilionEntryY - strikerHomeY,
                opacity: 0,
              }}
              animate={{ x: 0, y: 0, opacity: [0, 1, 1] }}
              transition={{
                delay: durationSec * 0.62,
                duration: durationSec * 0.36,
                ease: 'easeOut',
              }}
              style={{ transformOrigin: `${cx}px ${strikerHomeY}px` }}
            >
              <circle
                cx={cx}
                cy={strikerHomeY}
                r={4.5}
                fill={STAGE_COLORS.straw}
                stroke={STAGE_COLORS.chalk}
                strokeWidth={1.3}
              />
            </m.g>
          )}
        </>
      )}
    </g>
  );
}
