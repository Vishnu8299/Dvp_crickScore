import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  computeBallsLeft,
  computeMatchAwards,
  computeProjectedScore,
  computeRunsNeeded,
  formatNeedBannerText,
  formatOverlayName,
  formatOvers,
  formatRequiredRate,
  formatRunRate,
  formatWonByText,
  getOverlayOverSummary,
  getTeamColor,
  getTeamShortCode,
  isFreeHitDelivery,
  shiftHexColor,
  useOverlayMatch,
  useSponsors,
  type BallEvent,
  type Match,
  type Team,
} from '../data/api';

type MomentKind = 'FOUR' | 'SIX' | 'WICKET' | 'RUN OUT' | 'FREE HIT';

interface QueuedMoment {
  id: string;
  label: MomentKind;
}

function getPreviewBackgroundStyle(bgParam: string | null): CSSProperties {
  if (bgParam === 'green') {
    return { backgroundColor: '#00B140' };
  }
  if (bgParam === 'field') {
    return {
      backgroundColor: '#061A13',
      backgroundImage:
        'linear-gradient(180deg, rgba(5, 24, 18, 0.28) 0%, rgba(5, 24, 18, 0.55) 100%), url(/stadium-bg.jpg)',
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    };
  }
  return { backgroundColor: 'transparent' };
}

function getChipStyle(ball: BallEvent, isDark: boolean): string {
  if (ball.isWicket) {
    return 'bg-white text-ball-red ring-2 ring-ball-red font-extrabold';
  }
  if (
    ball.deliveryType === 'wide' ||
    ball.deliveryType === 'noball' ||
    ball.deliveryType === 'bye' ||
    ball.deliveryType === 'legbye' ||
    ball.extraType === 'wide' ||
    ball.extraType === 'noball' ||
    ball.extraType === 'bye' ||
    ball.extraType === 'legbye'
  ) {
    return isDark
      ? 'border-2 border-dashed border-straw bg-straw/15 text-straw font-bold'
      : 'border-2 border-dashed border-[#0B3D2E]/60 bg-straw/30 text-[#0B3D2E] font-bold';
  }
  if (ball.runsOffBat === 6 && !ball.overthrowRuns) {
    return 'bg-ball-red text-chalk font-extrabold';
  }
  if (ball.runsOffBat === 4 && !ball.overthrowRuns) {
    return 'bg-straw text-[#0B3D2E] font-extrabold';
  }
  if (ball.runsOffBat >= 1 || ball.totalRuns >= 1) {
    return isDark
      ? 'bg-chalk text-[#0B3D2E] font-bold'
      : 'bg-chalk text-[#0B3D2E] ring-1 ring-[#0B3D2E]/20 font-bold';
  }
  return isDark
    ? 'bg-white/15 text-chalk/80 font-semibold'
    : 'bg-[#0B3D2E]/10 text-[#0B3D2E]/75 font-semibold';
}

