import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ErrorState } from '../components/ErrorState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { AwardsSpotlight } from '../components/MatchAwardsCard';
import { MatchCard } from '../components/MatchCard';
import { MatchScorecard } from '../components/MatchScorecard';
import { MatchSquadsSection } from '../components/MatchSquadsSection';
import { OversBreakdown } from '../components/OversBreakdown';
import { PartnerShowcase } from '../components/PartnerShowcase';
import { Scoreboard, type FlashEvent } from '../components/Scoreboard';
import { ShareScoreButton } from '../components/ShareScoreButton';
import { TeamBadge } from '../components/TeamBadge';
import { ViewCountBadge } from '../components/ViewCountBadge';
import {
  computeMatchAwards,
  formatOvers,
  formatPlayerDisplayName,
  formatRunRate,
  resolveMatchSeasonId,
  useLiveMatch,
  useMatches,
  usePlayerHistories,
  useSeasonData,
  useSeasons,
  useTeams,
  type Match,
  type Season,
  type Team,
} from '../data/api';

function formatCountdown(targetIso: string) {
  const diff = Math.max(0, new Date(targetIso).getTime() - Date.now());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds, isReady: diff === 0 };
}

function NextMatchCountdown({
  match,
  teams,
  season,
}: {
  match: Match;
  teams: Team[];
  season: Season | null;
}) {
  const [countdown, setCountdown] = useState(() =>
    formatCountdown(match.startTime),
  );

  useEffect(() => {
    setCountdown(formatCountdown(match.startTime));
    const timer = setInterval(() => {
      setCountdown(formatCountdown(match.startTime));
    }, 1000);
    return () => clearInterval(timer);
  }, [match.startTime]);

  const formattedDate = new Date(match.startTime).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const formattedTime = new Date(match.startTime).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  });

  const teamAInfo = teams.find((t) => t.id === match.teamAId);
  const teamBInfo = teams.find((t) => t.id === match.teamBId);

  const blocks = [
    { label: 'Days', value: countdown.days },
    { label: 'Hrs', value: countdown.hours },
    { label: 'Min', value: countdown.minutes },
    { label: 'Sec', value: countdown.seconds },
  ];

  return (
    <section className="stadium-hero-bg pitch-stripes shimmer-sweep relative overflow-hidden rounded-3xl border border-straw/40 p-4 text-chalk shadow-2xl sm:p-7">
      {/* Top Broadcast Tag Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 rounded-full border border-straw/40 bg-black/35 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-straw backdrop-blur-sm">
          <span className="h-2 w-2 rounded-full bg-straw animate-pulse" />
          {season ? `${season.name} (${season.year})` : 'DVPPL Cricket'} • Up Next
        </span>
        <span className="rounded-full bg-straw px-3 py-1 font-display text-xs font-extrabold uppercase tracking-wider text-deep-green shadow-sm">
          Match {match.matchNumber}
          {match.group ? ` • Group ${match.group}` : ''} • {match.stage}
        </span>
      </div>

      {/* Epic Head-to-Head Showdown Box */}
      <div className="mt-4 grid items-center gap-3 rounded-2xl border border-straw/25 bg-black/35 p-3.5 backdrop-blur-md sm:grid-cols-[1fr_auto_1fr] sm:gap-5 sm:p-5">
        <Link
          to={`/teams/${match.teamAId}`}
          className="group flex items-center gap-3 rounded-xl p-1.5 transition-colors hover:bg-white/5"
        >
          <TeamBadge
            shortName={match.teamAShort}
            name={match.teamAName}
            size="lg"
            tone="gold"
          />
          <div className="min-w-0 flex-1">
            <p className="font-display text-xl font-extrabold uppercase leading-tight tracking-wide text-chalk break-words group-hover:text-straw sm:text-3xl">
              {match.teamAName}
            </p>
            <p className="text-xs font-semibold text-chalk/70">
              {teamAInfo?.village ?? 'Home Challenger'}
            </p>
          </div>
        </Link>

        <div className="flex items-center justify-center gap-2 sm:flex-col">
          <span className="h-px flex-1 bg-straw/25 sm:hidden" />
          <span className="rounded-full bg-gradient-to-br from-ball-red to-[#8f181d] px-3.5 py-1 font-display text-sm font-extrabold uppercase tracking-[0.2em] text-chalk ring-1 ring-straw/40 shadow-md">
            VS
          </span>
          <span className="h-px flex-1 bg-straw/25 sm:hidden" />
        </div>

        <Link
          to={`/teams/${match.teamBId}`}
          className="group flex items-center gap-3 rounded-xl p-1.5 transition-colors hover:bg-white/5 sm:flex-row-reverse sm:text-right"
        >
          <TeamBadge
            shortName={match.teamBShort}
            name={match.teamBName}
            size="lg"
            tone="green"
          />
          <div className="min-w-0 flex-1">
            <p className="font-display text-xl font-extrabold uppercase leading-tight tracking-wide text-chalk break-words group-hover:text-straw sm:text-3xl">
              {match.teamBName}
            </p>
            <p className="text-xs font-semibold text-chalk/70">
              {teamBInfo?.village ?? 'Away Challenger'}
            </p>
          </div>
        </Link>
      </div>

      {/* Countdown + Kickoff Meta */}
      <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex-1">
          {countdown.isReady ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ball-red/50 bg-ball-red/20 px-4 py-3.5 backdrop-blur-sm">
              <div className="flex items-center gap-2.5">
                <span
                  className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-ball-red animate-pulse"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-display text-lg font-extrabold uppercase tracking-wider text-straw">
                    Starting Soon • Waiting for Toss
                  </p>
                  <p className="text-xs text-chalk/80">
                    Match time has arrived. Live ball-by-ball updates start at the toss.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2 sm:max-w-lg sm:gap-3">
              {blocks.map((block) => (
                <div
                  key={block.label}
                  className="flex flex-col items-center rounded-2xl border border-straw/30 bg-[#04140E]/85 py-3 shadow-inner backdrop-blur-sm sm:py-3.5"
                >
                  <span className="font-scoreboard text-3xl font-extrabold leading-none text-straw sm:text-4xl">
                    {String(block.value).padStart(2, '0')}
                  </span>
                  <span className="mt-1 text-[10px] font-bold uppercase tracking-widest text-chalk/65">
                    {block.label}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center lg:flex-col lg:items-end">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-chalk/85">
            <span className="rounded-lg border border-white/15 bg-black/35 px-2.5 py-1 font-scoreboard text-straw">
              {formattedDate} • {formattedTime}
            </span>
            <span className="rounded-lg border border-white/15 bg-black/35 px-2.5 py-1 text-chalk/85">
              {match.venue}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/matches/${match.id}`}
              className="inline-flex min-h-[38px] items-center rounded-xl bg-straw px-3.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-deep-green shadow-sm transition-opacity hover:opacity-90"
            >
              Match Info &amp; Squads →
            </Link>
            <Link
              to="/schedule"
              className="inline-flex min-h-[38px] items-center rounded-xl border border-straw/40 bg-black/35 px-3.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-straw backdrop-blur-sm transition-colors hover:bg-straw/15"
            >
              Schedule
            </Link>
            <Link
              to="/tournament"
              className="inline-flex min-h-[38px] items-center rounded-xl border border-white/20 bg-black/30 px-3.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-chalk backdrop-blur-sm transition-colors hover:border-straw/40"
            >
              Tournament
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function MatchResultBlock({ match }: { match: Match }) {
  const awards = computeMatchAwards(match);

  return (
    <section className="stadium-hero-bg pitch-stripes overflow-hidden rounded-3xl border border-straw/40 p-5 text-chalk shadow-xl sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 rounded-full bg-straw px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-deep-green">
          Match Result
        </span>
        <span className="text-xs font-semibold text-chalk/75">
          Match {match.matchNumber}
          {match.group ? ` • Group ${match.group}` : ''} • {match.stage}
        </span>
      </div>

      <h1 className="mt-3 font-display text-3xl font-extrabold uppercase tracking-wide text-straw sm:text-4xl">
        {match.result ?? 'Match Completed'}
      </h1>
      <p className="mt-1 text-xs font-semibold text-chalk/80">
        {match.teamAName} vs {match.teamBName}
        {match.tossWinner
          ? ` • Toss: ${match.tossWinner} won & chose to ${match.tossDecision === 'bowl' ? 'bowl' : 'bat'}`
          : ''}
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {match.innings.map((inn) => {
          const isWinner = match.winnerTeamId === inn.battingTeamId;
          return (
            <div
              key={inn.inningsNumber}
              className={`flex items-center justify-between rounded-2xl border px-4 py-3.5 ${
                isWinner
                  ? 'border-straw/50 bg-straw/15'
                  : 'border-chalk/15 bg-black/20'
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <TeamBadge
                  shortName={inn.battingTeamShort}
                  name={inn.battingTeamName}
                  size="sm"
                  tone={isWinner ? 'gold' : 'ghost'}
                />
                <div className="min-w-0">
                  <p className="truncate font-display text-lg font-extrabold uppercase tracking-wide text-chalk">
                    {inn.battingTeamName}
                  </p>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-chalk/70">
                    {inn.inningsNumber === 1 ? '1st Innings' : '2nd Innings'}
                  </p>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-scoreboard text-2xl font-extrabold text-chalk">
                  {inn.runs}/{inn.wickets}
                </p>
                <p className="font-scoreboard text-xs font-semibold text-straw">
                  ({formatOvers(inn.balls)} ov)
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <AwardsSpotlight
        title="Match Honours"
        subtitle="Official Match Awards"
        mvpLabel="Man of the Match"
        mvp={awards.manOfTheMatch}
        bestBatter={awards.bestBatter}
        bestBowler={awards.bestBowler}
        variant="hero"
      />

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <ViewCountBadge matchId={match.id} variant="hero" />
          <ShareScoreButton match={match} variant="hero" />
        </div>
        <Link
          to={`/matches/${match.id}`}
          className="inline-flex items-center gap-1.5 rounded-xl bg-straw px-4 py-2 font-display text-sm font-extrabold uppercase tracking-wider text-deep-green transition-opacity hover:opacity-90"
        >
          View Full Scorecard →
        </Link>
      </div>
    </section>
  );
}

function CompletedMatchScoreboardsSection({
  completedMatches,
  selectedId,
  onSelect,
}: {
  completedMatches: Match[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  if (completedMatches.length === 0) return null;
  const activeCompleted =
    completedMatches.find((m) => m.id === selectedId) ?? completedMatches[0];

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-ball-red dark:text-straw">
            Completed Match Scorecards
          </p>
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk sm:text-3xl">
            Match {activeCompleted.matchNumber}: {activeCompleted.teamAShort}{' '}
            vs {activeCompleted.teamBShort}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ViewCountBadge matchId={activeCompleted.id} variant="surface" />
          <ShareScoreButton match={activeCompleted} variant="surface" />
          <Link
            to={`/matches/${activeCompleted.id}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-deep-green/20 bg-white px-3.5 py-2 font-display text-xs font-extrabold uppercase tracking-wider text-deep-green shadow-sm transition-colors hover:border-deep-green/40 hover:text-ball-red dark:border-straw/25 dark:bg-[#0B2D22] dark:text-straw dark:hover:border-straw"
          >
            Match Awards &amp; Totals →
          </Link>
        </div>
      </div>

      {completedMatches.length > 1 && (
        <div
          className="flex flex-wrap items-center gap-2"
          role="tablist"
          aria-label="Select completed match scorecard"
        >
          {completedMatches.map((m) => {
            const isSelected = m.id === activeCompleted.id;
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSelect(m.id)}
                className={`rounded-full px-3.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                  isSelected
                    ? 'bg-deep-green text-straw shadow-sm dark:bg-straw dark:text-deep-green'
                    : 'border border-deep-green/20 bg-white text-deep-green/80 hover:border-deep-green/40 dark:border-straw/25 dark:bg-[#0B2D22] dark:text-chalk/80 dark:hover:border-straw/50'
                }`}
              >
                M{m.matchNumber}: {m.teamAShort} vs {m.teamBShort}
              </button>
            );
          })}
        </div>
      )}

      <MatchScorecard
        match={activeCompleted}
        statusNote={activeCompleted.result ?? 'Completed Match'}
      />
    </section>
  );
}

export function LivePage() {
  const { matches } = useMatches();
  const { teams } = useTeams();
  const { seasons } = useSeasons();
  const { histories } = usePlayerHistories();
  const prefersReducedMotion = useReducedMotion();
  const { liveMatch, lastCompletedMatch, nextMatch, loading, error } =
    useLiveMatch();
  const { season: activeSeason, stats: tournamentStats } = useSeasonData();
  const [flash, setFlash] = useState<FlashEvent | null>(null);
  const [liveTab, setLiveTab] = useState<
    'live' | 'scorecard' | 'overs' | 'squads'
  >('live');
  const [selectedCompletedId, setSelectedCompletedId] = useState<string | null>(
    null,
  );
  const lastSeenBallIdRef = useRef<string | null>(null);
  const lastFlashedSignatureRef = useRef<string | null>(null);

  const completedMatches = useMemo(
    () =>
      matches
        .filter((m) => m.status === 'completed')
        .sort((a, b) => b.matchNumber - a.matchNumber),
    [matches],
  );

  const upcomingMatches = useMemo(
    () =>
      matches
        .filter((m) => m.status === 'upcoming')
        .sort(
          (a, b) =>
            new Date(a.startTime).getTime() - new Date(b.startTime).getTime() ||
            a.matchNumber - b.matchNumber,
        ),
    [matches],
  );

  const heroCompletedMatch = lastCompletedMatch ?? completedMatches[0] ?? null;

  const activeInnings = liveMatch
    ? liveMatch.innings[liveMatch.currentInningsIndex]
    : null;
  const latestBall =
    activeInnings && activeInnings.recentBalls.length > 0
      ? activeInnings.recentBalls[activeInnings.recentBalls.length - 1]
      : null;

  useEffect(() => {
    if (!latestBall) {
      lastSeenBallIdRef.current = null;
      lastFlashedSignatureRef.current = null;
      setFlash(null);
      return;
    }

    const ballSignature = `${latestBall.overLabel}|${latestBall.chipLabel}|${latestBall.totalRuns}|${latestBall.isWicket}`;

    if (lastSeenBallIdRef.current === null) {
      lastSeenBallIdRef.current = latestBall.id;
      lastFlashedSignatureRef.current = ballSignature;
      return;
    }

    if (lastSeenBallIdRef.current === latestBall.id) {
      return;
    }
    lastSeenBallIdRef.current = latestBall.id;

    // Skip duplicate flash when server response confirms an already-flashed optimistic delivery
    if (lastFlashedSignatureRef.current === ballSignature) {
      return;
    }
    lastFlashedSignatureRef.current = ballSignature;

    let nextFlash: FlashEvent | null = null;
    if (latestBall.isWicket) {
      nextFlash = {
        id: latestBall.id,
        label: latestBall.wicketType === 'runout' ? 'RUN OUT!' : 'WICKET!',
        tone: 'wicket',
      };
    } else if (latestBall.runsOffBat === 6 && !latestBall.overthrowRuns) {
      nextFlash = { id: latestBall.id, label: 'SIX!', tone: 'six' };
    } else if (latestBall.runsOffBat === 4 && !latestBall.overthrowRuns) {
      nextFlash = { id: latestBall.id, label: 'FOUR!', tone: 'four' };
    }

    if (nextFlash) {
      setFlash(nextFlash);
    }
  }, [latestBall]);

  // Independent 2.5s auto-dismiss timer so subsequent balls never cancel hiding FOUR!/SIX!/WICKET!
  useEffect(() => {
    if (!flash) return;
    const flashId = flash.id;
    const timeout = setTimeout(() => {
      setFlash((current) => (current?.id === flashId ? null : current));
    }, 2500);
    return () => clearTimeout(timeout);
  }, [flash]);

  if (loading) {
    return <LoadingSkeleton lines={4} />;
  }

  if (error) {
    return <ErrorState message={error} />;
  }

  if (!liveMatch || !activeInnings) {
    const idleSelectedCompleted =
      completedMatches.find((m) => m.id === selectedCompletedId) ??
      heroCompletedMatch;

    const additionalUpcoming = nextMatch
      ? upcomingMatches.filter((m) => m.id !== nextMatch.id).slice(0, 4)
      : upcomingMatches.slice(0, 4);

    return (
      <div className="space-y-6">
        {idleSelectedCompleted ? (
          <MatchResultBlock match={idleSelectedCompleted} />
        ) : nextMatch ? (
          <NextMatchCountdown
            match={nextMatch}
            teams={teams}
            season={activeSeason}
          />
        ) : (
          <section className="stadium-hero-bg pitch-stripes relative overflow-hidden rounded-3xl border border-straw/40 p-6 text-chalk shadow-2xl sm:p-8">
            <span className="inline-flex items-center gap-2 rounded-full border border-straw/40 bg-black/35 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-straw">
              <span className="h-2 w-2 rounded-full bg-straw animate-pulse" />
              {activeSeason
                ? `DVPPL ${activeSeason.name} (${activeSeason.year})`
                : 'DVPPL Cricket T10'}
            </span>
            <h1 className="mt-3 font-display text-3xl font-extrabold uppercase tracking-wide text-chalk sm:text-5xl">
              Live Match Center
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-chalk/80">
              Fixtures and live ball-by-ball scores will appear right here as soon as tournament officials schedule the next clash.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <Link
                to="/schedule"
                className="inline-flex min-h-[40px] items-center rounded-xl bg-straw px-4 py-2 font-display text-sm font-extrabold uppercase tracking-wider text-deep-green shadow-sm transition-opacity hover:opacity-90"
              >
                View Schedule →
              </Link>
              <Link
                to="/tournament"
                className="inline-flex min-h-[40px] items-center rounded-xl border border-straw/35 bg-black/35 px-4 py-2 font-display text-sm font-extrabold uppercase tracking-wider text-straw backdrop-blur-sm transition-colors hover:bg-straw/15"
              >
                Tournament Hub
              </Link>
              <Link
                to="/teams"
                className="inline-flex min-h-[40px] items-center rounded-xl border border-white/20 bg-black/30 px-4 py-2 font-display text-sm font-extrabold uppercase tracking-wider text-chalk backdrop-blur-sm transition-colors hover:border-straw/40"
              >
                Squads ({teams.length})
              </Link>
            </div>
          </section>
        )}

        {idleSelectedCompleted && nextMatch && (
          <NextMatchCountdown
            match={nextMatch}
            teams={teams}
            season={activeSeason}
          />
        )}

        {additionalUpcoming.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-deep-green/15 bg-white/90 px-4 py-2.5 shadow-sm backdrop-blur-md dark:border-straw/25 dark:bg-[#072017]/90">
              <div className="flex items-center gap-2">
                <span
                  className="h-5 w-1 rounded-full bg-straw"
                  aria-hidden="true"
                />
                <h2 className="font-display text-lg font-extrabold uppercase tracking-wider text-deep-green dark:text-chalk sm:text-xl">
                  Upcoming Matchdays
                </h2>
              </div>
              <Link
                to="/schedule"
                className="font-display text-xs font-extrabold uppercase tracking-wider text-ball-red hover:underline dark:text-straw"
              >
                All {upcomingMatches.length} Fixtures →
              </Link>
            </div>
            <div className="grid gap-3.5 md:grid-cols-2">
              {additionalUpcoming.map((m, idx) => (
                <motion.div
                  key={m.id}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0.05 }
                      : { duration: 0.18, delay: Math.min(idx * 0.04, 0.16) }
                  }
                >
                  <MatchCard
                    match={m}
                    seasonLabel={
                      seasons.length > 1
                        ? seasons.find(
                            (s) => s.id === resolveMatchSeasonId(m, seasons),
                          )?.name
                        : undefined
                    }
                  />
                </motion.div>
              ))}
            </div>
          </section>
        )}

        <PartnerShowcase title="Tournament Partners" />

        {teams.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-deep-green/15 bg-white/90 px-4 py-2.5 shadow-sm backdrop-blur-md dark:border-straw/25 dark:bg-[#072017]/90">
              <div className="flex items-center gap-2">
                <span
                  className="h-5 w-1 rounded-full bg-ball-red dark:bg-straw"
                  aria-hidden="true"
                />
                <h2 className="font-display text-lg font-extrabold uppercase tracking-wider text-deep-green dark:text-chalk sm:text-xl">
                  Competing Squads
                </h2>
              </div>
              <Link
                to="/teams"
                className="font-display text-xs font-extrabold uppercase tracking-wider text-ball-red hover:underline dark:text-straw"
              >
                All {teams.length} Teams →
              </Link>
            </div>

            <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:grid sm:grid-cols-2 sm:overflow-visible lg:grid-cols-3">
              {teams.map((team) => {
                const captain = team.players.find((p) => p.isCaptain);
                return (
                  <Link
                    key={team.id}
                    to={`/teams/${team.id}`}
                    className="group min-w-[235px] snap-start overflow-hidden rounded-2xl border border-deep-green/15 bg-white/95 shadow-sm backdrop-blur-md transition-all hover:-translate-y-0.5 hover:border-straw/60 dark:border-straw/25 dark:bg-[#072017]/95 sm:min-w-0"
                  >
                    <div
                      className="h-1.5 w-full"
                      style={{ backgroundColor: team.color || '#0B3D2E' }}
                    />
                    <div className="flex items-center justify-between gap-3 p-3.5">
                      <div className="flex min-w-0 items-center gap-3">
                        <TeamBadge
                          shortName={team.shortName}
                          name={team.name}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-display text-lg font-extrabold uppercase tracking-wide text-deep-green group-hover:text-ball-red dark:text-chalk dark:group-hover:text-straw">
                            {team.name}
                          </p>
                          <p className="truncate text-[11px] font-semibold text-deep-green/65 dark:text-chalk/65">
                            {team.village}
                            {captain ? ` • C: ${captain.name}` : ''}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-lg border border-deep-green/15 bg-deep-green/5 px-2 py-1 font-scoreboard text-xs font-bold text-deep-green dark:border-straw/25 dark:bg-black/30 dark:text-straw">
                        {team.players.length}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        <CompletedMatchScoreboardsSection
          completedMatches={completedMatches}
          selectedId={selectedCompletedId}
          onSelect={setSelectedCompletedId}
        />

        <AwardsSpotlight
          title="Tournament Leaders"
          subtitle={
            activeSeason
              ? `DVPPL ${activeSeason.name} (${activeSeason.year})`
              : 'DVPPL Cricket Overall'
          }
          mvpLabel="Man of the Tournament"
          mvp={tournamentStats.awards.manOfTheTournament}
          bestBatter={tournamentStats.awards.bestBatter}
          bestBowler={tournamentStats.awards.bestBowler}
        />
      </div>
    );
  }

  const activeBatters = activeInnings.batters.filter((b) => !b.isOut);
  const dismissedBatters = activeInnings.batters.filter((b) => b.isOut);
  const orderedBatters = [...activeBatters, ...dismissedBatters];
  const commentaryList = [...activeInnings.recentBalls].reverse();
  const liveAwards = computeMatchAwards(liveMatch);

  return (
    <div className="space-y-5">
      {/* Broadcast Scoreboard Hero */}
      <Scoreboard match={liveMatch} innings={activeInnings} flash={flash} />

      {/* Tournament Partners & Moving Ad Showcase */}
      <PartnerShowcase title="Tournament Partners" />

      {/* Live / Full Scorecard / Overs / Squads & Info Switcher */}
      <div
        className="grid grid-cols-2 gap-1 rounded-2xl border border-deep-green/15 bg-white p-1 shadow-sm dark:border-straw/20 dark:bg-[#0B2D22] sm:flex sm:items-center"
        role="tablist"
        aria-label="Live match view mode"
      >
        <button
          type="button"
          role="tab"
          aria-selected={liveTab === 'live'}
          onClick={() => setLiveTab('live')}
          className={`flex-1 rounded-xl px-3 py-2 font-display text-xs font-extrabold uppercase tracking-wider transition-colors sm:px-4 sm:text-sm ${
            liveTab === 'live'
              ? 'bg-deep-green text-straw shadow-sm dark:bg-straw dark:text-deep-green'
              : 'text-deep-green/75 hover:text-deep-green dark:text-chalk/75 dark:hover:text-straw'
          }`}
        >
          Live
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={liveTab === 'scorecard'}
          onClick={() => setLiveTab('scorecard')}
          className={`flex-1 rounded-xl px-3 py-2 font-display text-xs font-extrabold uppercase tracking-wider transition-colors sm:px-4 sm:text-sm ${
            liveTab === 'scorecard'
              ? 'bg-deep-green text-straw shadow-sm dark:bg-straw dark:text-deep-green'
              : 'text-deep-green/75 hover:text-deep-green dark:text-chalk/75 dark:hover:text-straw'
          }`}
        >
          Scorecard ({liveMatch.innings.length} Inn)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={liveTab === 'overs'}
          onClick={() => setLiveTab('overs')}
          className={`flex-1 rounded-xl px-3 py-2 font-display text-xs font-extrabold uppercase tracking-wider transition-colors sm:px-4 sm:text-sm ${
            liveTab === 'overs'
              ? 'bg-deep-green text-straw shadow-sm dark:bg-straw dark:text-deep-green'
              : 'text-deep-green/75 hover:text-deep-green dark:text-chalk/75 dark:hover:text-straw'
          }`}
        >
          Overs
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={liveTab === 'squads'}
          onClick={() => setLiveTab('squads')}
          className={`flex-1 rounded-xl px-3 py-2 font-display text-xs font-extrabold uppercase tracking-wider transition-colors sm:px-4 sm:text-sm ${
            liveTab === 'squads'
              ? 'bg-deep-green text-straw shadow-sm dark:bg-straw dark:text-deep-green'
              : 'text-deep-green/75 hover:text-deep-green dark:text-chalk/75 dark:hover:text-straw'
          }`}
        >
          Squads &amp; Info
        </button>
      </div>

      {liveTab === 'overs' ? (
        <OversBreakdown inningsList={liveMatch.innings} />
      ) : liveTab === 'scorecard' ? (
        <MatchScorecard
          match={liveMatch}
          statusNote={
            activeInnings.inningsNumber === 2 && activeInnings.target
              ? `${activeInnings.battingTeamName} need ${Math.max(0, activeInnings.target - activeInnings.runs)} runs from ${Math.max(0, activeInnings.maxOvers * 6 - activeInnings.balls)} balls`
              : `${activeInnings.battingTeamName} batting — ${activeInnings.runs}/${activeInnings.wickets} (${formatOvers(activeInnings.balls)} ov)`
          }
        />
      ) : liveTab === 'squads' ? (
        <MatchSquadsSection
          match={liveMatch}
          teams={teams}
          seasons={seasons}
          histories={histories}
        />
      ) : (
        /* Batters, Bowlers & Ball-by-Ball Commentary */
        <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          {/* Batting Statistics Table */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, delay: 0.05 }}
            className="overflow-hidden rounded-2xl border border-deep-green/15 bg-white shadow-sm dark:border-straw/20 dark:bg-[#0B2D22]"
          >
            <div className="flex items-center justify-between border-b border-deep-green/10 px-4 py-3 dark:border-straw/15">
              <div className="flex items-center gap-2">
                <TeamBadge
                  shortName={activeInnings.battingTeamShort}
                  size="xs"
                />
                <h2 className="font-display text-xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                  Batting — {activeInnings.battingTeamShort}
                </h2>
              </div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-deep-green/60 dark:text-straw/75">
                * Striker
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-deep-green/5 text-[11px] uppercase tracking-wider text-deep-green/70 dark:bg-black/25 dark:text-straw/80">
                  <tr>
                    <th className="px-3 py-2.5 font-bold sm:px-4">Batter</th>
                    <th className="px-1.5 py-2.5 text-right font-bold sm:px-2.5">R</th>
                    <th className="px-1.5 py-2.5 text-right font-bold sm:px-2.5">B</th>
                    <th className="px-1.5 py-2.5 text-right font-bold sm:px-2.5">4s</th>
                    <th className="px-1.5 py-2.5 text-right font-bold sm:px-2.5">6s</th>
                    <th className="px-3 py-2.5 text-right font-bold sm:px-4">SR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-deep-green/10 dark:divide-straw/10">
                  {orderedBatters.map((batter) => {
                    const isStriker =
                      !batter.isOut &&
                      batter.playerId === activeInnings.strikerId;
                    const isNonStriker =
                      !batter.isOut &&
                      batter.playerId === activeInnings.nonStrikerId;
                    const strikeRate =
                      batter.balls > 0
                        ? ((batter.runs / batter.balls) * 100).toFixed(1)
                        : '0.0';

                    return (
                      <tr
                        key={batter.playerId}
                        className={
                          isStriker
                            ? 'bg-straw/20 dark:bg-straw/10'
                            : batter.isOut
                              ? 'opacity-70'
                              : ''
                        }
                      >
                        <td className="px-3 py-3 sm:px-4">
                          <div className="flex flex-wrap items-center gap-1.5 font-semibold text-deep-green dark:text-chalk">
                            {isStriker && (
                              <span
                                className="inline-block h-2 w-2 shrink-0 rounded-full bg-ball-red"
                                aria-hidden="true"
                              />
                            )}
                            <Link
                              to={`/players/${batter.playerId}`}
                              className="transition-colors hover:text-ball-red dark:hover:text-straw"
                            >
                              {formatPlayerDisplayName(
                                batter.playerId,
                                batter.name,
                                teams,
                              )}
                              {isStriker ? ' *' : ''}
                            </Link>
                            {isNonStriker && (
                              <span className="rounded bg-deep-green/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-deep-green/65 dark:bg-white/10 dark:text-chalk/65">
                                Not out
                              </span>
                            )}
                          </div>
                          {batter.isOut && batter.dismissal && (
                            <p
                              className={`mt-0.5 text-xs ${
                                batter.dismissal === 'run out'
                                  ? 'font-bold uppercase tracking-wide text-ball-red dark:text-straw'
                                  : 'text-deep-green/65 dark:text-chalk/65'
                              }`}
                            >
                              {batter.dismissal}
                            </p>
                          )}
                        </td>
                        <td className="px-1.5 py-3 text-right font-scoreboard text-lg font-extrabold text-deep-green dark:text-chalk sm:px-2.5">
                          {batter.runs}
                        </td>
                        <td className="px-1.5 py-3 text-right font-scoreboard text-base text-deep-green/80 dark:text-chalk/80 sm:px-2.5">
                          {batter.balls}
                        </td>
                        <td className="px-1.5 py-3 text-right font-scoreboard text-base text-deep-green/80 dark:text-chalk/80 sm:px-2.5">
                          {batter.fours}
                        </td>
                        <td className="px-1.5 py-3 text-right font-scoreboard text-base text-deep-green/80 dark:text-chalk/80 sm:px-2.5">
                          {batter.sixes}
                        </td>
                        <td className="px-3 py-3 text-right font-scoreboard text-base text-deep-green/80 dark:text-chalk/80 sm:px-4">
                          {strikeRate}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </motion.section>

          {/* Bowling Statistics Table */}
          {activeInnings.bowlers.length > 0 && (
            <motion.section
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: 0.1 }}
              className="overflow-hidden rounded-2xl border border-deep-green/15 bg-white shadow-sm dark:border-straw/20 dark:bg-[#0B2D22]"
            >
              <div className="flex items-center justify-between border-b border-deep-green/10 px-4 py-3 dark:border-straw/15">
                <div className="flex items-center gap-2">
                  <TeamBadge
                    shortName={activeInnings.bowlingTeamShort}
                    size="xs"
                    tone="red"
                  />
                  <h2 className="font-display text-xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                    Bowling — {activeInnings.bowlingTeamShort}
                  </h2>
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-deep-green/60 dark:text-straw/75">
                  Max 2 Ov
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-deep-green/5 text-[11px] uppercase tracking-wider text-deep-green/70 dark:bg-black/25 dark:text-straw/80">
                    <tr>
                      <th className="px-3 py-2.5 font-bold sm:px-4">Bowler</th>
                      <th className="px-1.5 py-2.5 text-right font-bold sm:px-2.5">O</th>
                      <th className="px-1.5 py-2.5 text-right font-bold sm:px-2.5">M</th>
                      <th className="px-1.5 py-2.5 text-right font-bold sm:px-2.5">R</th>
                      <th className="px-1.5 py-2.5 text-right font-bold sm:px-2.5">W</th>
                      <th className="px-3 py-2.5 text-right font-bold sm:px-4">
                        Econ
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-deep-green/10 dark:divide-straw/10">
                    {activeInnings.bowlers.map((bowler) => {
                      const isCurrent =
                        bowler.playerId === activeInnings.currentBowlerId;
                      return (
                        <tr
                          key={bowler.playerId}
                          className={
                            isCurrent ? 'bg-straw/20 dark:bg-straw/10' : ''
                          }
                        >
                          <td className="px-3 py-3 font-semibold text-deep-green dark:text-chalk sm:px-4">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {isCurrent && (
                                <span
                                  className="inline-block h-2 w-2 shrink-0 rounded-full bg-ball-red"
                                  aria-hidden="true"
                                />
                              )}
                              <Link
                                to={`/players/${bowler.playerId}`}
                                className="transition-colors hover:text-ball-red dark:hover:text-straw"
                              >
                                {formatPlayerDisplayName(
                                  bowler.playerId,
                                  bowler.name,
                                  teams,
                                )}
                              </Link>
                              {isCurrent && (
                                <span className="rounded bg-ball-red/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ball-red dark:bg-ball-red/25 dark:text-straw">
                                  Bowling
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-1.5 py-3 text-right font-scoreboard text-base font-bold text-deep-green/85 dark:text-chalk/85 sm:px-2.5">
                            {formatOvers(bowler.balls)}
                          </td>
                          <td className="px-1.5 py-3 text-right font-scoreboard text-base text-deep-green/80 dark:text-chalk/80 sm:px-2.5">
                            {bowler.maidens}
                          </td>
                          <td className="px-1.5 py-3 text-right font-scoreboard text-base text-deep-green/80 dark:text-chalk/80 sm:px-2.5">
                            {bowler.runsConceded}
                          </td>
                          <td className="px-1.5 py-3 text-right font-scoreboard text-lg font-extrabold text-ball-red dark:text-straw sm:px-2.5">
                            {bowler.wickets}
                          </td>
                          <td className="px-3 py-3 text-right font-scoreboard text-base text-deep-green/80 dark:text-chalk/80 sm:px-4">
                            {formatRunRate(bowler.runsConceded, bowler.balls)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </motion.section>
          )}
        </div>

        {/* Ball-by-Ball Commentary */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.14 }}
          className="flex flex-col overflow-hidden rounded-2xl border border-deep-green/15 bg-white shadow-sm dark:border-straw/20 dark:bg-[#0B2D22] lg:col-span-5"
        >
          <div className="flex items-center justify-between border-b border-deep-green/10 px-4 py-3 dark:border-straw/15">
            <h2 className="font-display text-xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
              Ball-by-Ball Commentary
            </h2>
            <span className="font-scoreboard text-xs font-bold uppercase tracking-wider text-deep-green/60 dark:text-straw/75">
              {commentaryList.length} balls
            </span>
          </div>

          {commentaryList.length === 0 ? (
            <div className="p-6 text-center text-sm text-deep-green/65 dark:text-chalk/65">
              Waiting for the first delivery of this innings.
            </div>
          ) : (
            <ul className="max-h-[30rem] divide-y divide-deep-green/10 overflow-y-auto dark:divide-straw/10">
              <AnimatePresence initial={false}>
                {commentaryList.map((ball, idx) => (
                  <motion.li
                    key={ball.id}
                    layout
                    initial={{ opacity: 0, x: -12, backgroundColor: 'rgba(233, 196, 106, 0.22)' }}
                    animate={{
                      opacity: 1,
                      x: 0,
                      backgroundColor: 'rgba(0, 0, 0, 0)',
                    }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.25, ease: 'easeOut' }}
                    className={`flex items-start gap-3 px-4 py-3 text-sm ${
                      idx === 0 ? 'bg-straw/10 dark:bg-straw/[0.06]' : ''
                    }`}
                  >
                  <span className="mt-0.5 w-9 shrink-0 font-scoreboard text-base font-bold text-deep-green/70 dark:text-straw">
                    {ball.overLabel}
                  </span>
                  <span
                    className={`mt-0.5 inline-flex h-6 min-w-[1.85rem] shrink-0 items-center justify-center rounded-full px-1.5 font-scoreboard text-xs ${
                      ball.isWicket
                        ? 'bg-ball-red font-extrabold text-chalk'
                        : ball.runsOffBat === 6 && !ball.overthrowRuns
                          ? 'bg-ball-red font-extrabold text-chalk'
                          : ball.runsOffBat === 4 && !ball.overthrowRuns
                            ? 'bg-straw font-extrabold text-deep-green'
                            : ball.extraType === 'wide' ||
                                ball.extraType === 'noball' ||
                                ball.extraType === 'bye' ||
                                ball.extraType === 'legbye'
                              ? 'border border-dashed border-deep-green/45 font-bold text-deep-green dark:border-straw dark:text-straw'
                              : 'bg-deep-green/10 font-semibold text-deep-green dark:bg-white/10 dark:text-chalk'
                    }`}
                  >
                    {ball.chipLabel}
                  </span>
                  <p className="leading-snug text-deep-green/90 dark:text-chalk/90">
                    {ball.commentary}
                  </p>
                </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </motion.section>
      </div>
      )}

      {/* Completed Match Scoreboards right on Home */}
      <CompletedMatchScoreboardsSection
        completedMatches={completedMatches}
        selectedId={selectedCompletedId}
        onSelect={setSelectedCompletedId}
      />

      {/* Match & Tournament Award Spotlights */}
      <AwardsSpotlight
        title="Match Performers"
        subtitle={`Match ${liveMatch.matchNumber} Standouts`}
        mvpLabel="Man of the Match"
        mvp={liveAwards.manOfTheMatch}
        bestBatter={liveAwards.bestBatter}
        bestBowler={liveAwards.bestBowler}
      />

      <AwardsSpotlight
        title="Tournament Leaders"
        subtitle={
          activeSeason
            ? `DVPPL ${activeSeason.name} (${activeSeason.year})`
            : 'DVPPL Cricket Overall'
        }
        mvpLabel="Man of the Tournament"
        mvp={tournamentStats.awards.manOfTheTournament}
        bestBatter={tournamentStats.awards.bestBatter}
        bestBowler={tournamentStats.awards.bestBowler}
      />
    </div>
  );
}
