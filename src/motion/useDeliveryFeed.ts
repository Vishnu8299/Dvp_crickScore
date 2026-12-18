import { useCallback, useEffect, useRef, useState } from 'react';
import { useConnectionStatus } from '../data/api';
import {
  createUndoDelivery,
  deliveryFromBall,
  type DeliveryDescriptor,
} from '../engine/delivery';
import {
  DELIVERY_DURATIONS_MS,
  QUEUE_RULES,
} from './deliveryConfig';
import type { BallEvent, Innings, Match } from '../types';

export interface ActiveDeliveryPlayback {
  descriptor: DeliveryDescriptor;
  speedMultiplier: number;
  durationMs: number;
}

export interface DeliveryFeedState {
  current: ActiveDeliveryPlayback | null;
  queueLength: number;
  freeHitActive: boolean;
  enqueueManual: (descriptor: DeliveryDescriptor) => void;
  clearQueue: () => void;
}

function getBaseDurationMs(d: DeliveryDescriptor): number {
  switch (d.kind) {
    case 'dot':
      return DELIVERY_DURATIONS_MS.dot;
    case 'runs':
      return Math.min(
        2150,
        Math.max(
          DELIVERY_DURATIONS_MS.runsBase,
          650 + Math.min(4, Math.max(1, d.runs)) * DELIVERY_DURATIONS_MS.runSwapStep,
        ),
      );
    case 'four':
      return DELIVERY_DURATIONS_MS.four;
    case 'six':
      return DELIVERY_DURATIONS_MS.six;
    case 'wide':
      return DELIVERY_DURATIONS_MS.wide;
    case 'noball':
      return DELIVERY_DURATIONS_MS.noball;
    case 'bye':
      return DELIVERY_DURATIONS_MS.bye;
    case 'legbye':
      return DELIVERY_DURATIONS_MS.legbye;
    case 'wicket':
      return DELIVERY_DURATIONS_MS.wicket;
    case 'undo':
      return DELIVERY_DURATIONS_MS.undo;
  }
}

function isLowPriorityDelivery(d: DeliveryDescriptor): boolean {
  return d.kind === 'dot' || (d.kind === 'runs' && d.runs <= 2);
}

function computeIsFreeHitFromBall(ball: BallEvent | undefined): boolean {
  if (!ball) return false;
  return ball.deliveryType === 'noball' || ball.extraType === 'noball';
}

/**
 * Watches live match innings deliveries and feeds a deduplicated, capped
 * animation queue. Never triggers on initial mount, match switch, or SSE reconnect.
 */
