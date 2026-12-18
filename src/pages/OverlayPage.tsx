import { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { DeliveryStage } from '../components/DeliveryStage';
import { QUEUE_RULES } from '../motion/deliveryConfig';
import { useDeliveryFeed } from '../motion/useDeliveryFeed';
import {
  computeBallsLeft,
  computeProjectedScore,
  computeRunsNeeded,
  formatNeedBannerText,
  formatOvers,
  formatRequiredRate,
  formatRunRate,
  formatWonByText,
  getTeamColor,
  getTeamShortCode,
  isFreeHitDelivery,
  shiftHexColor,
  useOverlayMatch,
  type BallEvent,
  type Match,
  type Team,
} from '../data/api';

type MomentKind = 'FOUR' | 'SIX' | 'WICKET' | 'RUN OUT' | 'FREE HIT';

interface QueuedMoment {
  id: string;
  label: MomentKind;
}

const SPONSORS = [
  { name: 'Vidya Sagar', role: 'Match Sponsor' },
  { name: 'Satish', role: 'Powered By' },
] as const;

function getChipStyle(ball: BallEvent, isDark: boolean): string {
  if (ball.isWicket) {
    return 'bg-white text-ball-red ring-2 ring-ball-red font-extrabold';
  }
  if (
    ball.extraType === 'wide' ||
    ball.extraType === 'noball' ||
    ball.extraType === 'bye' ||
    ball.extraType === 'legbye'
  ) {
    return isDark
      ? 'border-2 border-dashed border-straw bg-straw/15 text-straw font-bold'
      : 'border-2 border-dashed border-deep-green/60 bg-straw/25 text-deep-green font-bold';
  }
  if (ball.runsOffBat === 6 && !ball.overthrowRuns) {
    return 'bg-ball-red text-chalk font-extrabold';
  }
  if (ball.runsOffBat === 4 && !ball.overthrowRuns) {
    return 'bg-straw text-deep-green font-extrabold';
  }
  if (ball.runsOffBat >= 1) {
    return isDark
      ? 'bg-chalk text-deep-green font-bold'
      : 'bg-chalk text-deep-green ring-1 ring-deep-green/20 font-bold';
  }
  return isDark
    ? 'bg-white/15 text-chalk/80 font-semibold'
    : 'bg-deep-green/10 text-deep-green/75 font-semibold';
}

function getMomentBannerColors(label: MomentKind): string {
  switch (label) {
    case 'FOUR':
      return 'bg-straw text-deep-green ring-4 ring-white/80';
    case 'SIX':
      return 'bg-ball-red text-chalk ring-4 ring-straw';
    case 'FREE HIT':
      return 'bg-[#0B3D2E] text-straw ring-4 ring-straw';
    case 'WICKET':
    case 'RUN OUT':
      return 'bg-white text-ball-red ring-4 ring-ball-red';
  }
}

function resolveTeamRows(match: Match, teams: Team[]) {
  const findTeam = (id: string) => teams.find((t) => t.id === id);

  const inn1 = match.innings[0] ?? null;
  const inn2 = match.innings[1] ?? null;
  const activeInn = match.innings[match.currentInningsIndex] ?? inn1;

  // Row 1 is always batting-first team when innings[0] exists, else teamA
  const firstId = inn1?.battingTeamId ?? match.teamAId;
  const firstName = inn1?.battingTeamName ?? match.teamAName;
  const firstTeamObj = findTeam(firstId);
  const firstShort = getTeamShortCode(
    firstTeamObj?.name ?? firstName,
    firstTeamObj?.shortName ??
      inn1?.battingTeamShort ??
      (firstId === match.teamAId ? match.teamAShort : match.teamBShort),
  );
  const firstScore = inn1 ? `${inn1.runs}/${inn1.wickets}` : '—';

  const secondId =
    inn1?.bowlingTeamId ?? (firstId === match.teamAId ? match.teamBId : match.teamAId);
  const secondName =
    inn1?.bowlingTeamName ?? (firstId === match.teamAId ? match.teamBName : match.teamAName);
  const secondTeamObj = findTeam(secondId);
  const secondShort = getTeamShortCode(
    secondTeamObj?.name ?? secondName,
    secondTeamObj?.shortName ??
      inn2?.battingTeamShort ??
      inn1?.bowlingTeamShort ??
      (secondId === match.teamAId ? match.teamAShort : match.teamBShort),
  );
  const secondScore = inn2 ? `${inn2.runs}/${inn2.wickets}` : 'YTB';

  const battingId = activeInn?.battingTeamId;
  const battingTeamObj = battingId ? findTeam(battingId) : undefined;
  const battingColor = getTeamColor(battingTeamObj?.color);

  return {
    firstRow: {
      teamId: firstId,
      short: firstShort,
      score: firstScore,
      isBatting: match.status === 'live' && battingId === firstId,
    },
    secondRow: {
      teamId: secondId,
      short: secondShort,
      score: secondScore,
      isBatting: match.status === 'live' && battingId === secondId,
    },
    activeInn,
    battingColor,
  };
}

export function OverlayPage() {
  const { matchId } = useParams<{ matchId?: string }>();
  const [searchParams] = useSearchParams();

  const isCompact = searchParams.get('compact') === '1';
  const showSponsor = searchParams.get('sponsor') !== '0';
  const isDarkTheme = searchParams.get('theme') === 'dark';
  const showStage = searchParams.get('stage') === '1';

  const { match, nextMatch, teams, notFound } = useOverlayMatch(matchId);
  const stageFeed = useDeliveryFeed(showStage ? match : null, showStage);

  const [scale, setScale] = useState(() =>
    typeof window !== 'undefined'
      ? Math.min(window.innerWidth / 1920, window.innerHeight / 1080)
      : 1,
  );
  const [sponsorIdx, setSponsorIdx] = useState(0);
  const [momentQueue, setMomentQueue] = useState<QueuedMoment[]>([]);

  const seenBallRef = useRef<{ matchId: string | null; ballId: string | null }>({
    matchId: null,
    ballId: null,
  });

  // Make html & body fully transparent with overflow hidden while on /overlay routes
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const rootEl = document.getElementById('root');

    const prevHtmlBg = html.style.background;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyBg = body.style.background;
    const prevBodyOverflow = body.style.overflow;
    const prevRootOverflow = rootEl ? rootEl.style.overflow : '';
    const hadChalk = body.classList.contains('bg-chalk');
    const hadDarkBg = body.classList.contains('dark:bg-[#071F17]');

    html.style.background = 'transparent';
    html.style.overflow = 'hidden';
    body.style.background = 'transparent';
    body.style.overflow = 'hidden';
    if (rootEl) {
      rootEl.style.overflow = 'hidden';
    }
    body.classList.remove('bg-chalk', 'dark:bg-[#071F17]');

    return () => {
      html.style.background = prevHtmlBg;
      html.style.overflow = prevHtmlOverflow;
      body.style.background = prevBodyBg;
      body.style.overflow = prevBodyOverflow;
      if (rootEl) {
        rootEl.style.overflow = prevRootOverflow;
      }
      if (hadChalk) body.classList.add('bg-chalk');
      if (hadDarkBg) body.classList.add('dark:bg-[#071F17]');
    };
  }, []);

  // Scale fixed 1920x1080 canvas proportionally to any OBS / browser viewport
  useEffect(() => {
    const updateScale = () => {
      setScale(Math.min(window.innerWidth / 1920, window.innerHeight / 1080));
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  // Rotate sponsor every 8 seconds
  useEffect(() => {
    if (!showSponsor) return;
    const timer = setInterval(() => {
      setSponsorIdx((prev) => (prev + 1) % SPONSORS.length);
    }, 8000);
    return () => clearInterval(timer);
  }, [showSponsor]);

  // Queue moments (FOUR, SIX, WICKET, RUN OUT, FREE HIT) sequentially — no animation on first load
  const activeInnings = match
    ? match.innings[match.currentInningsIndex] ?? match.innings[0] ?? null
    : null;
  const latestBall =
    activeInnings && activeInnings.recentBalls.length > 0
      ? activeInnings.recentBalls[activeInnings.recentBalls.length - 1]
      : null;

  useEffect(() => {
    if (!match) return;

    if (seenBallRef.current.matchId !== match.id) {
      seenBallRef.current = {
        matchId: match.id,
        ballId: latestBall?.id ?? null,
      };
      return;
    }

    if (!latestBall) return;
    if (seenBallRef.current.ballId === latestBall.id) return;
    seenBallRef.current = { matchId: match.id, ballId: latestBall.id };

    const toQueue: QueuedMoment[] = [];
    if (latestBall.isWicket) {
      toQueue.push({
        id: `${latestBall.id}-wkt`,
        label: latestBall.wicketType === 'runout' ? 'RUN OUT' : 'WICKET',
      });
    } else if (latestBall.runsOffBat === 6 && !latestBall.overthrowRuns) {
      toQueue.push({ id: `${latestBall.id}-6`, label: 'SIX' });
    } else if (latestBall.runsOffBat === 4 && !latestBall.overthrowRuns) {
      toQueue.push({ id: `${latestBall.id}-4`, label: 'FOUR' });
    }

    if (isFreeHitDelivery(latestBall) && !activeInnings?.isComplete) {
      toQueue.push({ id: `${latestBall.id}-fh`, label: 'FREE HIT' });
    }

    if (toQueue.length > 0) {
      setMomentQueue((prev) => {
        const combined = [...prev, ...toQueue];
        return combined.length > QUEUE_RULES.maxWaitingBeforeSkip
          ? combined.slice(-QUEUE_RULES.maxWaitingBeforeSkip)
          : combined;
      });
    }
  }, [match, latestBall, activeInnings?.isComplete]);

  // Display each queued moment for 2.5 seconds (1.6x speed when catching up)
  const currentMoment = momentQueue[0] ?? null;
  useEffect(() => {
    if (!currentMoment) return;
    const displayMs =
      momentQueue.length > 1
        ? Math.round(2500 / QUEUE_RULES.fastForwardMultiplier)
        : 2500;
    const timer = setTimeout(() => {
      setMomentQueue((prev) => prev.slice(1));
    }, displayMs);
    return () => clearTimeout(timer);
  }, [currentMoment, momentQueue.length]);

  // If explicit /overlay/:matchId is not found, render nothing (fully transparent)
  if (matchId && notFound) {
    return null;
  }

  // If waiting on /overlay without matchId and neither live nor upcoming match exists
  if (!match && !nextMatch) {
    return null;
  }

  const barSurface = isDarkTheme
    ? 'bg-[#091C16]/95 text-chalk border border-straw/35 shadow-[0_18px_50px_rgba(0,0,0,0.65)]'
    : 'bg-white/95 text-[#0B3D2E] border border-white/80 shadow-[0_18px_50px_rgba(0,0,0,0.45)]';
  const subRowSurface = isDarkTheme
    ? 'bg-[#06130F]/95 text-chalk border-t border-straw/20'
    : 'bg-[#F2F6EF] text-[#0B3D2E] border-t border-[#0B3D2E]/10';
  const dividerClass = isDarkTheme
    ? 'border-straw/20'
    : 'border-[#0B3D2E]/12';

  const currentSponsor = SPONSORS[sponsorIdx];

  // Auto-live idle state: "NEXT: A vs B, time"
  if (!match && nextMatch) {
    const aTeam = teams.find((t) => t.id === nextMatch.teamAId);
    const bTeam = teams.find((t) => t.id === nextMatch.teamBId);
    const shortA = getTeamShortCode(
      aTeam?.name ?? nextMatch.teamAName,
      aTeam?.shortName ?? nextMatch.teamAShort,
    );
    const shortB = getTeamShortCode(
      bTeam?.name ?? nextMatch.teamBName,
      bTeam?.shortName ?? nextMatch.teamBShort,
    );
    const formattedTime = new Date(nextMatch.startTime).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    });

    return (
      <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-transparent">
        <div
          style={{
            width: 1920,
            height: 1080,
            transform: `scale(${scale})`,
            transformOrigin: 'center center',
          }}
          className="flex flex-col items-center justify-end px-[96px] pb-[54px]"
        >
          <div
            className={`flex items-center gap-6 rounded-[28px] px-7 py-4 ${barSurface}`}
          >
            <img
              src="/logo.webp"
              alt="DVPPL"
              className="h-[72px] w-[72px] shrink-0 rounded-full bg-[#051812] object-cover p-0.5 ring-2 ring-straw"
            />
            <div className="pr-2">
              <span className="block font-display text-[18px] font-bold uppercase tracking-[0.22em] text-ball-red">
                DVPPL Season 5 • Match {nextMatch.matchNumber}
              </span>
              <p className="font-scoreboard text-[38px] font-extrabold uppercase leading-tight tracking-wide">
                NEXT: {shortA} vs {shortB}, {formattedTime}
              </p>
            </div>
            {showSponsor && (
              <div className={`border-l pl-6 text-right ${dividerClass}`}>
                <span className="block text-[13px] font-bold uppercase tracking-widest opacity-65">
                  {currentSponsor.role}
                </span>
                <span className="font-display text-[26px] font-extrabold uppercase tracking-wider">
                  {currentSponsor.name}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (!match) {
    return null;
  }

  // Match exists (live, upcoming via /overlay/:matchId, or completed)
  const { firstRow, secondRow, activeInn, battingColor } = resolveTeamRows(
    match,
    teams,
  );
  const darkerBattingColor = shiftHexColor(battingColor, -34);

  const isCompleted = match.status === 'completed';
  const isSecondInnings =
    activeInn?.inningsNumber === 2 && activeInn.target !== undefined;

  const runsNeeded = activeInn
    ? computeRunsNeeded(activeInn.target, activeInn.runs)
    : 0;
  const ballsLeft = activeInn
    ? computeBallsLeft(activeInn.maxOvers, activeInn.balls)
    : 60;
  const reqRate = formatRequiredRate(runsNeeded, ballsLeft);
  const crr = activeInn ? formatRunRate(activeInn.runs, activeInn.balls) : '0.00';
  const proj = activeInn ? computeProjectedScore(activeInn) : 0;

  let rightPillText = '';
  let rightPillSub = '';
  if (isCompleted) {
    rightPillText = formatWonByText(match, teams);
    rightPillSub = 'MATCH RESULT';
  } else if (isSecondInnings && activeInn) {
    rightPillText = formatNeedBannerText(runsNeeded, ballsLeft);
    rightPillSub = `RRR ${reqRate}`;
  } else if (activeInn) {
    rightPillText = `${ballsLeft} BALLS LEFT IN 1ST INNINGS`;
    rightPillSub = `OVERS ${formatOvers(activeInn.balls)} / ${activeInn.maxOvers}`;
  } else {
    const startFmt = new Date(match.startTime).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    });
    rightPillText = `STARTS ${startFmt.toUpperCase()}`;
    rightPillSub = match.stage.toUpperCase();
  }

  const striker = activeInn?.batters.find(
    (b) => b.playerId === activeInn.strikerId && !b.isOut,
  );
  const nonStriker = activeInn?.batters.find(
    (b) => b.playerId === activeInn.nonStrikerId && !b.isOut,
  );
  const currentBowler = activeInn?.bowlers.find(
    (b) => b.playerId === activeInn.currentBowlerId,
  );
  const lastSixBalls = activeInn ? activeInn.recentBalls.slice(-6) : [];
  const nextIsFreeHit =
    Boolean(activeInn && !activeInn.isComplete && isFreeHitDelivery(latestBall ?? undefined));

  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-transparent">
      <div
        style={{
          width: 1920,
          height: 1080,
          transform: `scale(${scale})`,
          transformOrigin: 'center center',
        }}
        className="flex flex-col items-center justify-end px-[96px] pb-[54px]"
      >
        {/* Optional Compact Stage (?stage=1) on Left + Centered Moment Pop-ups */}
        <div
          className={`mb-4 grid w-full max-w-[1680px] items-end gap-6 ${
            showStage ? 'grid-cols-[360px_1fr_360px]' : 'grid-cols-1'
          }`}
        >
          {showStage && (
            <div
              style={{ width: 360, height: 216 }}
              className="shrink-0 overflow-hidden rounded-2xl shadow-[0_14px_34px_rgba(0,0,0,0.45)]"
            >
              <DeliveryStage
                playback={stageFeed.current}
                freeHitActive={stageFeed.freeHitActive}
                compact
                className="h-full w-full"
              />
            </div>
          )}

          {/* Moment Pop-ups above the bar (transform + opacity only, 2.5s queued) */}
          <div className="flex h-[68px] items-center justify-center">
            <AnimatePresence mode="wait">
              {currentMoment ? (
                <motion.div
                  key={currentMoment.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -16 }}
                  transition={{ duration: 0.25, ease: 'easeOut' }}
                  className={`rounded-2xl px-10 py-2 font-display text-[38px] font-extrabold uppercase tracking-[0.2em] shadow-2xl ${getMomentBannerColors(
                    currentMoment.label,
                  )}`}
                >
                  {currentMoment.label}
                </motion.div>
              ) : (
                nextIsFreeHit && (
                  <motion.div
                    key="free-hit-indicator"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2 }}
                    className="rounded-xl bg-straw px-6 py-1.5 font-display text-[24px] font-extrabold uppercase tracking-[0.18em] text-deep-green shadow-lg ring-2 ring-white"
                  >
                    FREE HIT DELIVERY
                  </motion.div>
                )
              )}
            </AnimatePresence>
          </div>

          {showStage && <div className="w-[360px]" aria-hidden="true" />}
        </div>

        {/* Main Broadcast Pill Bar */}
        <div
          className={`w-full max-w-[1680px] overflow-hidden rounded-[28px] ${barSurface}`}
        >
          {/* Row 1: Logo | Team Rows | Centre Team Pill | Right Need/Result Pill | Sponsor */}
          <div className="flex items-stretch justify-between gap-4 px-5 py-3">
            {/* Left: Round Tournament Logo */}
            <div className="flex items-center gap-4">
              <div className="h-[82px] w-[82px] shrink-0 overflow-hidden rounded-full bg-[#051812] p-1 shadow-md ring-2 ring-straw">
                <img
                  src="/logo.webp"
                  alt="DVPPL Season 5"
                  className="h-full w-full rounded-full object-cover"
                />
              </div>

              {/* Two-Row Team Short Codes + Scores */}
              <div
                className={`flex min-w-[235px] flex-col justify-center gap-1.5 border-r pr-5 ${dividerClass}`}
              >
                {[firstRow, secondRow].map((row) => (
                  <div
                    key={row.teamId}
                    className="flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-block w-4 text-center font-sans text-[18px] leading-none ${
                          row.isBatting
                            ? 'text-ball-red opacity-100'
                            : 'opacity-0'
                        }`}
                        aria-hidden={!row.isBatting}
                      >
                        ▶
                      </span>
                      <span
                        className={`font-display text-[28px] font-extrabold uppercase leading-none tracking-wide ${
                          row.isBatting
                            ? ''
                            : 'opacity-65'
                        }`}
                      >
                        {row.short}
                      </span>
                    </div>
                    <span
                      className={`font-scoreboard text-[30px] font-extrabold leading-none tabular-nums ${
                        row.isBatting ? '' : 'opacity-70'
                      }`}
                    >
                      {row.score}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Centre Pill: Batting Team Gradient + "10-0" Score + Overs + Dark Target/CRR Strip */}
            <div className="flex flex-1 flex-col items-center justify-center">
              <div
                className="flex w-full max-w-[540px] flex-col overflow-hidden rounded-2xl text-white shadow-lg ring-1 ring-black/15"
                style={{
                  backgroundImage: `linear-gradient(135deg, ${battingColor} 0%, ${darkerBattingColor} 100%)`,
                }}
              >
                <div className="flex items-baseline justify-between gap-5 px-6 py-2">
                  <span className="truncate font-display text-[28px] font-extrabold uppercase tracking-wide text-white">
                    {activeInn?.battingTeamName ?? match.teamAName}
                  </span>
                  <div className="flex shrink-0 items-baseline gap-3">
                    <span className="font-scoreboard text-[44px] font-extrabold leading-none tracking-tight text-white tabular-nums">
                      {activeInn
                        ? `${activeInn.runs}-${activeInn.wickets}`
                        : '0-0'}
                    </span>
                    <span className="font-scoreboard text-[26px] font-bold leading-none text-straw tabular-nums">
                      {activeInn ? formatOvers(activeInn.balls) : '0.0'}
                    </span>
                  </div>
                </div>

                {/* Dark strip under centre pill */}
                <div className="flex items-center justify-center gap-6 bg-[#071510]/90 px-4 py-1 font-scoreboard text-[20px] font-bold uppercase tracking-wider text-chalk">
                  {isSecondInnings && activeInn ? (
                    <span>TARGET {activeInn.target}</span>
                  ) : (
                    <>
                      <span>CRR {crr}</span>
                      <span className="text-straw">PROJ {proj}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Right-hand NEED / RESULT Pill */}
            <div className="flex items-center">
              <div
                className={`flex min-w-[360px] flex-col items-center justify-center rounded-2xl px-6 py-2.5 text-center shadow-sm ${
                  isCompleted
                    ? 'bg-straw text-[#0B3D2E]'
                    : isSecondInnings
                      ? 'bg-[#0B3D2E] text-white'
                      : isDarkTheme
                        ? 'bg-white/10 text-chalk'
                        : 'bg-[#0B3D2E]/10 text-[#0B3D2E]'
                }`}
              >
                <span className="font-display text-[28px] font-extrabold uppercase leading-tight tracking-wide">
                  {rightPillText}
                </span>
                <span className="font-scoreboard text-[17px] font-bold uppercase tracking-widest opacity-80">
                  {rightPillSub}
                </span>
              </div>
            </div>

            {/* Far Right: Rotating Sponsor Box (every 8s) */}
            {showSponsor && (
              <div
                className={`flex min-w-[215px] items-center justify-center border-l pl-5 ${dividerClass}`}
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentSponsor.name}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.28 }}
                    className="text-center"
                  >
                    <span className="block font-sans text-[13px] font-bold uppercase tracking-[0.18em] opacity-65">
                      {currentSponsor.role}
                    </span>
                    <span className="block font-display text-[30px] font-extrabold uppercase leading-tight tracking-wide text-ball-red dark:text-straw">
                      {currentSponsor.name}
                    </span>
                  </motion.div>
                </AnimatePresence>
              </div>
            )}
          </div>

          {/* Optional Second Row (hidden with ?compact=1): Striker*, Non-Striker, Bowler, Last 6 balls */}
          {!isCompact && activeInn && (
            <div
              className={`flex items-center justify-between gap-6 px-7 py-2.5 ${subRowSurface}`}
            >
              {/* Striker & Non-striker */}
              <div className="flex items-center gap-7">
                {striker ? (
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-sans text-[22px] font-bold">
                      {striker.name}*
                    </span>
                    <span className="font-scoreboard text-[26px] font-extrabold text-ball-red dark:text-straw tabular-nums">
                      {striker.runs}
                      <span className="ml-1 text-[20px] font-semibold opacity-75">
                        ({striker.balls})
                      </span>
                    </span>
                  </div>
                ) : (
                  <span className="text-[20px] opacity-60">—</span>
                )}

                {nonStriker && (
                  <div className="flex items-baseline gap-2.5 opacity-80">
                    <span className="font-sans text-[22px] font-semibold">
                      {nonStriker.name}
                    </span>
                    <span className="font-scoreboard text-[24px] font-bold tabular-nums">
                      {nonStriker.runs}
                      <span className="ml-1 text-[19px] font-normal opacity-75">
                        ({nonStriker.balls})
                      </span>
                    </span>
                  </div>
                )}
              </div>

              {/* Bowler Figures */}
              <div className="flex items-baseline gap-3">
                <span className="font-display text-[17px] font-bold uppercase tracking-widest opacity-60">
                  BOWLER
                </span>
                {currentBowler ? (
                  <>
                    <span className="font-sans text-[22px] font-bold">
                      {currentBowler.name}
                    </span>
                    <span className="font-scoreboard text-[26px] font-extrabold tabular-nums">
                      {formatOvers(currentBowler.balls)}-
                      {currentBowler.runsConceded}-{currentBowler.wickets}
                    </span>
                  </>
                ) : (
                  <span className="text-[20px] opacity-60">—</span>
                )}
              </div>

              {/* Last 6 Balls Chips */}
              <div className="flex items-center gap-2">
                <span className="mr-1 font-display text-[16px] font-bold uppercase tracking-wider opacity-60">
                  THIS SPELL
                </span>
                {lastSixBalls.length === 0 ? (
                  <span className="text-[18px] italic opacity-60">
                    Waiting for ball...
                  </span>
                ) : (
                  lastSixBalls.map((ball) => (
                    <span
                      key={ball.id}
                      className={`inline-flex h-[34px] min-w-[38px] items-center justify-center rounded-full px-2 font-scoreboard text-[20px] leading-none tabular-nums ${getChipStyle(
                        ball,
                        isDarkTheme,
                      )}`}
                    >
                      {ball.chipLabel}
                    </span>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
