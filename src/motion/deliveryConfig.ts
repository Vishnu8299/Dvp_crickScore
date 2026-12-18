/**
 * Central tuning configuration for DVPPL ball-by-ball DeliveryStage animations.
 * Adjust durations, field geometry, particle counts, colours, and queue limits here.
 */

export const ANIMATION_PREF_KEY = 'dvppl-anim';

export const STAGE_VIEWBOX = {
  width: 400,
  height: 240,
  centerX: 200,
  centerY: 120,
  outerRx: 178,
  outerRy: 102,
  innerRingRx: 98,
  innerRingRy: 58,
  pitchX: 186,
  pitchY: 74,
  pitchW: 28,
  pitchH: 92,
  bowlerEndY: 84,
  batterEndY: 156,
  bowlerCreaseY: 88,
  batterCreaseY: 152,
  pavilionEntryX: 38,
  pavilionEntryY: 182,
} as const;

export const STAGE_COLORS = {
  stripeDark: '#0B3D2E',
  stripeLight: '#0E4A38',
  pitch: '#C9A66B',
  pitchBorder: '#A9844A',
  chalk: '#F5F8F2',
  ballRed: '#C8242B',
  ballSeam: '#F5F8F2',
  straw: '#E9C46A',
  shadow: '#04140E',
  dust: '#D9C08C',
  fielderFill: '#1B5E48',
  strikerFill: '#E9C46A',
  nonStrikerFill: '#F5F8F2',
} as const;

export const BALL_SIZE = {
  radius: 4.5,
  sixMaxScale: 2.4,
  shadowBaseRx: 5.5,
  shadowBaseRy: 2.4,
} as const;

export const PARTICLE_LIMITS = {
  sixBurstCount: 12, // Keep <= 12 particles per burst for GPU budget
  fourDustCount: 3,
  wicketDebrisCount: 4,
  stageShakePx: 4,
} as const;

export const QUEUE_RULES = {
  fastForwardMultiplier: 1.6, // Plays 1.6x faster whenever another ball is waiting
  maxWaitingBeforeSkip: 3, // Skip low-priority dots/singles when > 3 balls wait
  dedupeWindowSize: 120,
} as const;

/** Base durations in milliseconds before speedMultiplier (all within ~1.0s to 2.2s). */
export const DELIVERY_DURATIONS_MS = {
  dot: 1050,
  runsBase: 1150,
  runSwapStep: 350, // 0.35s per batter end-swap
  four: 1550,
  six: 1950,
  wide: 1100,
  noball: 1250,
  bye: 1350,
  legbye: 1350,
  wicket: 2050,
  undo: 1000,
} as const;

export const STAGE_EASING = {
  ballTravel: [0.22, 1, 0.36, 1] as const,
  arcLift: [0.16, 0.84, 0.32, 1] as const,
  popSpring: { type: 'spring' as const, stiffness: 420, damping: 24 },
  easeOut: 'easeOut' as const,
};

export interface StageFielderPos {
  id: string;
  label: string;
  x: number;
  y: number;
}

/** Standard T10 11-fielder positions (bowler + keeper + 9 ring/boundary fielders). */
export const STANDARD_T10_FIELDERS: readonly StageFielderPos[] = [
  { id: 'bowler', label: 'Bowler', x: 200, y: 70 },
  { id: 'keeper', label: 'WK', x: 200, y: 176 },
  { id: 'slip', label: 'Slip', x: 222, y: 173 },
  { id: 'point', label: 'Point', x: 280, y: 154 },
  { id: 'cover', label: 'Cover', x: 266, y: 116 },
  { id: 'midoff', label: 'Mid-off', x: 238, y: 88 },
  { id: 'longoff', label: 'Long-off', x: 294, y: 54 },
  { id: 'midon', label: 'Mid-on', x: 162, y: 88 },
  { id: 'longon', label: 'Long-on', x: 112, y: 52 },
  { id: 'midwicket', label: 'Deep MW', x: 80, y: 104 },
  { id: 'squareleg', label: 'Square Leg', x: 118, y: 156 },
] as const;

export interface ShotVector {
  zone: string;
  angleDeg: number; // 0 = top (straight down ground), clockwise degrees
  dx: number;
  dy: number;
  ringFielderIndex: number; // index inside STANDARD_T10_FIELDERS
}

/** 8 radial shot directions from batter crease (200, 156). */
export const SHOT_VECTORS: readonly ShotVector[] = [
  { zone: 'straight', angleDeg: -10, dx: -0.17, dy: -0.98, ringFielderIndex: 5 },
  { zone: 'longoff', angleDeg: 28, dx: 0.47, dy: -0.88, ringFielderIndex: 6 },
  { zone: 'cover', angleDeg: 62, dx: 0.88, dy: -0.47, ringFielderIndex: 4 },
  { zone: 'point', angleDeg: 95, dx: 0.99, dy: 0.09, ringFielderIndex: 3 },
  { zone: 'thirdman', angleDeg: 138, dx: 0.67, dy: 0.74, ringFielderIndex: 2 },
  { zone: 'fineleg', angleDeg: -138, dx: -0.67, dy: 0.74, ringFielderIndex: 10 },
  { zone: 'squareleg', angleDeg: -95, dx: -0.99, dy: 0.09, ringFielderIndex: 10 },
  { zone: 'midwicket', angleDeg: -48, dx: -0.74, dy: -0.67, ringFielderIndex: 9 },
] as const;

export function readAnimPreference(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const stored = window.localStorage.getItem(ANIMATION_PREF_KEY);
    if (stored === 'off' || stored === 'false' || stored === '0') return false;
    if (stored === 'on' || stored === 'true' || stored === '1') return true;
  } catch {
    // Ignore storage errors
  }
  return !prefersReducedMotion();
}

export function writeAnimPreference(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ANIMATION_PREF_KEY, enabled ? 'on' : 'off');
  } catch {
    // Ignore storage errors
  }
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
