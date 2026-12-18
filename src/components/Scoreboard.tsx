import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  formatOvers,
  formatPlayerDisplayName,
  formatRunRate,
  useTeams,
  type BallEvent,
  type Innings,
  type Match,
} from '../data/api';
import {
  prefersReducedMotion,
  readAnimPreference,
  writeAnimPreference,
} from '../motion/deliveryConfig';
import { useDeliveryFeed } from '../motion/useDeliveryFeed';
import { DeliveryStage } from './DeliveryStage';
import { groupBallsByOver } from './OversBreakdown';
import { ShareScoreButton } from './ShareScoreButton';
import { StatusBadge } from './StatusBadge';
import { TeamBadge } from './TeamBadge';
import { ViewCountBadge } from './ViewCountBadge';

export interface FlashEvent {
  id: string;
  label: 'FOUR!' | 'SIX!' | 'WICKET!' | 'RUN OUT!';
  tone: 'four' | 'six' | 'wicket';
}

interface ScoreboardProps {
  match: Match;
  innings: Innings;
  flash: FlashEvent | null;
}

function getChipClasses(ball: BallEvent): string {
  if (ball.isWicket) {
    return 'bg-white text-ball-red ring-2 ring-ball-red font-extrabold shadow-sm';
  }
  if (
    ball.extraType === 'wide' ||
    ball.extraType === 'noball' ||
    ball.extraType === 'bye' ||
    ball.extraType === 'legbye'
  ) {
    return 'border-2 border-dashed border-straw bg-straw/15 text-straw font-bold';
  }
  if (ball.runsOffBat === 6 && !ball.overthrowRuns) {
    return 'bg-ball-red text-chalk font-extrabold shadow-sm ring-1 ring-straw/40';
  }
  if (ball.runsOffBat === 4 && !ball.overthrowRuns) {
    return 'bg-straw text-deep-green font-extrabold shadow-sm';
  }
  if (ball.runsOffBat >= 1) {
    return 'bg-chalk text-deep-green font-bold';
  }
  return 'border border-chalk/25 bg-white/10 text-chalk/80 font-medium';
}

function getCurrentOverBalls(innings: Innings): {
  overNumber: number;
  balls: BallEvent[];
} {
  if (innings.recentBalls.length === 0) {
    return { overNumber: Math.floor(innings.balls / 6) + 1, balls: [] };
  }
  const latestOver = innings.recentBalls[innings.recentBalls.length - 1].over;
  return {
    overNumber: latestOver,
    balls: innings.recentBalls.filter((b) => b.over === latestOver),
  };
}

