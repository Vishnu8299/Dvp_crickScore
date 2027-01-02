import type { StadiumEventFlash } from '../components/StadiumEventOverlay';
import type { BallEvent, Innings, Match } from '../types';

export type DeliveryAnimKind = 'dot' | 'runs' | 'extra' | 'boundary' | 'wicket';

export type RealisticSceneKind = 'six' | 'four' | 'wicket-bowled';

export interface DeliveryAnimationEvent {
  id: string;
  chipLabel: string;
  kind: DeliveryAnimKind;
  totalRuns: number;
  runsOffBat: number;
  extraRuns: number;
  extraType?: BallEvent['extraType'];
  wicketType?: BallEvent['wicketType'];
  overthrowRuns?: number;
  batterName?: string;
  bowlerName?: string;
  extraTag: string | null;
  runsPopup: string | null;
  isWicket: boolean;
}

export interface FlashTrackerState {
  matchId: string | null;
  inningsNumber: number | null;
  initialized: boolean;
  wasReconnecting: boolean;
  lastBallId: string | null;
  lastSignature: string | null;
  lastRecentLength: number;
  lastRuns: number;
  lastWickets: number;
  lastBalls: number;
  highestTimestamp: number;
  seenBallIds: Set<string>;
}

export function createInitialFlashTracker(): FlashTrackerState {
  return {
    matchId: null,
    inningsNumber: null,
    initialized: false,
    wasReconnecting: false,
    lastBallId: null,
    lastSignature: null,
    lastRecentLength: 0,
    lastRuns: 0,
    lastWickets: 0,
    lastBalls: 0,
    highestTimestamp: 0,
    seenBallIds: new Set<string>(),
  };
}

function getBallSignature(ball: BallEvent): string {
  return `${ball.overLabel}|${ball.chipLabel}|${ball.totalRuns}|${ball.isWicket}`;
}

function toFlashEvent(ball: BallEvent): StadiumEventFlash | null {
  if (ball.isWicket) {
    return {
      id: ball.id,
      label: ball.wicketType === 'runout' ? 'RUN OUT!' : 'WICKET!',
      tone: 'wicket',
    };
  }
  if (ball.runsOffBat === 6 && !ball.overthrowRuns) {
    return { id: ball.id, label: 'SIX!', tone: 'six' };
  }
  if (ball.runsOffBat === 4 && !ball.overthrowRuns) {
    return { id: ball.id, label: 'FOUR!', tone: 'four' };
  }
  return null;
}

