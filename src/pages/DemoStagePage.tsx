import { useCallback, useEffect, useRef, useState } from 'react';
import { DeliveryStage } from '../components/DeliveryStage';
import { createUndoDelivery, deliveryFromBall } from '../engine/delivery';
import { useDeliveryFeed } from '../motion/useDeliveryFeed';
import type { BallEvent, DeliveryType, ExtraType, WicketType } from '../types';

type DemoActionId =
  | 'dot'
  | '1'
  | '2'
  | '3'
  | 'four'
  | 'six'
  | 'wide'
  | 'noball'
  | 'bye'
  | 'bowled'
  | 'caught'
  | 'runout'
  | 'stumped'
  | 'hitwicket'
  | 'undo';

interface DemoButtonSpec {
  id: DemoActionId;
  label: string;
  tone: 'neutral' | 'four' | 'six' | 'extra' | 'wicket' | 'undo';
}

const DEMO_BUTTONS: DemoButtonSpec[] = [
  { id: 'dot', label: 'Dot', tone: 'neutral' },
  { id: '1', label: '1', tone: 'neutral' },
  { id: '2', label: '2', tone: 'neutral' },
  { id: '3', label: '3', tone: 'neutral' },
  { id: 'four', label: 'FOUR', tone: 'four' },
  { id: 'six', label: 'SIX', tone: 'six' },
  { id: 'wide', label: 'Wide', tone: 'extra' },
  { id: 'noball', label: 'No ball', tone: 'extra' },
  { id: 'bye', label: 'Bye', tone: 'extra' },
  { id: 'bowled', label: 'Bowled', tone: 'wicket' },
  { id: 'caught', label: 'Caught', tone: 'wicket' },
  { id: 'runout', label: 'Run out', tone: 'wicket' },
  { id: 'stumped', label: 'Stumped', tone: 'wicket' },
  { id: 'hitwicket', label: 'Hit wicket', tone: 'wicket' },
  { id: 'undo', label: 'Undo', tone: 'undo' },
];

const SAMPLE_OVER_SEQUENCE: DemoActionId[] = [
  'dot',
  '1',
  'four',
  'noball',
  'six',
  '2',
  'bowled',
];

function makeFakeBall(action: Exclude<DemoActionId, 'undo'>, seq: number): BallEvent {
  const id = `demo-${action}-${seq}-${Math.random().toString(36).slice(2, 6)}`;
  const base: BallEvent = {
    id,
    over: 4,
    ballInOver: ((seq - 1) % 6) + 1,
    overLabel: `3.${((seq - 1) % 6) + 1}`,
    deliveryType: 'normal',
    legalBall: true,
    runsOffBat: 0,
    extraRuns: 0,
    totalRuns: 0,
    isWicket: false,
    batterId: 'demo-bat-1',
    batterName: 'Chaitanya R',
    bowlerId: 'demo-bowl-1',
    bowlerName: 'Ashok Reddy',
    chipLabel: '•',
    commentary: 'Dot ball.',
    timestamp: Date.now(),
  };

  switch (action) {
    case 'dot':
      return base;
    case '1':
    case '2':
    case '3': {
      const r = Number(action);
      return {
        ...base,
        runsOffBat: r,
        batterRuns: r,
        completedRuns: r,
        totalRuns: r,
        chipLabel: String(r),
        commentary: `${r} run${r > 1 ? 's' : ''} worked into the gap.`,
      };
    }
    case 'four':
      return {
        ...base,
        runsOffBat: 4,
        batterRuns: 4,
        completedRuns: 4,
        totalRuns: 4,
        chipLabel: '4',
        commentary: 'FOUR! Timed crisply past the 30-yard ring to the rope.',
      };
    case 'six':
      return {
        ...base,
        runsOffBat: 6,
        batterRuns: 6,
        completedRuns: 6,
        totalRuns: 6,
        chipLabel: '6',
        commentary: 'SIX! High arc clean over the boundary rope!',
      };
    case 'wide':
      return {
        ...base,
        deliveryType: 'wide' as DeliveryType,
        legalBall: false,
        extraType: 'wide' as ExtraType,
        extraRuns: 1,
        wideRuns: 1,
        totalRuns: 1,
        chipLabel: 'Wd',
        commentary: 'Wide ball down the leg side.',
      };
    case 'noball':
      return {
        ...base,
        deliveryType: 'noball' as DeliveryType,
        legalBall: false,
        extraType: 'noball' as ExtraType,
        extraRuns: 1,
        noBallRuns: 1,
        totalRuns: 1,
        chipLabel: 'Nb',
        commentary: 'No ball! Overstepped front crease — Free Hit next.',
      };
    case 'bye':
      return {
        ...base,
        deliveryType: 'bye' as DeliveryType,
        extraType: 'bye' as ExtraType,
        extraRuns: 1,
        byeRuns: 1,
        completedRuns: 1,
        totalRuns: 1,
        chipLabel: 'B1',
        commentary: '1 bye sneaked past the keeper.',
      };
    case 'bowled':
      return {
        ...base,
        isWicket: true,
        wicketType: 'bowled' as WicketType,
        dismissedBatterId: 'demo-bat-1',
        chipLabel: 'W',
        commentary: 'WICKET! Clean bowled, off stump knocked back!',
      };
    case 'caught':
      return {
        ...base,
        isWicket: true,
        wicketType: 'caught' as WicketType,
        dismissedBatterId: 'demo-bat-1',
        fielderName: 'Venu Gopal',
        chipLabel: 'W',
        commentary: 'WICKET! Caught cleanly inside the ring by Venu Gopal.',
      };
    case 'runout':
      return {
        ...base,
        runsOffBat: 1,
        completedRuns: 1,
        totalRuns: 1,
        isWicket: true,
        wicketType: 'runout' as WicketType,
        dismissedBatterId: 'demo-bat-1',
        fielderName: 'Sagar T',
        crossedAtWicket: false,
        chipLabel: '1+W',
        commentary: 'RUN OUT! Direct hit from Sagar T short of the crease.',
      };
    case 'stumped':
      return {
        ...base,
        isWicket: true,
        wicketType: 'stumped' as WicketType,
        dismissedBatterId: 'demo-bat-1',
        fielderName: 'Keeper',
        chipLabel: 'W',
        commentary: 'STUMPED! Whipped off the bails in a flash.',
      };
    case 'hitwicket':
      return {
        ...base,
        isWicket: true,
        wicketType: 'hitwicket' as WicketType,
        dismissedBatterId: 'demo-bat-1',
        chipLabel: 'W',
        commentary: 'HIT WICKET! Batter treads back onto the stumps.',
      };
  }
}

