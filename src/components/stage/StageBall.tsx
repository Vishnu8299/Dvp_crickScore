import { m } from 'framer-motion';
import type { DeliveryDescriptor } from '../../engine/delivery';
import {
  BALL_SIZE,
  STAGE_COLORS,
  STAGE_EASING,
  STAGE_VIEWBOX,
} from '../../motion/deliveryConfig';

interface StageBallProps {
  delivery: DeliveryDescriptor | null;
  durationSec: number;
  reducedMotion: boolean;
}

export function StageBall({
  delivery,
  durationSec,
  reducedMotion,
}: StageBallProps) {
  const cx = STAGE_VIEWBOX.centerX;
  const startY = STAGE_VIEWBOX.bowlerEndY - 10; // 74
  const pitchBounceY = 132; // ~70% along bowler-to-batter track
  const batY = STAGE_VIEWBOX.batterCreaseY; // 152

  if (!delivery || reducedMotion) {
    return null;
  }

  // Undo: reverse fade-out of the previous shot line
  if (delivery.kind === 'undo') {
    const { boundaryX, boundaryY } = delivery.direction;
    return (
      <m.g
        key={`undo-${delivery.ballId}`}
        initial={{ opacity: 0.85 }}
        animate={{ opacity: 0 }}
        transition={{ duration: durationSec * 0.85, ease: 'easeOut' }}
      >
        <line
          x1={cx}
          y1={batY}
          x2={(cx + boundaryX) / 2}
          y2={(batY + boundaryY) / 2}
          stroke={STAGE_COLORS.straw}
          strokeWidth={2}
          strokeDasharray="4 4"
        />
        <circle
          cx={cx}
          cy={batY}
          r={BALL_SIZE.radius}
          fill={STAGE_COLORS.ballRed}
          stroke={STAGE_COLORS.ballSeam}
          strokeWidth={1}
        />
      </m.g>
    );
  }

  // Build ball & shadow trajectories from delivery kind
  let ballX: number[] = [cx, cx, cx];
  let ballY: number[] = [startY, pitchBounceY, batY];
  let ballScale: number[] = [1, 1.08, 1];
  let shadowX: number[] = [cx, cx, cx];
  let shadowY: number[] = [startY + 3, pitchBounceY + 2, batY + 3];
  let shadowOpacity: number[] = [0.45, 0.35, 0.45];
  let ballOpacity: number[] = [1, 1, 0];
  let times: number[] = [0, 0.48, 1];

  const {
    fielderX,
    fielderY,
    boundaryX,
    boundaryY,
    beyondRopeX,
    beyondRopeY,
  } = delivery.direction;

  switch (delivery.kind) {
    case 'dot':
      ballX = [cx, cx, cx, cx];
      ballY = [startY, pitchBounceY, batY, batY - 4];
      ballScale = [1, 1.08, 1, 0.9];
      shadowX = [cx, cx, cx, cx];
      shadowY = [startY + 3, pitchBounceY + 2, batY + 3, batY - 1];
      shadowOpacity = [0.4, 0.35, 0.45, 0];
      ballOpacity = [1, 1, 1, 0];
      times = [0, 0.35, 0.52, 0.85];
      break;

    case 'runs': {
      const targetX = cx + (fielderX - cx) * 0.78;
      const targetY = batY + (fielderY - batY) * 0.78;
      ballX = [cx, cx, cx, targetX];
      ballY = [startY, pitchBounceY, batY, targetY];
      ballScale = [1, 1.06, 1, 0.95];
      shadowX = [cx, cx, cx, targetX];
      shadowY = [startY + 3, pitchBounceY + 2, batY + 3, targetY + 3];
      shadowOpacity = [0.4, 0.35, 0.45, 0];
      ballOpacity = [1, 1, 1, 0];
      times = [0, 0.22, 0.34, 0.82];
      break;
    }

    case 'four':
      ballX = [cx, cx, cx, boundaryX];
      ballY = [startY, pitchBounceY, batY, boundaryY];
      ballScale = [1, 1.06, 1.08, 1];
      shadowX = [cx, cx, cx, boundaryX];
      shadowY = [startY + 3, pitchBounceY + 2, batY + 3, boundaryY + 3];
      shadowOpacity = [0.4, 0.35, 0.45, 0];
      ballOpacity = [1, 1, 1, 0];
      times = [0, 0.2, 0.3, 0.78];
      break;

    case 'six': {
      const midAirX = cx + (beyondRopeX - cx) * 0.52;
      const midAirY = batY + (beyondRopeY - batY) * 0.52 - 14;
      const groundMidX = cx + (beyondRopeX - cx) * 0.52;
      const groundMidY = batY + (beyondRopeY - batY) * 0.52 + 4;
      ballX = [cx, cx, cx, midAirX, beyondRopeX];
      ballY = [startY, pitchBounceY, batY, midAirY, beyondRopeY];
      ballScale = [1, 1.05, 1.05, BALL_SIZE.sixMaxScale, 1.15];
      shadowX = [cx, cx, cx, groundMidX, beyondRopeX];
      shadowY = [startY + 3, pitchBounceY + 2, batY + 3, groundMidY, beyondRopeY + 4];
      shadowOpacity = [0.4, 0.35, 0.4, 0.28, 0];
      ballOpacity = [1, 1, 1, 1, 0];
      times = [0, 0.16, 0.26, 0.56, 0.86];
      break;
    }

    case 'wide': {
      const side = delivery.direction.dx >= 0 ? 18 : -18;
      ballX = [cx, cx + side * 0.5, cx + side, cx + side];
      ballY = [startY, pitchBounceY, batY + 8, STAGE_VIEWBOX.batterEndY + 22];
      ballScale = [1, 1.05, 1, 0.9];
      shadowX = ballX;
      shadowY = ballY.map((y) => y + 3);
      shadowOpacity = [0.4, 0.35, 0.4, 0];
      ballOpacity = [1, 1, 1, 0];
      times = [0, 0.35, 0.6, 0.88];
      break;
    }

    case 'noball':
      ballX = [cx, cx, cx, cx + (fielderX - cx) * 0.45];
      ballY = [startY, pitchBounceY, batY, batY + (fielderY - batY) * 0.45];
      ballScale = [1, 1.06, 1.05, 0.95];
      shadowX = ballX;
      shadowY = ballY.map((y) => y + 3);
      shadowOpacity = [0.4, 0.35, 0.4, 0];
      ballOpacity = [1, 1, 1, 0];
      times = [0, 0.24, 0.38, 0.84];
      break;

    case 'bye':
    case 'legbye':
      ballX = [cx, cx, cx + 3, cx];
      ballY = [startY, pitchBounceY, batY + 4, STAGE_VIEWBOX.batterEndY + 20];
      ballScale = [1, 1.05, 1, 0.92];
      shadowX = ballX;
      shadowY = ballY.map((y) => y + 3);
      shadowOpacity = [0.4, 0.35, 0.4, 0];
      ballOpacity = [1, 1, 1, 0];
      times = [0, 0.26, 0.42, 0.82];
      break;

    case 'wicket':
      if (delivery.wicket === 'caught') {
        const apexX = cx + (fielderX - cx) * 0.5;
        const apexY = batY + (fielderY - batY) * 0.5 - 12;
        ballX = [cx, cx, cx, apexX, fielderX];
        ballY = [startY, pitchBounceY, batY, apexY, fielderY];
        ballScale = [1, 1.05, 1, 1.65, 1];
        shadowX = [cx, cx, cx, apexX, fielderX];
        shadowY = [startY + 3, pitchBounceY + 2, batY + 3, apexY + 14, fielderY + 3];
        shadowOpacity = [0.4, 0.35, 0.4, 0.28, 0];
        ballOpacity = [1, 1, 1, 1, 0];
        times = [0, 0.16, 0.26, 0.46, 0.65];
      } else if (delivery.wicket === 'runout') {
        const stumpX = cx;
        const stumpY =
          delivery.dismissedEnd === 'bowler'
            ? STAGE_VIEWBOX.bowlerEndY
            : STAGE_VIEWBOX.batterEndY;
        ballX = [cx, cx, cx, fielderX, stumpX];
        ballY = [startY, pitchBounceY, batY, fielderY, stumpY];
        ballScale = [1, 1.05, 1, 1, 1];
        shadowX = ballX;
        shadowY = ballY.map((y) => y + 3);
        shadowOpacity = [0.4, 0.35, 0.4, 0.35, 0];
        ballOpacity = [1, 1, 1, 1, 0];
        times = [0, 0.14, 0.22, 0.38, 0.55];
      } else {
        // Bowled / Hit Wicket / Stumped -> straight into batter stumps
        ballX = [cx, cx, cx];
        ballY = [startY, pitchBounceY, STAGE_VIEWBOX.batterEndY];
        ballScale = [1, 1.06, 1.02];
        shadowX = ballX;
        shadowY = ballY.map((y) => y + 3);
        shadowOpacity = [0.4, 0.35, 0];
        ballOpacity = [1, 1, 0];
        times = [0, 0.18, 0.34];
      }
      break;
  }

  return (
    <g key={`ball-${delivery.ballId}`}>
      {/* Speed / trail lines for FOUR */}
      {delivery.kind === 'four' && (
        <m.g
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 0.85, 0] }}
          transition={{ duration: durationSec * 0.72, times: [0, 0.45, 1] }}
        >
          <line
            x1={cx}
            y1={batY}
            x2={boundaryX}
            y2={boundaryY}
            stroke={STAGE_COLORS.straw}
            strokeWidth={2}
            strokeDasharray="6 4"
            strokeLinecap="round"
          />
        </m.g>
      )}

      {/* Ground shadow ellipse */}
      <m.g
        initial={{ x: shadowX[0], y: shadowY[0], opacity: shadowOpacity[0] }}
        animate={{ x: shadowX, y: shadowY, opacity: shadowOpacity }}
        transition={{ duration: durationSec, times, ease: STAGE_EASING.ballTravel }}
      >
        <ellipse
          cx={0}
          cy={0}
          rx={BALL_SIZE.shadowBaseRx}
          ry={BALL_SIZE.shadowBaseRy}
          fill={STAGE_COLORS.shadow}
        />
      </m.g>

      {/* Ball + rotating white seam */}
      <m.g
        initial={{
          x: ballX[0],
          y: ballY[0],
          scale: ballScale[0],
          opacity: ballOpacity[0],
        }}
        animate={{
          x: ballX,
          y: ballY,
          scale: ballScale,
          opacity: ballOpacity,
        }}
        transition={{ duration: durationSec, times, ease: STAGE_EASING.ballTravel }}
      >
        <m.g
          initial={{ rotate: 0 }}
          animate={{ rotate: 540 }}
          transition={{ duration: durationSec, ease: 'linear' }}
        >
          <circle
            cx={0}
            cy={0}
            r={BALL_SIZE.radius}
            fill={STAGE_COLORS.ballRed}
          />
          <path
            d="M -3 -2 Q 0 0 -3 2 M 3 -2 Q 0 0 3 2"
            fill="none"
            stroke={STAGE_COLORS.ballSeam}
            strokeWidth={0.95}
            strokeLinecap="round"
          />
        </m.g>
      </m.g>
    </g>
  );
}