export function Scoreboard({ match, innings, flash }: ScoreboardProps) {
  const { teams } = useTeams();
  const [showAllOvers, setShowAllOvers] = useState(false);
  const [animEnabled, setAnimEnabled] = useState<boolean>(() =>
    prefersReducedMotion() ? false : readAnimPreference(),
  );

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => {
      if (mql.matches) {
        setAnimEnabled(false);
      }
    };
    mql.addEventListener?.('change', onChange);
    return () => mql.removeEventListener?.('change', onChange);
  }, []);

  const deliveryFeed = useDeliveryFeed(match, animEnabled);

  const handleToggleAnimations = () => {
    const next = !animEnabled;
    setAnimEnabled(next);
    writeAnimPreference(next);
  };
  const maxBalls = innings.maxOvers * 6;
  const ballsLeft = Math.max(0, maxBalls - innings.balls);
  const isPowerplay = innings.balls < 18;
  const currentRunRate = formatRunRate(innings.runs, innings.balls);
  const projectedScore =
    innings.balls > 0 ? Math.round((innings.runs / innings.balls) * maxBalls) : 0;

  const isSecondInnings =
    innings.inningsNumber === 2 && innings.target !== undefined;
  const runsNeeded = isSecondInnings
    ? Math.max(0, (innings.target ?? 0) - innings.runs)
    : 0;
  const requiredRunRate =
    isSecondInnings && ballsLeft > 0
      ? ((runsNeeded * 6) / ballsLeft).toFixed(2)
      : '0.00';
  const chasePct =
    isSecondInnings && innings.target
      ? Math.min(100, Math.round((innings.runs / innings.target) * 100))
      : 0;

  const { overNumber, balls: currentOverBalls } = getCurrentOverBalls(innings);
  const currentOverRuns = currentOverBalls.reduce(
    (sum, b) => sum + b.totalRuns,
    0,
  );
  const allOvers = groupBallsByOver(innings.recentBalls);
  const previousOvers = allOvers.filter((o) => o.over !== overNumber);
  const striker =
    innings.batters.find((b) => b.playerId === innings.strikerId && !b.isOut) ??
    innings.batters.find((b) => b.playerId === innings.strikerId);
  const nonStriker =
    innings.batters.find(
      (b) => b.playerId === innings.nonStrikerId && !b.isOut,
    ) ?? innings.batters.find((b) => b.playerId === innings.nonStrikerId);
  const currentBowlerFromStats = innings.bowlers.find(
    (b) => b.playerId === innings.currentBowlerId,
  );
  const currentBowlerOrder = innings.bowlingOrder.find(
    (b) => b.playerId === innings.currentBowlerId,
  );
  const currentBowler =
    currentBowlerFromStats ??
    (currentBowlerOrder
      ? {
          playerId: currentBowlerOrder.playerId,
          name: currentBowlerOrder.name,
          balls: 0,
          maidens: 0,
          runsConceded: 0,
          wickets: 0,
          wides: 0,
          noBalls: 0,
        }
      : undefined);

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="stadium-hero-bg pitch-stripes relative overflow-hidden rounded-3xl border border-straw/35 p-4 text-chalk shadow-2xl shadow-deep-green/25 dark:shadow-black/50 sm:p-6"
    >
      {/* Subtle animated broadcast spotlight sweep */}
      <motion.div
        aria-hidden="true"
        animate={{ opacity: [0.2, 0.42, 0.2], scale: [1, 1.06, 1] }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-straw/20 blur-3xl"
      />

      {/* Broadcast Flash Overlay (FOUR / SIX / WICKET / RUN OUT) */}
      <AnimatePresence>
        {flash && (
          <motion.div
            key={flash.id}
            initial={{ opacity: 0, scale: 0.65, y: -18 }}
            animate={{ opacity: 1, scale: [1.1, 1], y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: -12 }}
            transition={{ type: 'spring', stiffness: 460, damping: 20 }}
            className="pointer-events-none absolute inset-x-0 top-12 z-20 flex justify-center px-4 sm:top-5"
          >
            <div className="relative">
              <motion.span
                initial={{ scale: 0.7, opacity: 0.85 }}
                animate={{ scale: 1.55, opacity: 0 }}
                transition={{ duration: 0.75, ease: 'easeOut' }}
                className={`absolute inset-0 rounded-2xl ${flash.tone === 'four'
                    ? 'bg-straw/60'
                    : flash.tone === 'six'
                      ? 'bg-ball-red/70'
                      : 'bg-white/70'
                  }`}
                aria-hidden="true"
              />
              <div
                className={`relative rounded-2xl px-8 py-3 font-display text-3xl font-extrabold uppercase tracking-widest shadow-2xl sm:text-5xl ${flash.tone === 'four'
                    ? 'bg-straw text-deep-green ring-4 ring-white/50'
                    : flash.tone === 'six'
                      ? 'bg-ball-red text-chalk ring-4 ring-straw'
                      : 'bg-white text-ball-red ring-4 ring-ball-red'
                  }`}
              >
                {flash.label}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Match Meta, Highlighted Matchup & Toss Ribbon */}
      <div className="space-y-2.5 border-b border-chalk/15 pb-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold tracking-wide text-chalk/80 sm:text-sm">
            <span className="rounded-md bg-straw px-2.5 py-0.5 font-display text-xs font-extrabold uppercase tracking-wider text-deep-green shadow-sm">
              Match {match.matchNumber}
            </span>
            <span className="rounded-md border border-chalk/20 bg-white/10 px-2 py-0.5 font-display text-[11px] font-bold uppercase tracking-wider text-straw">
              {match.stage}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ViewCountBadge matchId={match.id} isLive variant="hero" />
            <ShareScoreButton match={match} innings={innings} variant="hero" />
            <StatusBadge status="live" />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-straw/40 bg-gradient-to-r from-black/45 via-[#0B3D2E]/80 to-black/45 px-3.5 py-2 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-sm font-extrabold uppercase tracking-wide text-chalk sm:text-base">
              {match.teamAName}
            </span>
            <span className="rounded-md bg-ball-red px-1.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-chalk shadow-sm">
              vs
            </span>
            <span className="font-display text-sm font-extrabold uppercase tracking-wide text-chalk sm:text-base">
              {match.teamBName}
            </span>
          </div>

          {match.tossWinner && (
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-straw/40 bg-straw/15 px-2.5 py-1 text-xs">
              <span className="rounded bg-straw px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-deep-green">
                Toss
              </span>
              <span className="font-semibold text-chalk">
                <strong className="text-straw">{match.tossWinner}</strong> won
                &amp; chose to{' '}
                <strong className="uppercase text-straw">
                  {match.tossDecision === 'bowl' ? 'bowl' : 'bat'}
                </strong>
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Main Scoreboard Header */}
      <div className="mt-4 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <TeamBadge
              shortName={innings.battingTeamShort}
              name={innings.battingTeamName}
              size="lg"
              tone="gold"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-white/15 px-2 py-0.5 font-display text-[11px] font-bold uppercase tracking-wider text-straw">
                  {innings.inningsNumber === 2 ? '2nd Innings' : '1st Innings'}
                </span>
                {isPowerplay && (
                  <span className="rounded bg-straw/20 px-2 py-0.5 font-display text-[11px] font-bold uppercase tracking-wider text-straw ring-1 ring-straw/40">
                    Powerplay
                  </span>
                )}
              </div>
              <h1 className="mt-1 break-words font-display text-3xl font-extrabold uppercase leading-tight tracking-wide text-chalk sm:text-4xl">
                {innings.battingTeamName}
              </h1>
            </div>
          </div>

          {isSecondInnings && (
            <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-straw/40 bg-straw/15 px-3.5 py-1.5">
              <span className="font-display text-sm font-extrabold uppercase tracking-wider text-straw sm:text-base">
                Need {runsNeeded} run{runsNeeded === 1 ? '' : 's'} from{' '}
                {ballsLeft} ball{ballsLeft === 1 ? '' : 's'}
              </span>
            </div>
          )}
        </div>

        {/* Big Score Counter */}
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 sm:text-right">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={`${innings.runs}-${innings.wickets}`}
              initial={{ y: -12, opacity: 0, scale: 1.08 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 10, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 26 }}
              className="inline-block font-scoreboard text-5xl font-extrabold leading-none tracking-tight text-chalk sm:text-7xl"
            >
              {innings.runs}/{innings.wickets}
            </motion.span>
          </AnimatePresence>
          <span className="font-scoreboard text-xl font-bold text-straw sm:text-3xl">
            ({formatOvers(innings.balls)} ov)
          </span>
        </div>
      </div>

      {/* Telemetry Grid */}
      <div className="mt-5 grid grid-cols-2 gap-2.5 rounded-2xl border border-chalk/15 bg-black/25 p-3.5 sm:grid-cols-5 sm:gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-chalk/60">
            Overs
          </p>
          <p className="font-scoreboard text-2xl font-extrabold text-chalk">
            {formatOvers(innings.balls)}{' '}
            <span className="text-sm font-semibold text-chalk/60">
              / {innings.maxOvers}
            </span>
          </p>
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-chalk/60">
            Current RR
          </p>
          <p className="font-scoreboard text-2xl font-extrabold text-straw">
            {currentRunRate}
          </p>
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-chalk/60">
            Projected
          </p>
          <p className="font-scoreboard text-2xl font-extrabold text-chalk">
            {projectedScore}
          </p>
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-chalk/60">
            Balls Left
          </p>
          <p className="font-scoreboard text-2xl font-extrabold text-chalk">
            {ballsLeft}
          </p>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <p className="text-[10px] font-bold uppercase tracking-widest text-chalk/60">
            Extras
          </p>
          <p className="font-scoreboard text-2xl font-extrabold text-chalk">
            {innings.extras.total}{' '}
            <span className="font-sans text-[11px] font-normal text-chalk/70">
              (wd {innings.extras.wides}, nb {innings.extras.noBalls}, b{' '}
              {innings.extras.byes}, lb {innings.extras.legByes ?? 0})
            </span>
          </p>
        </div>
      </div>

      {/* Striker, Non-Striker & Current Bowler at the Crease */}
      {(striker || nonStriker || currentBowler) && (
        <div
          className={`mt-3 grid grid-cols-1 gap-2.5 ${
            currentBowler ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
          }`}
        >
          {striker && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-straw/45 bg-black/35 px-3.5 py-2.5 shadow-sm backdrop-blur-sm">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className="inline-block h-2 w-2 shrink-0 rounded-full bg-ball-red animate-pulse"
                    aria-hidden="true"
                  />
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-straw">
                    Striker *
                  </span>
                </div>
                <p className="mt-0.5 truncate font-display text-lg font-extrabold uppercase tracking-wide text-chalk sm:text-xl">
                  {formatPlayerDisplayName(striker.playerId, striker.name, teams)}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-scoreboard text-2xl font-extrabold leading-none text-straw sm:text-3xl">
                  {striker.runs}
                  <span className="ml-1 text-sm font-semibold text-chalk/80">
                    ({striker.balls}b)
                  </span>
                </p>
                <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-chalk/65">
                  {striker.fours}×4 • {striker.sixes}×6
                </p>
              </div>
            </div>
          )}

          {nonStriker && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-chalk/15 bg-black/25 px-3.5 py-2.5 backdrop-blur-sm">
              <div className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-widest text-chalk/65">
                  Non-Striker
                </span>
                <p className="mt-0.5 truncate font-display text-lg font-extrabold uppercase tracking-wide text-chalk/95 sm:text-xl">
                  {formatPlayerDisplayName(
                    nonStriker.playerId,
                    nonStriker.name,
                    teams,
                  )}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-scoreboard text-2xl font-extrabold leading-none text-chalk sm:text-3xl">
                  {nonStriker.runs}
                  <span className="ml-1 text-sm font-semibold text-chalk/70">
                    ({nonStriker.balls}b)
                  </span>
                </p>
                <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-chalk/60">
                  {nonStriker.fours}×4 • {nonStriker.sixes}×6
                </p>
              </div>
            </div>
          )}

          {currentBowler && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-ball-red/50 bg-black/35 px-3.5 py-2.5 shadow-sm backdrop-blur-sm">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className="inline-block h-2 w-2 shrink-0 rounded-full bg-ball-red"
                    aria-hidden="true"
                  />
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-straw">
                    Bowling
                  </span>
                </div>
                <p className="mt-0.5 truncate font-display text-lg font-extrabold uppercase tracking-wide text-chalk sm:text-xl">
                  {formatPlayerDisplayName(
                    currentBowler.playerId,
                    currentBowler.name,
                    teams,
                  )}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-scoreboard text-2xl font-extrabold leading-none text-chalk sm:text-3xl">
                  {currentBowler.wickets}-{currentBowler.runsConceded}
                  <span className="ml-1 text-sm font-semibold text-straw/90">
                    ({formatOvers(currentBowler.balls)})
                  </span>
                </p>
                <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-chalk/65">
                  Econ {formatRunRate(currentBowler.runsConceded, currentBowler.balls)}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Broadcast Delivery Stage */}
      <div className="mt-4 border-t border-chalk/15 pt-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-display text-[11px] font-extrabold uppercase tracking-widest text-chalk/70">
              Match Replay Stage
            </span>
            {deliveryFeed.queueLength > 0 && animEnabled && (
              <span className="rounded bg-straw/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-straw">
                +{deliveryFeed.queueLength} queued
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleToggleAnimations}
            aria-pressed={animEnabled}
            className={`inline-flex min-h-[28px] items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider transition ${
              animEnabled
                ? 'border-straw/50 bg-straw/20 text-straw hover:bg-straw/30'
                : 'border-chalk/25 bg-black/25 text-chalk/70 hover:text-chalk'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                animEnabled ? 'bg-straw' : 'bg-chalk/40'
              }`}
            />
            Animations {animEnabled ? 'On' : 'Off'}
          </button>
        </div>
        <DeliveryStage
          playback={deliveryFeed.current}
          freeHitActive={deliveryFeed.freeHitActive}
          enabled={animEnabled}
        />
      </div>

      {/* Over Timeline Chips (Current Over + Total + All Overs) */}
      <div className="mt-4 space-y-2.5 border-t border-chalk/15 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-white/10 px-2.5 py-1 font-display text-xs font-extrabold uppercase tracking-wider text-straw">
              Over {overNumber}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {currentOverBalls.length === 0 ? (
                <span className="text-xs italic text-chalk/60">
                  New over starting...
                </span>
              ) : (
                currentOverBalls.map((ball, index) => {
                  const isNewest = index === currentOverBalls.length - 1;
                  return (
                    <motion.span
                      key={ball.id}
                      layout
                      initial={
                        isNewest
                          ? { scale: 0.2, opacity: 0, y: -8 }
                          : { scale: 1, opacity: 1 }
                      }
                      animate={{ scale: 1, opacity: 1, y: 0 }}
                      whileHover={{ scale: 1.12, y: -2 }}
                      transition={{ type: 'spring', stiffness: 520, damping: 22 }}
                      className={`inline-flex h-8 min-w-[2.1rem] items-center justify-center rounded-full px-2 font-scoreboard text-sm tracking-wide ${getChipClasses(ball)}`}
                      title={ball.commentary}
                    >
                      {ball.chipLabel}
                    </motion.span>
                  );
                })
              )}
            </div>
            {currentOverBalls.length > 0 && (
              <span className="rounded-lg border border-straw/35 bg-straw/15 px-2.5 py-0.5 font-scoreboard text-sm font-extrabold text-straw">
                = {currentOverRuns} {currentOverRuns === 1 ? 'run' : 'runs'}
              </span>
            )}
          </div>

          {previousOvers.length > 0 && (
            <button
              type="button"
              onClick={() => setShowAllOvers((v) => !v)}
              className="rounded-lg border border-chalk/25 bg-black/25 px-2.5 py-1 font-display text-[11px] font-bold uppercase tracking-wider text-straw transition-colors hover:border-straw/60"
            >
              {showAllOvers
                ? 'Hide Overs ▲'
                : `All Overs (${allOvers.length}) ▼`}
            </button>
          )}
        </div>

        {/* Always-visible compact previous overs summary strip + expandable ball-by-ball */}
        {previousOvers.length > 0 && !showAllOvers && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
            {previousOvers.map((ov) => (
              <button
                key={`compact-ov-${ov.over}`}
                type="button"
                onClick={() => setShowAllOvers(true)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-chalk/15 bg-black/25 px-2.5 py-1 text-chalk/85 transition-colors hover:border-straw/45"
                title={`Click to view all deliveries in Over ${ov.over}`}
              >
                <span className="font-display font-bold uppercase tracking-wider text-chalk/70">
                  Ov {ov.over}:
                </span>
                <span className="font-scoreboard font-extrabold text-straw">
                  {ov.runs}R
                </span>
                {ov.wickets > 0 && (
                  <span className="font-scoreboard text-[11px] font-bold text-ball-red">
                    ({ov.wickets}W)
                  </span>
                )}
              </button>
            ))}
          </div>
        )}

        {showAllOvers && previousOvers.length > 0 && (
          <div className="space-y-2 rounded-2xl border border-chalk/15 bg-black/30 p-3">
            {previousOvers.map((ov) => (
              <div
                key={`hero-ov-${ov.over}`}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-chalk/10 pb-2 last:border-b-0 last:pb-0"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 min-w-[3.4rem] font-display text-xs font-extrabold uppercase tracking-wider text-chalk/80">
                    Over {ov.over}
                  </span>
                  {ov.balls.map((ball) => (
                    <span
                      key={ball.id}
                      title={ball.commentary}
                      className={`inline-flex h-7 min-w-[1.85rem] items-center justify-center rounded-full px-1.5 font-scoreboard text-xs tracking-wide ${getChipClasses(ball)}`}
                    >
                      {ball.chipLabel}
                    </span>
                  ))}
                </div>
                <span className="shrink-0 font-scoreboard text-sm font-extrabold text-straw">
                  = {ov.runs} {ov.runs === 1 ? 'run' : 'runs'}
                  {ov.wickets > 0 ? ` • ${ov.wickets}W` : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Second Innings Chase Progress */}
      {isSecondInnings && (
        <div className="mt-4 rounded-2xl border border-straw/40 bg-straw/15 p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-display text-base font-extrabold uppercase tracking-wider text-straw">
              Chase Equation: Need {runsNeeded} run{runsNeeded === 1 ? '' : 's'}{' '}
              from {ballsLeft} ball{ballsLeft === 1 ? '' : 's'}
            </p>
            <span className="rounded-md bg-chalk px-2.5 py-0.5 font-scoreboard text-sm font-extrabold text-ball-red">
              RRR {requiredRunRate}
            </span>
          </div>

          <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-black/35">
            <motion.div
              className="shimmer-sweep h-full rounded-full bg-gradient-to-r from-straw to-amber-300"
              initial={false}
              animate={{ width: `${chasePct}%` }}
              transition={{ type: 'spring', stiffness: 260, damping: 28 }}
            />
          </div>

          <div className="mt-2.5 grid grid-cols-3 gap-2 text-xs">
            <div>
              <span className="text-chalk/70">Target: </span>
              <strong className="font-scoreboard text-base text-chalk">
                {innings.target}
              </strong>
            </div>
            <div className="text-center">
              <span className="text-chalk/70">Scored: </span>
              <strong className="font-scoreboard text-base text-straw">
                {innings.runs} ({chasePct}%)
              </strong>
            </div>
            <div className="text-right">
              <span className="text-chalk/70">Remaining: </span>
              <strong className="font-scoreboard text-base text-chalk">
                {runsNeeded}
              </strong>
            </div>
          </div>
        </div>
      )}
    </motion.section>
  );
}
