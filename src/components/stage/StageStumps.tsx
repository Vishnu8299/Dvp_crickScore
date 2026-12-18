import { m } from 'framer-motion';
import { STAGE_COLORS, STAGE_VIEWBOX } from '../../motion/deliveryConfig';

interface StageStumpsProps {
  brokenEnd: 'none' | 'batter' | 'bowler';
  durationSec: number;
  reducedMotion: boolean;
}

function IntactStumpSet({ cx, cy }: { cx: number; cy: number }) {
  return (
    <g>
      {[-4, 0, 4].map((dx) => (
        <line
          key={dx}
          x1={cx + dx}
          y1={cy}
          x2={cx + dx}
          y2={cy - 8}
          stroke={STAGE_COLORS.chalk}
          strokeWidth={1.6}
          strokeLinecap="round"
        />
      ))}
      <line
        x1={cx - 4.5}
        y1={cy - 8}
        x2={cx - 0.5}
        y2={cy - 8}
        stroke={STAGE_COLORS.straw}
        strokeWidth={1.4}
        strokeLinecap="round"
      />
      <line
        x1={cx + 0.5}
        y1={cy - 8}
        x2={cx + 4.5}
        y2={cy - 8}
        stroke={STAGE_COLORS.straw}
        strokeWidth={1.4}
        strokeLinecap="round"
      />
    </g>
  );
}

function BrokenStumpSet({
  cx,
  cy,
  durationSec,
  reducedMotion,
}: {
  cx: number;
  cy: number;
  durationSec: number;
  reducedMotion: boolean;
}) {
  const impactDelay = reducedMotion ? 0 : durationSec * 0.24;
  const breakDur = reducedMotion ? 0.15 : durationSec * 0.35;

  const stumpSpecs = [
    { dx: -4, rot: -52, tx: -5, ty: 2 },
    { dx: 0, rot: 22, tx: 1, ty: 3 },
    { dx: 4, rot: 64, tx: 6, ty: 2 },
  ];

  return (
    <g>
      {stumpSpecs.map((s) => (
        <m.g
          key={s.dx}
          initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
          animate={{
            x: s.tx,
            y: s.ty,
            rotate: reducedMotion ? s.rot * 0.5 : s.rot,
            opacity: 1,
          }}
          transition={{ delay: impactDelay, duration: breakDur, ease: 'easeOut' }}
          style={{ transformOrigin: `${cx + s.dx}px ${cy}px` }}
        >
          <line
            x1={cx + s.dx}
            y1={cy}
            x2={cx + s.dx}
            y2={cy - 8}
            stroke={STAGE_COLORS.chalk}
            strokeWidth={1.6}
            strokeLinecap="round"
          />
        </m.g>
      ))}

      {/* Flying tumbling bails */}
      {[
        { bx: cx - 2.5, tx: -11, ty: -14, rot: -210 },
        { bx: cx + 2.5, tx: 13, ty: -16, rot: 240 },
      ].map((b, idx) => (
        <m.g
          key={idx}
          initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
          animate={
            reducedMotion
              ? { opacity: 0.4 }
              : {
                  x: [0, b.tx * 0.6, b.tx],
                  y: [0, b.ty, b.ty + 10],
                  rotate: [0, b.rot * 0.6, b.rot],
                  opacity: [1, 1, 0],
                }
          }
          transition={{ delay: impactDelay, duration: breakDur * 1.15, ease: 'easeOut' }}
          style={{ transformOrigin: `${b.bx}px ${cy - 8}px` }}
        >
          <line
            x1={b.bx - 2}
            y1={cy - 8}
            x2={b.bx + 2}
            y2={cy - 8}
            stroke={STAGE_COLORS.straw}
            strokeWidth={1.5}
            strokeLinecap="round"
          />
        </m.g>
      ))}
    </g>
  );
}

export function StageStumps({
  brokenEnd,
  durationSec,
  reducedMotion,
}: StageStumpsProps) {
  const cx = STAGE_VIEWBOX.centerX;
  return (
    <g>
      {brokenEnd === 'bowler' ? (
        <BrokenStumpSet
          cx={cx}
          cy={STAGE_VIEWBOX.bowlerEndY}
          durationSec={durationSec}
          reducedMotion={reducedMotion}
        />
      ) : (
        <IntactStumpSet cx={cx} cy={STAGE_VIEWBOX.bowlerEndY} />
      )}

      {brokenEnd === 'batter' ? (
        <BrokenStumpSet
          cx={cx}
          cy={STAGE_VIEWBOX.batterEndY}
          durationSec={durationSec}
          reducedMotion={reducedMotion}
        />
      ) : (
        <IntactStumpSet cx={cx} cy={STAGE_VIEWBOX.batterEndY} />
      )}
    </g>
  );
}