function getMomentBannerColors(label: MomentKind): string {
  switch (label) {
    case 'FOUR':
      return 'bg-straw text-[#0B3D2E] ring-4 ring-white/85';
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
    inn1?.bowlingTeamId ??
    (firstId === match.teamAId ? match.teamBId : match.teamAId);
  const secondName =
    inn1?.bowlingTeamName ??
    (firstId === match.teamAId ? match.teamBName : match.teamAName);
  const secondTeamObj = findTeam(secondId);
  const secondShort = getTeamShortCode(
    secondTeamObj?.name ?? secondName,
    secondTeamObj?.shortName ??
      inn2?.battingTeamShort ??
      inn1?.bowlingTeamShort ??
      (secondId === match.teamAId ? match.teamAShort : match.teamBShort),
  );
  const secondScore = inn2
    ? `${inn2.runs}/${inn2.wickets}`
    : match.status === 'upcoming'
      ? '—'
      : 'YTB';

  const battingId = activeInn?.battingTeamId;
  const battingTeamObj = battingId ? findTeam(battingId) : undefined;
  const battingColor = getTeamColor(battingTeamObj?.color);

  return {
    firstRow: {
      teamId: firstId,
      short: firstShort,
      score: firstScore,
      color: getTeamColor(firstTeamObj?.color),
      isBatting: match.status === 'live' && battingId === firstId,
    },
    secondRow: {
      teamId: secondId,
      short: secondShort,
      score: secondScore,
      color: getTeamColor(secondTeamObj?.color),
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
  const bgParam = searchParams.get('bg');
  const canvasBgStyle = getPreviewBackgroundStyle(bgParam);

  const { match, nextMatch, teams, notFound } = useOverlayMatch(matchId);
  const { sponsors } = useSponsors();
  const overlaySponsors =
    sponsors.length > 0
      ? sponsors.map((sp) => ({ name: sp.name, role: sp.label }))
      : [{ name: 'Vidya Sagar', role: 'Match Sponsor' }];

  const [scale, setScale] = useState(() =>
    typeof window !== 'undefined'
      ? Math.min(window.innerWidth / 1920, window.innerHeight / 1080)
      : 1,
  );
  const [sponsorIdx, setSponsorIdx] = useState(0);
  const [momentQueue, setMomentQueue] = useState<QueuedMoment[]>([]);

  const seenBallRef = useRef<{
    matchId: string | null;
    inningsNumber: number | null;
    ballId: string | null;
  }>({
    matchId: null,
    inningsNumber: null,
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
    if (!showSponsor || overlaySponsors.length <= 1) return;
    const timer = setInterval(() => {
      setSponsorIdx((prev) => (prev + 1) % overlaySponsors.length);
    }, 8000);
    return () => clearInterval(timer);
  }, [showSponsor, overlaySponsors.length]);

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
    const currentInnNum = activeInnings?.inningsNumber ?? null;

    if (
      seenBallRef.current.matchId !== match.id ||
      seenBallRef.current.inningsNumber !== currentInnNum
    ) {
      seenBallRef.current = {
        matchId: match.id,
        inningsNumber: currentInnNum,
        ballId: latestBall?.id ?? null,
      };
      setMomentQueue([]);
      return;
    }

    if (!latestBall) {
      seenBallRef.current = {
        matchId: match.id,
        inningsNumber: currentInnNum,
        ballId: null,
      };
      setMomentQueue([]);
      return;
    }

    if (seenBallRef.current.ballId === latestBall.id) return;
    seenBallRef.current = {
      matchId: match.id,
      inningsNumber: currentInnNum,
      ballId: latestBall.id,
    };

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
      setMomentQueue((prev) => [...prev, ...toQueue]);
    }
  }, [match, activeInnings?.inningsNumber, activeInnings?.isComplete, latestBall]);

  // Display each queued moment for 2.5 seconds
  const currentMoment = momentQueue[0] ?? null;
  useEffect(() => {
    if (!currentMoment) return;
    const timer = setTimeout(() => {
      setMomentQueue((prev) => prev.slice(1));
    }, 2500);
    return () => clearTimeout(timer);
  }, [currentMoment]);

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
  const dividerClass = isDarkTheme ? 'border-straw/20' : 'border-[#0B3D2E]/15';
  const sponsorNameColor = isDarkTheme ? 'text-straw' : 'text-ball-red';
  const strikerStatColor = isDarkTheme ? 'text-straw' : 'text-ball-red';

  const currentSponsor =
    overlaySponsors[sponsorIdx % overlaySponsors.length] ?? overlaySponsors[0];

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
      <div
        style={canvasBgStyle}
        className="fixed inset-0 flex items-center justify-center overflow-hidden"
      >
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
                DVPPL Cricket • Match {nextMatch.matchNumber}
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
                <span
                  className={`font-display text-[26px] font-extrabold uppercase tracking-wider ${sponsorNameColor}`}
                >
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
  const isUpcoming = match.status === 'upcoming' && !activeInn;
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
    const ballWord = ballsLeft === 1 ? 'BALL' : 'BALLS';
    rightPillText = `1ST INNINGS • ${ballsLeft} ${ballWord} LEFT`;
    rightPillSub = `OVERS ${formatOvers(activeInn.balls)}/${activeInn.maxOvers} • EXTRAS ${activeInn.extras.total}`;
  } else {
    const startFmt = new Date(match.startTime).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    });
    rightPillText = `STARTS ${startFmt.toUpperCase()}`;
    rightPillSub = `MATCH ${match.matchNumber} • ${match.stage.toUpperCase()}`;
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
  const bowlerEcon =
    currentBowler && currentBowler.balls > 0
      ? ((currentBowler.runsConceded * 6) / currentBowler.balls).toFixed(1)
      : '0.0';
  const overSummary = activeInn ? getOverlayOverSummary(activeInn) : null;
  const awards = isCompleted ? computeMatchAwards(match) : null;

  const nextIsFreeHit = Boolean(
    activeInn &&
      !activeInn.isComplete &&
      !isCompleted &&
      isFreeHitDelivery(latestBall ?? undefined),
  );
  const showPersistentFreeHit =
    nextIsFreeHit && currentMoment?.label !== 'FREE HIT';

  const statusPill = isCompleted
    ? { label: 'FINAL', cls: 'bg-straw text-[#0B3D2E]' }
    : isUpcoming
      ? { label: 'UPCOMING', cls: 'bg-[#0B3D2E] text-straw' }
      : { label: 'LIVE', cls: 'bg-ball-red text-chalk' };

  const centreTitle = formatOverlayName(
    isUpcoming
      ? `${firstRow.short} VS ${secondRow.short}`
      : activeInn?.battingTeamName ?? match.teamAName,
  );
  const scoreKey = activeInn
    ? `${match.id}-${activeInn.inningsNumber}-${activeInn.runs}-${activeInn.wickets}`
    : `${match.id}-upcoming`;
  const oversKey = activeInn
    ? `${match.id}-${activeInn.inningsNumber}-${activeInn.balls}`
    : `${match.id}-upcoming-ov`;

  return (
    <div
      style={canvasBgStyle}
      className="fixed inset-0 flex items-center justify-center overflow-hidden"
    >
      <div
        style={{
          width: 1920,
          height: 1080,
          transform: `scale(${scale})`,
          transformOrigin: 'center center',
        }}
        className="flex flex-col items-center justify-end px-[96px] pb-[54px]"
      >
        {/* Moment Pop-ups above the bar (transform + opacity only, 2.5s queued) */}
        <div className="mb-4 flex h-[68px] items-center justify-center">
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
              showPersistentFreeHit && (
                <div className="rounded-xl bg-straw px-6 py-1.5 font-display text-[24px] font-extrabold uppercase tracking-[0.18em] text-[#0B3D2E] shadow-lg ring-2 ring-white">
                  FREE HIT DELIVERY
                </div>
              )
            )}
          </AnimatePresence>
        </div>

        {/* Main Broadcast Pill Bar */}
        <div
          className={`w-full max-w-[1680px] overflow-hidden rounded-[28px] ${barSurface}`}
        >
          {/* Row 1: Logo | Team Rows | Centre Team Pill | Right Need/Result Pill | Sponsor */}
          <div className="flex items-stretch justify-between gap-4 px-5 py-3">
            {/* Left: Round Tournament Logo + Status */}
            <div className="flex items-center gap-4">
              <div className="relative flex shrink-0 flex-col items-center">
                <div className="h-[82px] w-[82px] overflow-hidden rounded-full bg-[#051812] p-1 shadow-md ring-2 ring-straw">
                  <img
                    src="/logo.webp"
                    alt="DVPPL Cricket"
                    className="h-full w-full rounded-full object-cover"
                  />
                </div>
                <span
                  className={`-mt-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-display text-[12px] font-extrabold uppercase tracking-widest shadow ring-2 ring-white ${statusPill.cls}`}
                >
                  {!isCompleted && !isUpcoming && (
                    <span className="h-1.5 w-1.5 rounded-full bg-chalk animate-pulse" />
                  )}
                  {statusPill.label}
                </span>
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
                        className="inline-block h-4 w-1.5 rounded-full"
                        style={{ backgroundColor: row.color }}
                      />
                      <span
                        className={`font-display text-[28px] font-extrabold uppercase leading-none tracking-wide ${
                          row.isBatting || isCompleted ? '' : 'opacity-70'
                        }`}
                      >
                        {row.short}
                      </span>
                    </div>
                    <span
                      className={`font-scoreboard text-[30px] font-extrabold leading-none tabular-nums ${
                        row.isBatting || isCompleted ? '' : 'opacity-75'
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
                className="flex w-full max-w-[600px] flex-col overflow-hidden rounded-2xl text-white shadow-lg ring-1 ring-black/15"
                style={{
                  backgroundImage: `linear-gradient(135deg, ${battingColor} 0%, ${darkerBattingColor} 100%)`,
                }}
              >
                <div className="flex items-baseline justify-between gap-5 px-6 py-2">
                  <span className="truncate font-display text-[28px] font-extrabold uppercase tracking-wide text-white">
                    {centreTitle}
                  </span>
                  {isUpcoming ? (
                    <span className="shrink-0 font-scoreboard text-[26px] font-extrabold uppercase tracking-wider text-straw">
                      MATCH {match.matchNumber}
                    </span>
                  ) : (
                    <div className="flex shrink-0 items-baseline gap-3">
                      <motion.span
                        key={scoreKey}
                        initial={{ opacity: 0.5, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.18, ease: 'easeOut' }}
                        className="font-scoreboard text-[44px] font-extrabold leading-none tracking-tight text-white tabular-nums"
                      >
                        {activeInn
                          ? `${activeInn.runs}-${activeInn.wickets}`
                          : '0-0'}
                      </motion.span>
                      <motion.span
                        key={oversKey}
                        initial={{ opacity: 0.65 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.18 }}
                        className="font-scoreboard text-[26px] font-bold leading-none text-straw tabular-nums"
                      >
                        {activeInn ? formatOvers(activeInn.balls) : '0.0'}
                      </motion.span>
                    </div>
                  )}
                </div>

                {/* Dark strip under centre pill */}
                <div className="flex items-center justify-center gap-6 bg-[#071510]/90 px-4 py-1 font-scoreboard text-[20px] font-bold uppercase tracking-wider text-chalk">
                  {isUpcoming ? (
                    <span>{match.stage} • DVPPL CRICKET</span>
                  ) : isSecondInnings && activeInn ? (
                    <>
                      <span>TARGET {activeInn.target}</span>
                      <span className="text-straw">CRR {crr}</span>
                    </>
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
                className={`flex min-w-[375px] flex-col items-center justify-center rounded-2xl px-6 py-2.5 text-center shadow-sm ${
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
                <span className="font-scoreboard text-[17px] font-bold uppercase tracking-widest opacity-85">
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
                    <span
                      className={`block font-display text-[30px] font-extrabold uppercase leading-tight tracking-wide ${sponsorNameColor}`}
                    >
                      {currentSponsor.name}
                    </span>
                  </motion.div>
                </AnimatePresence>
              </div>
            )}
          </div>

          {/* Optional Second Row (hidden with ?compact=1): Striker*, Non-Striker, Bowler, Current Over */}
          {!isCompact && activeInn && (
            <div
              className={`flex items-center justify-between gap-6 px-7 py-2.5 ${subRowSurface}`}
            >
              {isCompleted && awards ? (
                <>
                  <div className="flex items-center gap-6">
                    {awards.manOfTheMatch && (
                      <div className="flex items-baseline gap-2.5">
                        <span className="rounded-md bg-straw px-2 py-0.5 font-display text-[15px] font-extrabold uppercase tracking-wider text-[#0B3D2E]">
                          MAN OF THE MATCH
                        </span>
                        <span className="max-w-[240px] truncate font-sans text-[22px] font-bold">
                          {awards.manOfTheMatch.name}
                        </span>
                        <span
                          className={`font-scoreboard text-[22px] font-extrabold tabular-nums ${strikerStatColor}`}
                        >
                          {awards.manOfTheMatch.runs > 0
                            ? `${awards.manOfTheMatch.runs}(${awards.manOfTheMatch.balls})`
                            : ''}
                          {awards.manOfTheMatch.runs > 0 &&
                          awards.manOfTheMatch.wickets > 0
                            ? ' • '
                            : ''}
                          {awards.manOfTheMatch.wickets > 0
                            ? `${awards.manOfTheMatch.wickets}/${awards.manOfTheMatch.runsConceded}`
                            : ''}
                        </span>
                      </div>
                    )}
                    {awards.bestBowler && (
                      <div className="flex items-baseline gap-2 opacity-85">
                        <span className="font-display text-[16px] font-bold uppercase tracking-wider opacity-70">
                          BEST BOWL
                        </span>
                        <span className="max-w-[200px] truncate font-sans text-[20px] font-semibold">
                          {awards.bestBowler.name}
                        </span>
                        <span className="font-scoreboard text-[22px] font-bold tabular-nums">
                          {awards.bestBowler.wickets}/{awards.bestBowler.runsConceded}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-3 font-scoreboard text-[20px] font-bold uppercase tracking-wider opacity-80">
                    <span>DVPPL CRICKET</span>
                    <span>•</span>
                    <span>{match.stage}</span>
                  </div>
                </>
              ) : (
                <>
                  {/* Striker & Non-striker */}
                  <div className="flex items-center gap-7">
                    {striker ? (
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 shrink-0 rounded-full bg-ball-red" />
                        <span className="max-w-[220px] truncate font-sans text-[22px] font-bold">
                          {striker.name}*
                        </span>
                        <span
                          className={`font-scoreboard text-[26px] font-extrabold tabular-nums ${strikerStatColor}`}
                        >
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
                      <div className="flex items-baseline gap-2 opacity-80">
                        <span className="max-w-[210px] truncate font-sans text-[22px] font-semibold">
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
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-display text-[17px] font-bold uppercase tracking-widest opacity-60">
                      BOWLER
                    </span>
                    {currentBowler ? (
                      <>
                        <span className="max-w-[200px] truncate font-sans text-[22px] font-bold">
                          {currentBowler.name}
                        </span>
                        <span className="font-scoreboard text-[26px] font-extrabold tabular-nums">
                          {formatOvers(currentBowler.balls)}-
                          {currentBowler.runsConceded}-{currentBowler.wickets}
                        </span>
                        <span className="font-scoreboard text-[17px] font-bold opacity-70 tabular-nums">
                          ECON {bowlerEcon}
                        </span>
                      </>
                    ) : (
                      <span className="text-[20px] opacity-60">—</span>
                    )}
                  </div>

                  {/* Current Over Chips */}
                  <div className="flex items-center gap-2">
                    <span className="mr-1 font-display text-[17px] font-bold uppercase tracking-wider opacity-70">
                      OVER {overSummary?.overNumber ?? 1}
                      {overSummary && overSummary.balls.length > 0
                        ? ` (${overSummary.overRuns})`
                        : ''}
                    </span>
                    {!overSummary || overSummary.balls.length === 0 ? (
                      <span className="text-[18px] italic opacity-60">
                        Waiting for ball...
                      </span>
                    ) : (
                      overSummary.balls.map((ball) => (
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
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