function toDeliveryAnimationEvent(
  ball: BallEvent,
): DeliveryAnimationEvent {
  if (ball.isWicket) {
    return {
      id: ball.id,
      chipLabel: ball.chipLabel,
      kind: 'wicket',
      totalRuns: ball.totalRuns,
      runsOffBat: ball.runsOffBat,
      extraRuns: ball.extraRuns,
      extraType: ball.extraType,
      wicketType: ball.wicketType,
      overthrowRuns: ball.overthrowRuns,
      batterName: ball.batterName,
      bowlerName: ball.bowlerName,
      extraTag: null,
      runsPopup: null,
      isWicket: true,
    };
  }
  if (ball.extraType === 'wide' || ball.extraType === 'noball') {
    const code = ball.extraType === 'wide' ? 'WD' : 'NB';
    return {
      id: ball.id,
      chipLabel: ball.chipLabel,
      kind: 'extra',
      totalRuns: ball.totalRuns,
      runsOffBat: ball.runsOffBat,
      extraRuns: ball.extraRuns,
      extraType: ball.extraType,
      overthrowRuns: ball.overthrowRuns,
      batterName: ball.batterName,
      bowlerName: ball.bowlerName,
      extraTag: `+${ball.totalRuns} ${code}`,
      runsPopup: null,
      isWicket: false,
    };
  }
  if ((ball.runsOffBat === 4 || ball.runsOffBat === 6) && !ball.overthrowRuns) {
    return {
      id: ball.id,
      chipLabel: ball.chipLabel,
      kind: 'boundary',
      totalRuns: ball.totalRuns,
      runsOffBat: ball.runsOffBat,
      extraRuns: ball.extraRuns,
      extraType: ball.extraType,
      overthrowRuns: ball.overthrowRuns,
      batterName: ball.batterName,
      bowlerName: ball.bowlerName,
      extraTag: null,
      runsPopup: null,
      isWicket: false,
    };
  }
  if (ball.totalRuns === 0) {
    return {
      id: ball.id,
      chipLabel: ball.chipLabel,
      kind: 'dot',
      totalRuns: 0,
      runsOffBat: ball.runsOffBat,
      extraRuns: ball.extraRuns,
      extraType: ball.extraType,
      overthrowRuns: ball.overthrowRuns,
      batterName: ball.batterName,
      bowlerName: ball.bowlerName,
      extraTag: null,
      runsPopup: null,
      isWicket: false,
    };
  }
  return {
    id: ball.id,
    chipLabel: ball.chipLabel,
    kind: 'runs',
    totalRuns: ball.totalRuns,
    runsOffBat: ball.runsOffBat,
    extraRuns: ball.extraRuns,
    extraType: ball.extraType,
    overthrowRuns: ball.overthrowRuns,
    batterName: ball.batterName,
    bowlerName: ball.bowlerName,
    extraTag: null,
    runsPopup:
      ball.totalRuns >= 1 && ball.totalRuns <= 3
        ? `+${ball.totalRuns}`
        : `+${ball.totalRuns}`,
    isWicket: false,
  };
}

/**
 * Classifies whether a live delivery event should play the realistic scene strip.
 * Covers SIX, FOUR, and bowled WICKET; caught/runout never map to bowled,
 * and normal deliveries remain on simple ball-chip animations.
 */
export function resolveRealisticSceneKind(
  event: DeliveryAnimationEvent | null | undefined,
): RealisticSceneKind | null {
  if (!event) return null;
  if (event.isWicket && event.wicketType === 'bowled') {
    return 'wicket-bowled';
  }
  if (
    event.kind === 'boundary' &&
    event.runsOffBat === 6 &&
    !event.overthrowRuns
  ) {
    return 'six';
  }
  if (
    event.kind === 'boundary' &&
    event.runsOffBat === 4 &&
    !event.overthrowRuns
  ) {
    return 'four';
  }
  return null;
}

export function getRealisticSceneDurationMs(kind: RealisticSceneKind): number {
  return kind === 'six' || kind === 'four' || kind === 'wicket-bowled'
    ? 2340
    : 600;
}

/**
 * Evaluates whether a newly observed live innings snapshot should trigger
 * a FOUR / SIX / WICKET / RUN OUT overlay animation and per-delivery animation.
 *
 * Strictly returns `null` (and syncs state safely) on:
 * - Initial mount / page reload
 * - Match or innings transitions
 * - SSE disconnect (`reconnecting = true`) and initial SSE reconnect snapshot
 * - Undo / score correction (revisiting an earlier ball ID, lower timestamp, or rolled-back counts)
 * - Duplicate delivery / optimistic-to-server confirmation with identical ball signature
 */