export function useDeliveryFeed(
  match: Match | null,
  enabled = true,
): DeliveryFeedState {
  const { reconnecting } = useConnectionStatus();
  const [current, setCurrent] = useState<ActiveDeliveryPlayback | null>(null);
  const [queue, setQueue] = useState<DeliveryDescriptor[]>([]);
  const [manualFreeHit, setManualFreeHit] = useState(false);

  const activeInnings: Innings | null = match
    ? match.innings[match.currentInningsIndex] ?? match.innings[0] ?? null
    : null;
  const latestBall =
    activeInnings && activeInnings.recentBalls.length > 0
      ? activeInnings.recentBalls[activeInnings.recentBalls.length - 1]
      : undefined;

  const seenBallIdsRef = useRef<Set<string>>(new Set());
  const baselineSnapshotRef = useRef<{
    matchId: string;
    inningsIndex: number;
    balls: BallEvent[];
  } | null>(null);
  const wasReconnectingRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const enqueueItems = useCallback((items: DeliveryDescriptor[]) => {
    if (items.length === 0) return;
    setQueue((prev) => {
      let next = [...prev, ...items];
      // If > 3 deliveries are waiting, drop low-priority dots/singles first
      if (next.length > QUEUE_RULES.maxWaitingBeforeSkip) {
        const highPriority = next.filter((item) => !isLowPriorityDelivery(item));
        const trimmed =
          highPriority.length > QUEUE_RULES.maxWaitingBeforeSkip
            ? highPriority.slice(-QUEUE_RULES.maxWaitingBeforeSkip)
            : highPriority.length > 0
              ? highPriority
              : next.slice(-1);
        next = trimmed;
      }
      return next;
    });
  }, []);

  const enqueueManual = useCallback(
    (descriptor: DeliveryDescriptor) => {
      if (descriptor.kind === 'noball') {
        setManualFreeHit(true);
      } else if (
        descriptor.kind !== 'wide' &&
        descriptor.kind !== 'undo'
      ) {
        setManualFreeHit(false);
      } else if (descriptor.kind === 'undo') {
        setManualFreeHit(false);
      }
      if (!enabled) return;
      enqueueItems([descriptor]);
    },
    [enabled, enqueueItems],
  );

  const clearQueue = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setCurrent(null);
    setQueue([]);
  }, []);

  // Re-baseline cleanly on SSE reconnect so catch-up syncs never replay historical balls
  useEffect(() => {
    if (reconnecting) {
      wasReconnectingRef.current = true;
      return;
    }
    if (wasReconnectingRef.current) {
      wasReconnectingRef.current = false;
      if (match && activeInnings) {
        const balls = activeInnings.recentBalls;
        for (const b of balls) {
          seenBallIdsRef.current.add(b.id);
        }
        baselineSnapshotRef.current = {
          matchId: match.id,
          inningsIndex: match.currentInningsIndex,
          balls: [...balls],
        };
      }
    }
  }, [reconnecting, match, activeInnings]);

  // Clear queue if animations are disabled
  useEffect(() => {
    if (!enabled) {
      clearQueue();
    }
  }, [enabled, clearQueue]);

  // Diff recentBalls cleanly for live deliveries & undos
  useEffect(() => {
    if (!match || !activeInnings) {
      baselineSnapshotRef.current = null;
      return;
    }

    const balls = activeInnings.recentBalls;
    const prev = baselineSnapshotRef.current;

    // First load, match changed, or innings changed -> silent baseline (no animation!)
    if (
      !prev ||
      prev.matchId !== match.id ||
      prev.inningsIndex !== match.currentInningsIndex
    ) {
      for (const b of balls) {
        seenBallIdsRef.current.add(b.id);
      }
      baselineSnapshotRef.current = {
        matchId: match.id,
        inningsIndex: match.currentInningsIndex,
        balls: [...balls],
      };
      setQueue([]);
      setCurrent(null);
      return;
    }

    // Undo occurred when ball list shrank in the same innings
    if (balls.length < prev.balls.length) {
      const removedLast = prev.balls[prev.balls.length - 1];
      baselineSnapshotRef.current = {
        matchId: match.id,
        inningsIndex: match.currentInningsIndex,
        balls: [...balls],
      };
      if (enabled) {
        enqueueItems([createUndoDelivery(removedLast)]);
      }
      return;
    }

    // Same length -> optimistic replacement or metadata update (avoid replaying same delivery)
    if (balls.length === prev.balls.length) {
      for (const b of balls) {
        seenBallIdsRef.current.add(b.id);
      }
      baselineSnapshotRef.current = {
        matchId: match.id,
        inningsIndex: match.currentInningsIndex,
        balls: [...balls],
      };
      return;
    }

    // New delivery/deliveries arrived live
    const prevTail = prev.balls[prev.balls.length - 1];
    const newBalls = balls.slice(prev.balls.length);
    const toEnqueue: DeliveryDescriptor[] = [];

    for (const ball of newBalls) {
      if (seenBallIdsRef.current.has(ball.id)) continue;
      seenBallIdsRef.current.add(ball.id);

      // Avoid double-animating when optimistic ball is confirmed under a server ID
      const sameRecentSignature =
        prevTail &&
        prevTail.overLabel === ball.overLabel &&
        prevTail.chipLabel === ball.chipLabel &&
        prevTail.totalRuns === ball.totalRuns &&
        Math.abs((ball.timestamp ?? 0) - (prevTail.timestamp ?? 0)) < 5000;
      if (sameRecentSignature) continue;

      if (enabled) {
        toEnqueue.push(
          deliveryFromBall(ball, { innings: activeInnings, match }),
        );
      }
    }

    // Cap seen set memory
    if (seenBallIdsRef.current.size > QUEUE_RULES.dedupeWindowSize) {
      const recentIds = Array.from(seenBallIdsRef.current).slice(-80);
      seenBallIdsRef.current = new Set(recentIds);
    }

    baselineSnapshotRef.current = {
      matchId: match.id,
      inningsIndex: match.currentInningsIndex,
      balls: [...balls],
    };

    if (toEnqueue.length > 0) {
      enqueueItems(toEnqueue);
    }
  }, [match, activeInnings, enabled, enqueueItems]);

  // Pop next item when idle, running at 1.6x speed when additional items are waiting
  useEffect(() => {
    if (current || queue.length === 0 || !enabled) return;

    const [nextItem, ...rest] = queue;
    const speedMultiplier =
      rest.length > 0 ? QUEUE_RULES.fastForwardMultiplier : 1;
    const durationMs = Math.round(getBaseDurationMs(nextItem) / speedMultiplier);

    setQueue(rest);
    setCurrent({ descriptor: nextItem, speedMultiplier, durationMs });
  }, [current, queue, enabled]);

  // Advance queue after current playback completes
  useEffect(() => {
    if (!current) return;
    timerRef.current = setTimeout(() => {
      setCurrent(null);
    }, current.durationMs);
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [current]);

  const freeHitActive = match
    ? Boolean(
        activeInnings &&
          !activeInnings.isComplete &&
          computeIsFreeHitFromBall(latestBall),
      )
    : manualFreeHit;

  return {
    current,
    queueLength: queue.length,
    freeHitActive,
    enqueueManual,
    clearQueue,
  };
}
