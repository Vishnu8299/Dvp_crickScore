import { Suspense, lazy, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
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
  resolveRealisticSceneKind,
  type DeliveryAnimationEvent,
} from '../engine/flashEvent';
import { groupBallsByOver } from './OversBreakdown';
import { ScoreFlipCounter } from './ScoreFlipCounter';
import { ShareScoreButton } from './ShareScoreButton';
import type { StadiumEventFlash } from './StadiumEventOverlay';
import { StatusBadge } from './StatusBadge';
import { TeamBadge } from './TeamBadge';
import { ViewCountBadge } from './ViewCountBadge';

const StadiumEventOverlay = lazy(() => import('./StadiumEventOverlay'));
const DeliverySceneStrip = lazy(() => import('./DeliverySceneStrip'));

export type FlashEvent = StadiumEventFlash;

interface ScoreboardProps {
  match: Match;
  innings: Innings;
  flash: FlashEvent | null;
  deliveryAnim?: DeliveryAnimationEvent | null;
  sceneAnim?: DeliveryAnimationEvent | null;
  onSkipScene?: () => void;
}

function getChipClasses(ball: BallEvent): string {
  if (ball.isWicket) {
    return 'bg-[#F7F9FF] text-[#E5332A] ring-2 ring-[#E5332A] font-extrabold shadow-sm';
  }
  if (
    ball.extraType === 'wide' ||
    ball.extraType === 'noball' ||
    ball.extraType === 'bye' ||
    ball.extraType === 'legbye'
  ) {
    return 'border-2 border-dashed border-[#FFC233] bg-[#FFC233]/15 text-[#FFC233] font-bold';
  }
  if (ball.runsOffBat === 6 && !ball.overthrowRuns) {
    return 'bg-[#E5332A] text-[#F7F9FF] font-extrabold shadow-sm ring-1 ring-[#FFC233]/60';
  }
  if (ball.runsOffBat === 4 && !ball.overthrowRuns) {
    return 'bg-[#FFC233] text-[#0B1B3A] font-extrabold shadow-sm';
  }
  if (ball.runsOffBat >= 1) {
    return 'bg-[#1FA66A]/25 text-[#F7F9FF] border border-[#1FA66A]/55 font-bold';
  }
  return 'border border-white/20 bg-[#0B1B3A]/70 text-[#F7F9FF]/80 font-semibold';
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

export function Scoreboard({
  match,
  innings,
  flash,
  deliveryAnim = null,
  sceneAnim = null,
  onSkipScene,
}: ScoreboardProps) {
  const { teams } = useTeams();
  const prefersReducedMotion = useReducedMotion();
  const [showAllOvers, setShowAllOvers] = useState(false);
  const [sceneMountReady, setSceneMountReady] = useState(false);
  const sceneKind = resolveRealisticSceneKind(sceneAnim);
  useEffect(() => {
    if (sceneAnim && sceneKind) setSceneMountReady(true);
  }, [sceneAnim, sceneKind]);
  const legacyFlash =
    flash && sceneAnim && sceneKind && sceneAnim.id === flash.id ? null : flash;

  const maxBalls = innings.maxOvers * 6;
  const ballsLeft = Math.max(0, maxBalls - innings.balls);
  const isPowerplay = innings.balls < 18;
  const currentRunRate = formatRunRate(innings.runs, innings.balls);
  const projectedScore =
    innings.balls > 0
      ? Math.round((innings.runs / innings.balls) * maxBalls)
      : 0;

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
    <>
      {/* Lazy-loaded 3D boundary / non-bowled wicket fallback overlay (< 1.5s, never blocks taps) */}
      <Suspense fallback={null}>
        <StadiumEventOverlay event={legacyFlash} />
      </Suspense>

      {/* 1. STICKY COMPACT SCORE HEADER + NON-COVERING REALISTIC ANIMATION STRIP */}
      <div className="sticky top-[56px] z-20">
        <section
          aria-label="Live compact score"
          className="relative overflow-hidden rounded-2xl border border-boundary-gold/40 bg-[#132A55]/95 px-3 py-2 text-flood-white shadow-[0_10px_28px_rgba(0,0,0,0.45)] backdrop-blur-md sm:px-5 sm:py-3"
        >
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-ball-red via-boundary-gold to-pitch-green"
        />

        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <TeamBadge
              shortName={innings.battingTeamShort}
              name={innings.battingTeamName}
              size="sm"
              tone="gold"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded bg-boundary-gold px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-[#0B1B3A]">
                  M{match.matchNumber}
                </span>
                <span className="font-display text-[11px] font-bold uppercase tracking-wider text-flood-white/75">
                  {innings.inningsNumber === 2 ? '2nd Inn' : '1st Inn'}
                </span>
                {isPowerplay && (
                  <span className="rounded border border-pitch-green/60 bg-pitch-green/20 px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-pitch-green">
                    PP
                  </span>
                )}
              </div>
              <h1 className="truncate font-display text-lg font-extrabold uppercase leading-tight tracking-wide text-flood-white sm:text-2xl">
                {innings.battingTeamName}
              </h1>
            </div>
          </div>

          {/* 3D Flip Score Digits + Overs */}
          <div className="shrink-0 text-right">
            <div className="flex items-baseline justify-end gap-0.5 leading-none">
              <ScoreFlipCounter
                value={innings.runs}
                className="text-3xl font-extrabold tracking-tight text-flood-white sm:text-5xl"
              />
              <span className="font-scoreboard text-xl font-extrabold text-boundary-gold sm:text-3xl">
                /
              </span>
              <ScoreFlipCounter
                value={innings.wickets}
                className="text-2xl font-extrabold text-boundary-gold sm:text-4xl"
              />
            </div>
            <div className="mt-0.5 flex items-center justify-end gap-1.5 font-scoreboard text-xs font-bold text-flood-white/85 sm:text-sm">
              <span>
                {formatOvers(innings.balls)} / {innings.maxOvers} ov
              </span>
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-ball-red animate-pulse" />
            </div>
          </div>
        </div>

        {/* Target / Need / Live Rate Strip */}
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-1.5 text-xs">
          {isSecondInnings ? (
            <>
              <span className="font-display text-sm font-extrabold uppercase tracking-wider text-boundary-gold">
                Need {runsNeeded} off {ballsLeft}b
              </span>
              <div className="flex items-center gap-2 font-scoreboard font-bold">
                <span className="rounded-md border border-pitch-green/50 bg-pitch-green/15 px-2 py-0.5 text-pitch-green">
                  Target {innings.target}
                </span>
                <span className="text-flood-white/90">
                  CRR {currentRunRate} • RRR {requiredRunRate}
                </span>
              </div>
            </>
          ) : (
            <>
              <span className="font-display text-sm font-extrabold uppercase tracking-wider text-pitch-green">
                Setting Target • {ballsLeft}b left
              </span>
              <div className="flex items-center gap-2.5 font-scoreboard font-bold">
                <span className="text-boundary-gold">CRR {currentRunRate}</span>
                <span className="text-flood-white/85">
                  Proj {projectedScore}
                </span>
              </div>
            </>
          )}
        </div>
        </section>

        {/* Realistic broadcast strip anchored directly below score (never covers score, tap to skip) */}
        <div className="pointer-events-none absolute inset-x-0 top-full z-30">
          {(sceneMountReady || (sceneAnim && sceneKind)) && (
            <Suspense fallback={null}>
              <DeliverySceneStrip
                event={sceneAnim}
                sceneKind={sceneKind}
                onSkip={() => onSkipScene?.()}
              />
            </Suspense>
          )}
        </div>
      </div>

      {/* 2. FLOODLIT ARENA PANEL: Matchup + Batters & Bowler + This Over Ball Chips */}
      <section className="stadium-hero-bg pitch-stripes relative overflow-hidden rounded-3xl border border-white/15 p-3 text-flood-white shadow-2xl sm:p-5">
        {/* Compact Matchup + Views/Share + Chase Progress */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm">
              <span className="font-display font-extrabold uppercase tracking-wide text-flood-white">
                {match.teamAShort}
              </span>
              <span className="rounded bg-ball-red px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-flood-white">
                vs
              </span>
              <span className="font-display font-extrabold uppercase tracking-wide text-flood-white">
                {match.teamBShort}
              </span>
              <span className="text-flood-white/65">•</span>
              <span className="truncate text-[11px] font-medium text-flood-white/75">
                {match.stage}
                {match.group ? ` (Grp ${match.group})` : ''}
                {match.tossWinner
                  ? ` • ${match.tossWinner} (${match.tossDecision === 'bowl' ? 'bowl' : 'bat'})`
                  : ''}
              </span>
            </div>
            <p className="mt-0.5 font-scoreboard text-[11px] font-semibold text-flood-white/70">
              Extras: {innings.extras.total} (wd {innings.extras.wides}, nb{' '}
              {innings.extras.noBalls}, b {innings.extras.byes}, lb{' '}
              {innings.extras.legByes ?? 0})
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <ViewCountBadge matchId={match.id} isLive variant="hero" />
            <ShareScoreButton match={match} innings={innings} variant="hero" />
            <StatusBadge status="live" className="hidden sm:inline-flex" />
          </div>
        </div>

        {isSecondInnings && (
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#0B1B3A]/90">
            <motion.div
              className="h-full w-full rounded-full bg-gradient-to-r from-pitch-green via-boundary-gold to-ball-red"
              initial={false}
              animate={{ scaleX: chasePct / 100 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0.05 }
                  : { duration: 0.35, ease: [0.22, 1, 0.36, 1] }
              }
              style={{ transformOrigin: '0% 50%' }}
            />
          </div>
        )}

        {/* BATTERS AND BOWLER AT THE CREASE (2-up Batters + Bowler underneath on mobile, 3-col on desktop) */}
        {(striker || nonStriker || currentBowler) && (
          <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {striker && (
              <div className="flex flex-col justify-between rounded-2xl border border-pitch-green/65 bg-[#132A55]/90 px-3 py-2 shadow-sm">
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-widest text-pitch-green">
                    <span
                      className="inline-block h-1.5 w-1.5 rounded-full bg-pitch-green animate-pulse"
                      aria-hidden="true"
                    />
                    Striker *
                  </span>
                  <span className="font-scoreboard text-[10px] font-semibold text-flood-white/65">
                    {striker.fours}×4 {striker.sixes}×6
                  </span>
                </div>
                <p className="mt-0.5 truncate font-display text-base font-extrabold uppercase tracking-wide text-flood-white sm:text-lg">
                  {formatPlayerDisplayName(
                    striker.playerId,
                    striker.name,
                    teams,
                  )}
                </p>
                <div className="mt-0.5 flex items-baseline gap-1 font-scoreboard text-xl font-extrabold leading-tight text-boundary-gold sm:text-2xl">
                  <ScoreFlipCounter key={striker.playerId} value={striker.runs} />
                  <span className="text-xs font-semibold text-flood-white/75">
                    ({striker.balls}b)
                  </span>
                </div>
              </div>
            )}

            {nonStriker && (
              <div className="flex flex-col justify-between rounded-2xl border border-white/15 bg-[#0B1B3A]/75 px-3 py-2">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-flood-white/60">
                    Non-Striker
                  </span>
                  <span className="font-scoreboard text-[10px] font-semibold text-flood-white/60">
                    {nonStriker.fours}×4 {nonStriker.sixes}×6
                  </span>
                </div>
                <p className="mt-0.5 truncate font-display text-base font-extrabold uppercase tracking-wide text-flood-white/95 sm:text-lg">
                  {formatPlayerDisplayName(
                    nonStriker.playerId,
                    nonStriker.name,
                    teams,
                  )}
                </p>
                <p className="font-scoreboard text-xl font-extrabold leading-tight text-flood-white sm:text-2xl">
                  {nonStriker.runs}
                  <span className="ml-1 text-xs font-semibold text-flood-white/70">
                    ({nonStriker.balls}b)
                  </span>
                </p>
              </div>
            )}

            {currentBowler && (
              <div className="relative col-span-2 flex items-center justify-between gap-2 overflow-hidden rounded-2xl border border-ball-red/60 bg-[#132A55]/90 px-3 py-2 shadow-sm sm:col-span-1 sm:flex-col sm:items-stretch sm:justify-between">
                <AnimatePresence>
                  {deliveryAnim && (
                    <motion.span
                      key={`bowler-hl-${deliveryAnim.id}`}
                      aria-hidden="true"
                      initial={
                        prefersReducedMotion
                          ? { opacity: 0.45 }
                          : { opacity: 0.75, scale: 0.96 }
                      }
                      animate={{ opacity: 0, scale: 1.03 }}
                      exit={{ opacity: 0 }}
                      transition={{
                        duration: prefersReducedMotion ? 0.14 : 0.52,
                        ease: 'easeOut',
                      }}
                      className="pointer-events-none absolute inset-0 rounded-2xl bg-[#FFC233]/25 ring-2 ring-[#FFC233]/85"
                    />
                  )}
                </AnimatePresence>
                <div className="relative z-10 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-ball-red"
                      aria-hidden="true"
                    />
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-ball-red">
                      Bowler
                    </span>
                  </div>
                  <p className="mt-0.5 truncate font-display text-base font-extrabold uppercase tracking-wide text-flood-white sm:text-lg">
                    {formatPlayerDisplayName(
                      currentBowler.playerId,
                      currentBowler.name,
                      teams,
                    )}
                  </p>
                </div>
                <div className="relative z-10 shrink-0 text-right sm:text-left">
                  <p className="font-scoreboard text-xl font-extrabold leading-tight text-flood-white sm:text-2xl">
                    {currentBowler.wickets}-{currentBowler.runsConceded}
                    <span className="ml-1 text-xs font-semibold text-boundary-gold">
                      ({formatOvers(currentBowler.balls)})
                    </span>
                    <span className="ml-2 text-[11px] font-semibold text-flood-white/65">
                      Econ{' '}
                      {formatRunRate(
                        currentBowler.runsConceded,
                        currentBowler.balls,
                      )}
                    </span>
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* THIS OVER AS BALL CHIPS */}
        <div className="mt-2.5 space-y-2 border-t border-white/10 pt-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 [perspective:480px]">
              <span className="rounded-lg bg-[#0B1B3A] px-2 py-1 font-display text-xs font-extrabold uppercase tracking-wider text-boundary-gold ring-1 ring-white/10">
                Ov {overNumber}
              </span>
              {currentOverBalls.length === 0 ? (
                <span className="text-xs italic text-flood-white/60">
                  New over starting...
                </span>
              ) : (
                currentOverBalls.map((ball, index) => {
                  const isNewest = index === currentOverBalls.length - 1;
                  const anim =
                    isNewest && deliveryAnim?.id === ball.id
                      ? deliveryAnim
                      : null;

                  return (
                    <span
                      key={ball.id}
                      className="relative inline-flex items-center justify-center"
                    >
                      {/* Dot ball: small grey pulse (<600ms, transform + opacity only) */}
                      {anim?.kind === 'dot' && (
                        <motion.span
                          key={`dot-pulse-${anim.id}`}
                          aria-hidden="true"
                          initial={
                            prefersReducedMotion
                              ? { opacity: 0.6 }
                              : { scale: 0.85, opacity: 0.8 }
                          }
                          animate={{ scale: 1.55, opacity: 0 }}
                          transition={{
                            duration: prefersReducedMotion ? 0.12 : 0.48,
                            ease: 'easeOut',
                          }}
                          className="pointer-events-none absolute inset-0 rounded-full bg-[#94A3B8]/40 ring-2 ring-[#94A3B8]/80"
                        />
                      )}

                      {/* 1, 2, 3: number rises smoothly above the chip (<600ms, transform + opacity only) */}
                      {anim?.kind === 'runs' && anim.runsPopup && (
                        <motion.span
                          key={`runs-rise-${anim.id}`}
                          aria-hidden="true"
                          initial={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { y: 4, scale: 0.8, opacity: 0 }
                          }
                          animate={
                            prefersReducedMotion
                              ? { opacity: [0, 1, 0] }
                              : { y: -22, scale: 1.08, opacity: [0, 1, 1, 0] }
                          }
                          transition={{
                            duration: prefersReducedMotion ? 0.12 : 0.52,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="pointer-events-none absolute -top-3 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap font-scoreboard text-sm font-extrabold text-[#6EE7B7] drop-shadow"
                        >
                          {anim.runsPopup}
                        </motion.span>
                      )}

                      {/* New ball chip rolls into "This Over" with a 3D spin (<600ms) */}
                      <motion.span
                        data-testid={isNewest ? 'latest-ball-chip' : undefined}
                        data-anim-kind={anim?.kind ?? ''}
                        initial={
                          anim
                            ? prefersReducedMotion
                              ? { opacity: 0 }
                              : {
                                x: 24,
                                rotateY: -220,
                                rotateZ: -90,
                                scale: 0.72,
                                opacity: 0,
                              }
                            : false
                        }
                        animate={{
                          x: 0,
                          rotateY: 0,
                          rotateZ: 0,
                          scale: 1,
                          opacity: 1,
                        }}
                        transition={{
                          duration: prefersReducedMotion ? 0.08 : 0.44,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        style={{ transformStyle: 'preserve-3d' }}
                        className={`relative z-10 inline-flex h-8 min-w-[2rem] items-center justify-center rounded-full px-1.5 font-scoreboard text-sm tracking-wide ${getChipClasses(ball)}`}
                        title={ball.commentary}
                      >
                        {ball.chipLabel}
                      </motion.span>
                    </span>
                  );
                })
              )}

              {/* Wide / No Ball: gold "+runs" tag slides in (<600ms, transform + opacity only) */}
              <AnimatePresence>
                {deliveryAnim?.kind === 'extra' && deliveryAnim.extraTag && (
                  <motion.span
                    key={`extra-tag-${deliveryAnim.id}`}
                    aria-hidden="true"
                    initial={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { x: 24, opacity: 0 }
                    }
                    animate={{ x: 0, opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{
                      duration: prefersReducedMotion ? 0.1 : 0.36,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="pointer-events-none inline-flex items-center rounded-md bg-[#FFC233] px-2 py-0.5 font-scoreboard text-xs font-extrabold uppercase tracking-wider text-[#0B1B3A] shadow"
                  >
                    {deliveryAnim.extraTag}
                  </motion.span>
                )}
              </AnimatePresence>

              {currentOverBalls.length > 0 && (
                <span className="rounded-lg border border-boundary-gold/35 bg-[#0B1B3A]/75 px-2 py-0.5 font-scoreboard text-xs font-extrabold text-boundary-gold">
                  = {currentOverRuns}R
                </span>
              )}
            </div>

            {previousOvers.length > 0 && (
              <button
                type="button"
                onClick={() => setShowAllOvers((v) => !v)}
                className="inline-flex min-h-[44px] items-center rounded-xl border border-white/15 bg-[#0B1B3A]/85 px-2.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-boundary-gold transition-colors hover:border-boundary-gold"
              >
                {showAllOvers ? 'Hide ▲' : `All (${allOvers.length}) ▼`}
              </button>
            )}
          </div>

          {showAllOvers && previousOvers.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-white/10 bg-[#0B1B3A]/85 p-3">
              {previousOvers.map((ov) => (
                <div
                  key={`hero-ov-${ov.over}`}
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2 last:border-b-0 last:pb-0"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 min-w-[3.4rem] font-display text-xs font-extrabold uppercase tracking-wider text-flood-white/80">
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
                  <span className="shrink-0 font-scoreboard text-sm font-extrabold text-boundary-gold">
                    = {ov.runs} {ov.runs === 1 ? 'run' : 'runs'}
                    {ov.wickets > 0 ? ` • ${ov.wickets}W` : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