function getButtonClass(tone: DemoButtonSpec['tone']): string {
  switch (tone) {
    case 'four':
      return 'border-straw/60 bg-straw text-deep-green hover:bg-straw/90';
    case 'six':
      return 'border-ball-red/70 bg-ball-red text-chalk hover:bg-ball-red/90';
    case 'extra':
      return 'border-straw/40 bg-straw/15 text-straw hover:bg-straw/25';
    case 'wicket':
      return 'border-ball-red/60 bg-ball-red/20 text-red-200 hover:bg-ball-red/30';
    case 'undo':
      return 'border-chalk/30 bg-white/10 text-chalk hover:bg-white/20';
    case 'neutral':
    default:
      return 'border-chalk/20 bg-black/30 text-chalk hover:bg-white/10';
  }
}

/**
 * Hidden sandbox route (/demo) for visually testing every delivery choreography
 * with synthetic local events and zero server requests.
 */
export function DemoStagePage() {
  const feed = useDeliveryFeed(null, true);
  const seqRef = useRef(0);
  const lastBallRef = useRef<BallEvent | undefined>(undefined);
  const overTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [overPlaying, setOverPlaying] = useState(false);
  const [eventLog, setEventLog] = useState<string[]>([]);

  const clearOverTimers = useCallback(() => {
    for (const timer of overTimersRef.current) {
      clearTimeout(timer);
    }
    overTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearOverTimers();
    };
  }, [clearOverTimers]);

  const triggerAction = useCallback(
    (action: DemoActionId) => {
      if (action === 'undo') {
        const undoDescriptor = createUndoDelivery(lastBallRef.current);
        feed.enqueueManual(undoDescriptor);
        setEventLog((prev) => ['Undo last delivery', ...prev].slice(0, 6));
        return;
      }
      seqRef.current += 1;
      const fakeBall = makeFakeBall(action, seqRef.current);
      lastBallRef.current = fakeBall;
      const descriptor = deliveryFromBall(fakeBall);
      feed.enqueueManual(descriptor);
      setEventLog((prev) =>
        [`${descriptor.label} — ${fakeBall.commentary}`, ...prev].slice(0, 6),
      );
    },
    [feed],
  );

  const handlePlaySampleOver = useCallback(() => {
    clearOverTimers();
    feed.clearQueue();
    setOverPlaying(true);

    SAMPLE_OVER_SEQUENCE.forEach((action, idx) => {
      const timer = setTimeout(() => {
        triggerAction(action);
        if (idx === SAMPLE_OVER_SEQUENCE.length - 1) {
          setOverPlaying(false);
        }
      }, idx * 1750);
      overTimersRef.current.push(timer);
    });
  }, [clearOverTimers, feed, triggerAction]);

  return (
    <div className="mx-auto max-w-4xl space-y-5 py-2">
      <div className="rounded-3xl border border-straw/30 bg-[#08221A]/90 p-5 text-chalk shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-display text-xs font-bold uppercase tracking-[0.22em] text-straw">
              Broadcast Animation Sandbox
            </p>
            <h1 className="font-display text-2xl font-extrabold uppercase tracking-wide text-chalk sm:text-3xl">
              Delivery Stage Demo
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {feed.queueLength > 0 && (
              <span className="rounded-full bg-straw/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-straw">
                Queue: {feed.queueLength}
              </span>
            )}
            <button
              type="button"
              onClick={handlePlaySampleOver}
              className="rounded-xl bg-straw px-4 py-2 font-display text-sm font-extrabold uppercase tracking-wider text-deep-green shadow transition hover:bg-straw/90"
            >
              {overPlaying ? 'Restart sample over' : 'Play a sample over'}
            </button>
            <button
              type="button"
              onClick={() => {
                clearOverTimers();
                setOverPlaying(false);
                feed.clearQueue();
              }}
              className="rounded-xl border border-chalk/25 bg-black/30 px-3 py-2 font-display text-xs font-bold uppercase tracking-wider text-chalk/80 transition hover:text-chalk"
            >
              Reset
            </button>
          </div>
        </div>

        <div className="mt-4">
          <DeliveryStage
            playback={feed.current}
            freeHitActive={feed.freeHitActive}
          />
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-5">
          {DEMO_BUTTONS.map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => triggerAction(btn.id)}
              className={`min-h-[44px] rounded-xl border px-3 py-2 font-display text-sm font-extrabold uppercase tracking-wider transition active:scale-95 ${getButtonClass(
                btn.tone,
              )}`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        {eventLog.length > 0 && (
          <div className="mt-4 rounded-2xl border border-chalk/10 bg-black/30 p-3">
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-widest text-chalk/55">
              Recent Local Triggers (No Server Calls)
            </p>
            <ul className="space-y-1 text-xs text-chalk/85">
              {eventLog.map((entry, idx) => (
                <li key={`${idx}-${entry}`}>{entry}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