export function evaluateLiveFlashEvent(
  prev: FlashTrackerState,
  input: {
    match: Match | null;
    innings: Innings | null;
    reconnecting: boolean;
  },
): {
  nextState: FlashTrackerState;
  flash: StadiumEventFlash | null;
  delivery: DeliveryAnimationEvent | null;
} {
  const { match, innings, reconnecting } = input;

  if (!match || !innings) {
    return {
      nextState: reconnecting
        ? { ...prev, wasReconnecting: true }
        : createInitialFlashTracker(),
      flash: null,
      delivery: null,
    };
  }

  const recentBalls = innings.recentBalls ?? [];
  const latestBall =
    recentBalls.length > 0 ? recentBalls[recentBalls.length - 1] : null;
  const maxRecentTs = recentBalls.reduce(
    (max, b) => Math.max(max, b.timestamp ?? 0),
    0,
  );

  // Changing match or innings resets tracking baseline without replaying past balls
  const sameContext =
    prev.initialized &&
    prev.matchId === match.id &&
    prev.inningsNumber === innings.inningsNumber;

  if (!sameContext) {
    const seededIds = new Set<string>(recentBalls.map((b) => b.id));
    return {
      nextState: {
        matchId: match.id,
        inningsNumber: innings.inningsNumber,
        initialized: true,
        wasReconnecting: reconnecting,
        lastBallId: latestBall?.id ?? null,
        lastSignature: latestBall ? getBallSignature(latestBall) : null,
        lastRecentLength: recentBalls.length,
        lastRuns: innings.runs,
        lastWickets: innings.wickets,
        lastBalls: innings.balls,
        highestTimestamp: maxRecentTs,
        seenBallIds: seededIds,
      },
      flash: null,
      delivery: null,
    };
  }

  // During SSE disconnect or on the immediate reconnect snapshot, never trigger VFX
  if (reconnecting || prev.wasReconnecting) {
    const mergedIds = new Set<string>(prev.seenBallIds);
    for (const b of recentBalls) mergedIds.add(b.id);
    return {
      nextState: {
        matchId: match.id,
        inningsNumber: innings.inningsNumber,
        initialized: true,
        wasReconnecting: reconnecting,
        lastBallId: latestBall?.id ?? null,
        lastSignature: latestBall ? getBallSignature(latestBall) : null,
        lastRecentLength: recentBalls.length,
        lastRuns: innings.runs,
        lastWickets: innings.wickets,
        lastBalls: innings.balls,
        highestTimestamp: Math.max(prev.highestTimestamp, maxRecentTs),
        seenBallIds: mergedIds,
      },
      flash: null,
      delivery: null,
    };
  }

  if (!latestBall) {
    return {
      nextState: {
        ...prev,
        lastBallId: null,
        lastSignature: null,
        lastRecentLength: 0,
        lastRuns: innings.runs,
        lastWickets: innings.wickets,
        lastBalls: innings.balls,
      },
      flash: null,
      delivery: null,
    };
  }

  const nextSignature = getBallSignature(latestBall);

  const isCountRollback =
    recentBalls.length < prev.lastRecentLength ||
    innings.runs < prev.lastRuns ||
    innings.wickets < prev.lastWickets ||
    innings.balls < prev.lastBalls;

  const isRollbackOrUndo =
    isCountRollback ||
    (latestBall.timestamp ?? 0) < prev.highestTimestamp ||
    prev.seenBallIds.has(latestBall.id);

  const isDuplicateEvent =
    latestBall.id === prev.lastBallId || nextSignature === prev.lastSignature;

  const updatedIds = new Set<string>(prev.seenBallIds);
  for (const b of recentBalls) updatedIds.add(b.id);

  const nextState: FlashTrackerState = {
    matchId: match.id,
    inningsNumber: innings.inningsNumber,
    initialized: true,
    wasReconnecting: false,
    lastBallId: latestBall.id,
    lastSignature: nextSignature,
    lastRecentLength: recentBalls.length,
    lastRuns: innings.runs,
    lastWickets: innings.wickets,
    lastBalls: innings.balls,
    highestTimestamp: isCountRollback
      ? maxRecentTs
      : Math.max(prev.highestTimestamp, maxRecentTs),
    seenBallIds: updatedIds,
  };

  if (isRollbackOrUndo || isDuplicateEvent) {
    return { nextState, flash: null, delivery: null };
  }

  return {
    nextState,
    flash: toFlashEvent(latestBall),
    delivery: toDeliveryAnimationEvent(latestBall),
  };
}
