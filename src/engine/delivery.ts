import {
  SHOT_VECTORS,
  STANDARD_T10_FIELDERS,
  STAGE_VIEWBOX,
  type ShotVector,
} from '../motion/deliveryConfig';
import type { BallEvent, ExtraType, Innings, Match, WicketType } from '../types';

export type DeliveryKind =
  | 'dot'
  | 'runs'
  | 'four'
  | 'six'
  | 'wide'
  | 'noball'
  | 'bye'
  | 'legbye'
  | 'wicket'
  | 'undo';

export interface DeliveryDirection extends ShotVector {
  boundaryX: number;
  boundaryY: number;
  beyondRopeX: number;
  beyondRopeY: number;
  fielderX: number;
  fielderY: number;
}

export interface DeliveryDescriptor {
  kind: DeliveryKind;
  runs: number;
  extra: ExtraType | null;
  wicket: WicketType | null;
  dismissedEnd: 'batter' | 'bowler';
  direction: DeliveryDirection;
  fielderName?: string;
  strikerName: string;
  bowlerName: string;
  isFreeHit: boolean;
  ballId: string;
  label: string;
}

export interface DeliveryMatchContext {
  innings?: Innings | null;
  match?: Match | null;
}

function hashBallId(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Intersect ray from batter crease (200, 156) along (dx, dy) with boundary ellipse. */
function computeBoundaryPoint(dx: number, dy: number, marginScale = 1): { x: number; y: number } {
  const ox = STAGE_VIEWBOX.centerX;
  const oy = STAGE_VIEWBOX.batterEndY;
  const cx = STAGE_VIEWBOX.centerX;
  const cy = STAGE_VIEWBOX.centerY;
  const rx = STAGE_VIEWBOX.outerRx * marginScale;
  const ry = STAGE_VIEWBOX.outerRy * marginScale;

  // Solve ((ox + t*dx - cx)/rx)^2 + ((oy + t*dy - cy)/ry)^2 = 1 for positive t
  const ux = ox - cx;
  const uy = oy - cy;
  const a = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
  const b = 2 * ((ux * dx) / (rx * rx) + (uy * dy) / (ry * ry));
  const c = (ux * ux) / (rx * rx) + (uy * uy) / (ry * ry) - 1;
  const disc = Math.max(0, b * b - 4 * a * c);
  const t = (-b + Math.sqrt(disc)) / (2 * a);

  return {
    x: Math.round((ox + t * dx) * 10) / 10,
    y: Math.round((oy + t * dy) * 10) / 10,
  };
}

function resolveDirection(ball: BallEvent): DeliveryDirection {
  const optionalZone = (ball as BallEvent & { shotZone?: string }).shotZone;
  let vector: ShotVector | undefined;

  if (optionalZone) {
    const clean = optionalZone.trim().toLowerCase().replace(/[\s_-]/g, '');
    vector = SHOT_VECTORS.find(
      (v) => v.zone === clean || clean.includes(v.zone) || v.zone.includes(clean),
    );
  }

  if (!vector) {
    const idx = hashBallId(ball.id) % SHOT_VECTORS.length;
    vector = SHOT_VECTORS[idx];
  }

  const boundary = computeBoundaryPoint(vector.dx, vector.dy, 1);
  const beyond = computeBoundaryPoint(vector.dx, vector.dy, 1.14);
  const fielder =
    STANDARD_T10_FIELDERS[vector.ringFielderIndex] ?? STANDARD_T10_FIELDERS[4];

  return {
    ...vector,
    boundaryX: boundary.x,
    boundaryY: boundary.y,
    beyondRopeX: beyond.x,
    beyondRopeY: beyond.y,
    fielderX: fielder.x,
    fielderY: fielder.y,
  };
}

export function deliveryFromBall(
  ball: BallEvent,
  matchContext: DeliveryMatchContext = {},
): DeliveryDescriptor {
  const extra: ExtraType | null =
    ball.extraType ??
    (ball.deliveryType && ball.deliveryType !== 'normal'
      ? ball.deliveryType
      : null);

  const wicket: WicketType | null = ball.isWicket
    ? ball.wicketType ?? 'caught'
    : null;

  let kind: DeliveryKind = 'dot';
  if (ball.isWicket) {
    kind = 'wicket';
  } else if (extra === 'wide') {
    kind = 'wide';
  } else if (extra === 'noball') {
    kind = 'noball';
  } else if (extra === 'bye') {
    kind = 'bye';
  } else if (extra === 'legbye') {
    kind = 'legbye';
  } else if (ball.runsOffBat === 6 && !ball.overthrowRuns) {
    kind = 'six';
  } else if (ball.runsOffBat === 4 && !ball.overthrowRuns) {
    kind = 'four';
  } else if (ball.totalRuns > 0) {
    kind = 'runs';
  }

  const innings = matchContext.innings;
  const dismissedEnd: 'batter' | 'bowler' =
    wicket === 'runout' &&
    innings &&
    ball.dismissedBatterId &&
    ball.dismissedBatterId === innings.nonStrikerId
      ? 'bowler'
      : 'batter';

  let label = ball.chipLabel;
  if (kind === 'four') label = 'FOUR';
  else if (kind === 'six') label = 'SIX';
  else if (kind === 'wicket') label = wicket === 'runout' ? 'RUN OUT' : 'WICKET';
  else if (kind === 'wide') label = ball.totalRuns > 1 ? `WD+${ball.totalRuns - 1}` : 'WD';
  else if (kind === 'noball') label = ball.runsOffBat > 0 ? `NB+${ball.runsOffBat}` : 'NB';
  else if (kind === 'bye') label = `B${ball.totalRuns}`;
  else if (kind === 'legbye') label = `LB${ball.totalRuns}`;
  else if (kind === 'runs') label = `+${ball.totalRuns}`;
  else label = 'DOT';

  return {
    kind,
    runs: ball.totalRuns,
    extra,
    wicket,
    dismissedEnd,
    direction: resolveDirection(ball),
    fielderName: ball.fielderName,
    strikerName: ball.batterName,
    bowlerName: ball.bowlerName,
    isFreeHit: extra === 'noball',
    ballId: ball.id,
    label,
  };
}

export function createUndoDelivery(lastBall?: BallEvent): DeliveryDescriptor {
  const fallbackBall: BallEvent = lastBall ?? {
    id: `undo-${Date.now()}`,
    over: 1,
    ballInOver: 1,
    overLabel: '0.1',
    runsOffBat: 0,
    extraRuns: 0,
    totalRuns: 0,
    isWicket: false,
    batterId: 'striker',
    batterName: 'Batter',
    bowlerId: 'bowler',
    bowlerName: 'Bowler',
    chipLabel: 'UNDO',
    commentary: 'Last delivery undone',
    timestamp: Date.now(),
  };

  return {
    ...deliveryFromBall(fallbackBall),
    kind: 'undo',
    label: 'UNDO',
    ballId: `undo-${fallbackBall.id}-${Date.now()}`,
    isFreeHit: false,
  };
}
