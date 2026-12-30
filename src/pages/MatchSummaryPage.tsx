import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { AwardsSpotlight } from '../components/MatchAwardsCard';
import { MatchScorecard } from '../components/MatchScorecard';
import { MatchSquadsSection } from '../components/MatchSquadsSection';
import { OversBreakdown } from '../components/OversBreakdown';
import { ShareScoreButton } from '../components/ShareScoreButton';
import { TeamBadge } from '../components/TeamBadge';
import { ViewCountBadge } from '../components/ViewCountBadge';
import {
  computeMatchAwards,
  formatOvers,
  formatRunRate,
  resolveMatchSeasonId,
  useMatchSummary,
  usePlayerHistories,
  useSeasons,
  useTeams,
} from '../data/api';

function formatCountdown(targetIso: string) {
  const diff = Math.max(0, new Date(targetIso).getTime() - Date.now());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds, isReady: diff === 0 };
}

function scrollToSection(sectionId: string) {
  const el = document.getElementById(sectionId);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

export function MatchSummaryPage() {
  const { matchId } = useParams<{ matchId: string }>();
  const { summary, fallbackMatch, notFound, loading, error } =
    useMatchSummary(matchId);
  const { teams } = useTeams();
  const { seasons } = useSeasons();
  const { histories } = usePlayerHistories();

  const resolvedStatus =
    summary?.status ?? fallbackMatch?.status ?? 'upcoming';
  const startTime = summary?.startTime ?? fallbackMatch?.startTime ?? '';

  const [countdown, setCountdown] = useState(() =>
    formatCountdown(startTime || new Date().toISOString()),
  );

  useEffect(() => {
    if (resolvedStatus !== 'upcoming' || !startTime) return;
    setCountdown(formatCountdown(startTime));
    const timer = window.setInterval(() => {
      setCountdown(formatCountdown(startTime));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resolvedStatus, startTime]);

  const seasonLabel = useMemo(() => {
    if (!summary && !fallbackMatch) return null;
    const sid = resolveMatchSeasonId(
      { seasonId: summary?.seasonId ?? fallbackMatch?.seasonId },
      seasons,
    );
    const seasonObj = seasons.find((s) => s.id === sid);
    return seasonObj ? `${seasonObj.name} (${seasonObj.year})` : null;
  }, [summary, fallbackMatch, seasons]);

  if (loading && !summary && !fallbackMatch) {
    return <LoadingSkeleton lines={5} />;
  }

  if (error && !fallbackMatch) {
    return <ErrorState message={error} />;
  }

  if ((notFound || (!summary && !fallbackMatch)) && !fallbackMatch) {
    return (
      <EmptyState
        title="Match Not Found"
        description="This fixture does not exist or may have been removed from the schedule."
        action={
          <Link
            to="/schedule"
            className="inline-flex min-h-[44px] items-center rounded-xl bg-deep-green px-4 py-2 font-display text-sm font-bold uppercase tracking-wider text-straw"
          >
            Back to Schedule
          </Link>
        }
      />
    );
  }

  const resolvedId = summary?.matchId ?? fallbackMatch?.id ?? '';
  const matchNumber = summary?.matchNumber ?? fallbackMatch?.matchNumber ?? 1;
  const stage = summary?.stage ?? fallbackMatch?.stage ?? 'League';
  const group = summary?.group ?? fallbackMatch?.group;
  const venue =
    summary?.venue ?? fallbackMatch?.venue ?? 'DVPPL Ground, Vellampalli';
  const teamAId = summary?.teamAId ?? fallbackMatch?.teamAId ?? '';
  const teamAName = summary?.teamAName ?? fallbackMatch?.teamAName ?? 'Team A';
  const teamAShort =
    summary?.teamAShort ?? fallbackMatch?.teamAShort ?? 'TMA';
  const teamBId = summary?.teamBId ?? fallbackMatch?.teamBId ?? '';
  const teamBName = summary?.teamBName ?? fallbackMatch?.teamBName ?? 'Team B';
  const teamBShort =
    summary?.teamBShort ?? fallbackMatch?.teamBShort ?? 'TMB';
  const tossWinner = summary?.tossWinner ?? fallbackMatch?.tossWinner;
  const tossDecision = summary?.tossDecision ?? fallbackMatch?.tossDecision;
  const result = summary?.result ?? fallbackMatch?.result;
  const winnerTeamId = summary?.winnerTeamId ?? fallbackMatch?.winnerTeamId;

  const teamAInfo = teams.find((t) => t.id === teamAId);
  const teamBInfo = teams.find((t) => t.id === teamBId);

  // UPCOMING MATCH DETAIL VIEW
  if (resolvedStatus === 'upcoming' && fallbackMatch) {
    const countdownBlocks = [
      { label: 'Days', value: countdown.days },
      { label: 'Hrs', value: countdown.hours },
      { label: 'Min', value: countdown.minutes },
      { label: 'Sec', value: countdown.seconds },
    ];
    const parsedStart = new Date(fallbackMatch.startTime);
    const formattedDate = Number.isNaN(parsedStart.getTime())
      ? fallbackMatch.startTime
      : parsedStart.toLocaleDateString('en-IN', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        });
    const formattedTime = Number.isNaN(parsedStart.getTime())
      ? ''
      : parsedStart.toLocaleTimeString('en-IN', {
          hour: 'numeric',
          minute: '2-digit',
        });

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to="/schedule"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-deep-green/15 bg-white/90 px-3.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-deep-green shadow-sm backdrop-blur-md transition-colors hover:border-straw dark:border-straw/25 dark:bg-[#072017]/90 dark:text-straw"
          >
            ← Back to Schedule
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            {seasonLabel && (
              <span className="rounded-lg border border-straw/40 bg-[#072017]/90 px-2.5 py-1 font-display text-xs font-extrabold uppercase tracking-wider text-straw">
                {seasonLabel}
              </span>
            )}
            <span className="rounded-lg bg-deep-green px-2.5 py-1 font-display text-xs font-extrabold uppercase tracking-wider text-straw dark:bg-straw dark:text-deep-green">
              Match {matchNumber}
              {group ? ` • Group ${group}` : ''}
            </span>
          </div>
        </div>

        {/* Upcoming Fixture Hero */}
        <section className="stadium-hero-bg pitch-stripes shimmer-sweep relative overflow-hidden rounded-3xl border border-straw/40 p-4 text-chalk shadow-2xl sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-straw/40 bg-black/35 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-straw backdrop-blur-sm">
              <span className="h-2 w-2 rounded-full bg-straw animate-pulse" />
              Upcoming Fixture
            </span>
            <span className="rounded-full bg-straw px-3 py-1 font-display text-xs font-extrabold uppercase tracking-wider text-deep-green shadow-sm">
              {stage}
              {group ? ` • Group ${group}` : ''}
            </span>
          </div>

          {/* Head-to-Head Matchup Card */}
          <div className="mt-4 grid items-center gap-3 rounded-2xl border border-straw/25 bg-black/35 p-3.5 backdrop-blur-md sm:grid-cols-[1fr_auto_1fr] sm:gap-5 sm:p-5">
            <Link
              to={`/teams/${teamAId}`}
              className="group flex items-center gap-3 rounded-xl p-1.5 transition-colors hover:bg-white/5"
            >
              <TeamBadge
                shortName={teamAShort}
                name={teamAName}
                size="lg"
                tone="gold"
              />
              <div className="min-w-0 flex-1">
                <p className="font-display text-xl font-extrabold uppercase leading-tight tracking-wide text-chalk break-words group-hover:text-straw sm:text-3xl">
                  {teamAName}
                </p>
                <p className="text-xs font-semibold text-chalk/70">
                  {teamAInfo?.village ?? 'Team A'} •{' '}
                  {teamAInfo ? `${teamAInfo.players.length} Players` : 'Squad'}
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
              to={`/teams/${teamBId}`}
              className="group flex items-center gap-3 rounded-xl p-1.5 transition-colors hover:bg-white/5 sm:flex-row-reverse sm:text-right"
            >
              <TeamBadge
                shortName={teamBShort}
                name={teamBName}
                size="lg"
                tone="green"
              />
              <div className="min-w-0 flex-1">
                <p className="font-display text-xl font-extrabold uppercase leading-tight tracking-wide text-chalk break-words group-hover:text-straw sm:text-3xl">
                  {teamBName}
                </p>
                <p className="text-xs font-semibold text-chalk/70">
                  {teamBInfo?.village ?? 'Team B'} •{' '}
                  {teamBInfo ? `${teamBInfo.players.length} Players` : 'Squad'}
                </p>
              </div>
            </Link>
          </div>

          {/* Countdown + Quick Meta */}
          <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex-1">
              {countdown.isReady ? (
                <div className="rounded-2xl border border-ball-red/50 bg-ball-red/20 px-4 py-3.5 backdrop-blur-sm">
                  <p className="font-display text-lg font-extrabold uppercase tracking-wider text-straw">
                    Starting Soon • Awaiting Toss
                  </p>
                  <p className="text-xs text-chalk/80">
                    Scheduled start time reached. Live scoring starts right after the toss.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2 sm:max-w-lg sm:gap-3">
                  {countdownBlocks.map((block) => (
                    <div
                      key={block.label}
                      className="flex flex-col items-center rounded-2xl border border-straw/30 bg-[#04140E]/85 py-3 shadow-inner backdrop-blur-sm"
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

            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-chalk/85">
              <span className="rounded-lg border border-white/15 bg-black/35 px-2.5 py-1.5 font-scoreboard text-straw">
                {formattedDate}
                {formattedTime ? ` • ${formattedTime}` : ''}
              </span>
              <span className="rounded-lg border border-white/15 bg-black/35 px-2.5 py-1.5 text-chalk/85">
                {venue}
              </span>
            </div>
          </div>
        </section>

        {/* Overall Match Info & Both Teams' Member Lists */}
        <MatchSquadsSection
          match={fallbackMatch}
          teams={teams}
          seasons={seasons}
          histories={histories}
        />
      </div>
    );
  }

  // LIVE OR COMPLETED MATCH DETAIL VIEW
  const isLive = resolvedStatus === 'live' && fallbackMatch;
  const activeLiveInnings = isLive
    ? fallbackMatch.innings[fallbackMatch.currentInningsIndex]
    : undefined;
  const fallbackAwards =
    !summary && fallbackMatch ? computeMatchAwards(fallbackMatch) : null;
  const heroAwards = summary ? summary.awards : fallbackAwards;
  const scorecardInnings =
    summary?.innings ?? fallbackMatch?.innings ?? [];
  const oversList = summary?.innings ?? fallbackMatch?.innings ?? [];

  const liveStatusNote =
    isLive && activeLiveInnings
      ? activeLiveInnings.inningsNumber === 2 && activeLiveInnings.target
        ? `${activeLiveInnings.battingTeamName} need ${Math.max(
            0,
            activeLiveInnings.target - activeLiveInnings.runs,
          )} runs from ${Math.max(
            0,
            activeLiveInnings.maxOvers * 6 - activeLiveInnings.balls,
          )} balls`
        : `${activeLiveInnings.battingTeamName} batting — ${activeLiveInnings.runs}/${activeLiveInnings.wickets} (${formatOvers(activeLiveInnings.balls)} ov)`
      : (result ?? 'Completed Match');

  const quickJumpTabs = [
    { id: 'match-info', label: 'Match Info' },
    { id: 'team-squads', label: 'Team Members' },
    { id: 'scorecard', label: `Scorecard (${scorecardInnings.length})` },
    { id: 'overs', label: 'Overs' },
  ];

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to={isLive ? '/' : '/schedule'}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-deep-green/15 bg-white/90 px-3.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-deep-green shadow-sm backdrop-blur-md transition-colors hover:border-straw dark:border-straw/25 dark:bg-[#072017]/90 dark:text-straw"
        >
          ← {isLive ? 'Back to Live Desk' : 'Back to Schedule'}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {seasonLabel && (
            <span className="rounded-lg border border-straw/40 bg-[#072017]/90 px-2.5 py-1 font-display text-xs font-extrabold uppercase tracking-wider text-straw">
              {seasonLabel}
            </span>
          )}
          <span className="rounded-lg bg-deep-green px-2.5 py-1 font-display text-xs font-extrabold uppercase tracking-wider text-straw dark:bg-straw dark:text-deep-green">
            Match {matchNumber}
            {group ? ` • Group ${group}` : ''}
          </span>
        </div>
      </div>

      {/* Match Hero Header */}
      <section className="stadium-hero-bg pitch-stripes overflow-hidden rounded-3xl border border-straw/40 p-5 text-chalk shadow-xl sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {isLive ? (
              <span className="inline-flex items-center gap-2 rounded-full bg-ball-red px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-chalk shadow-sm">
                <span className="h-2 w-2 rounded-full bg-chalk animate-pulse" />
                Live Match
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 rounded-full bg-straw px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-deep-green">
                Completed
              </span>
            )}
            <span className="text-xs font-semibold text-chalk/80">
              Match {matchNumber}
              {group ? ` • Group ${group}` : ''} • {stage}
            </span>
          </div>
          <span className="text-xs font-semibold text-chalk/75">{venue}</span>
        </div>

        <h1 className="mt-3 font-display text-2xl font-extrabold uppercase tracking-wide text-straw sm:text-4xl">
          {isLive
            ? `${teamAName} vs ${teamBName}`
            : (result ?? `${teamAName} vs ${teamBName}`)}
        </h1>
        <p className="mt-1 text-xs font-semibold text-chalk/80">
          {teamAName} vs {teamBName}
          {tossWinner
            ? ` • Toss: ${tossWinner} won & chose to ${
                tossDecision === 'bowl' ? 'bowl' : 'bat'
              }`
            : ''}
        </p>

        {/* Quick Innings Scores */}
        {scorecardInnings.length > 0 && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {scorecardInnings.map((inn) => {
              const isWinner = winnerTeamId === inn.battingTeamId;
              const oversDisplay =
                'overs' in inn && typeof inn.overs === 'string'
                  ? inn.overs
                  : formatOvers(inn.balls);
              const rrDisplay =
                'runRate' in inn && typeof inn.runRate === 'number'
                  ? inn.runRate.toFixed(2)
                  : formatRunRate(inn.runs, inn.balls);

              return (
                <div
                  key={inn.inningsNumber}
                  className={`flex items-center justify-between rounded-2xl border px-4 py-3.5 ${
                    isWinner
                      ? 'border-straw/50 bg-straw/15'
                      : 'border-chalk/15 bg-black/25'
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
                        {inn.inningsNumber === 1 ? '1st Innings' : '2nd Innings'}{' '}
                        • RR {rrDisplay}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-scoreboard text-2xl font-extrabold text-chalk">
                      {inn.runs}/{inn.wickets}
                    </p>
                    <p className="font-scoreboard text-xs font-semibold text-straw">
                      ({oversDisplay} ov)
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {heroAwards && (
          <AwardsSpotlight
            title={isLive ? 'Current Standouts' : 'Match Honours'}
            subtitle={isLive ? 'Live Match Impact' : 'Official Match Awards'}
            mvpLabel="Man of the Match"
            mvp={heroAwards.manOfTheMatch}
            bestBatter={heroAwards.bestBatter}
            bestBowler={heroAwards.bestBowler}
            variant="hero"
          />
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <ViewCountBadge
              matchId={resolvedId}
              isLive={Boolean(isLive)}
              variant="hero"
            />
            <ShareScoreButton
              match={fallbackMatch ?? undefined}
              innings={isLive ? activeLiveInnings : undefined}
              summary={summary ?? undefined}
              variant="hero"
            />
          </div>
          {isLive && (
            <Link
              to="/"
              className="inline-flex min-h-[38px] items-center rounded-xl bg-straw px-4 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-deep-green shadow-sm transition-opacity hover:opacity-90"
            >
              Open Live Scoreboard →
            </Link>
          )}
        </div>
      </section>

      {/* Mobile-Friendly Section Jump Tabs */}
      <nav
        aria-label="Match sections"
        className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {quickJumpTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => scrollToSection(tab.id)}
            className="shrink-0 rounded-full border border-deep-green/15 bg-white/95 px-4 py-2 font-display text-xs font-extrabold uppercase tracking-wider text-deep-green shadow-sm backdrop-blur-md transition-colors hover:border-straw hover:bg-straw/15 dark:border-straw/25 dark:bg-[#072017]/95 dark:text-straw dark:hover:bg-straw/15"
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {/* Overall Match Information + Both Teams' Playing Squads */}
      <MatchSquadsSection
        match={fallbackMatch}
        summary={summary}
        teams={teams}
        seasons={seasons}
        histories={histories}
      />

      {/* Overall Match Data Breakdown (Stored Completed Summary Totals) */}
      {summary && (
        <section className="rounded-2xl border border-deep-green/15 bg-white/95 p-4 shadow-sm backdrop-blur-md dark:border-straw/25 dark:bg-[#072017]/95 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-ball-red dark:text-straw">
                Aggregate Match Figures
              </p>
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                Overall Match Data
              </h2>
            </div>
            <span className="rounded-full border border-deep-green/15 bg-deep-green/5 px-3 py-1 font-scoreboard text-xs font-bold uppercase tracking-wider text-deep-green/80 dark:border-straw/25 dark:bg-black/30 dark:text-straw">
              {summary.ballByBallCount} deliveries logged
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-deep-green/10 bg-chalk/70 p-3 dark:border-straw/15 dark:bg-black/25">
              <p className="text-[11px] font-bold uppercase tracking-wider text-deep-green/65 dark:text-chalk/65">
                Total Runs
              </p>
              <p className="mt-1 font-scoreboard text-2xl font-extrabold text-deep-green dark:text-straw">
                {summary.totals.totalRuns}
              </p>
              <p className="text-[11px] text-deep-green/65 dark:text-chalk/65">
                Bat: {summary.totals.totalBatterRuns}
              </p>
            </div>

            <div className="rounded-xl border border-deep-green/10 bg-chalk/70 p-3 dark:border-straw/15 dark:bg-black/25">
              <p className="text-[11px] font-bold uppercase tracking-wider text-deep-green/65 dark:text-chalk/65">
                Total Wickets
              </p>
              <p className="mt-1 font-scoreboard text-2xl font-extrabold text-ball-red dark:text-straw">
                {summary.totals.totalWickets}
              </p>
              <p className="text-[11px] text-deep-green/65 dark:text-chalk/65">
                {formatOvers(summary.totals.totalBalls)} total ov
              </p>
            </div>

            <div className="rounded-xl border border-deep-green/10 bg-chalk/70 p-3 dark:border-straw/15 dark:bg-black/25">
              <p className="text-[11px] font-bold uppercase tracking-wider text-deep-green/65 dark:text-chalk/65">
                Fours &amp; Sixes
              </p>
              <p className="mt-1 font-scoreboard text-2xl font-extrabold text-deep-green dark:text-straw">
                {summary.totals.totalFours} / {summary.totals.totalSixes}
              </p>
              <p className="text-[11px] text-deep-green/65 dark:text-chalk/65">
                4s • 6s
              </p>
            </div>

            <div className="rounded-xl border border-deep-green/10 bg-chalk/70 p-3 dark:border-straw/15 dark:bg-black/25">
              <p className="text-[11px] font-bold uppercase tracking-wider text-deep-green/65 dark:text-chalk/65">
                Extras Breakdown
              </p>
              <p className="mt-1 font-scoreboard text-2xl font-extrabold text-deep-green dark:text-straw">
                {summary.totals.totalExtras}
              </p>
              <p className="text-[11px] text-deep-green/65 dark:text-chalk/65">
                wd {summary.totals.extrasBreakdown.wides}, nb{' '}
                {summary.totals.extrasBreakdown.noBalls}, b{' '}
                {summary.totals.extrasBreakdown.byes}, lb{' '}
                {summary.totals.extrasBreakdown.legByes}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Full Batting & Bowling Scorecard */}
      {scorecardInnings.length > 0 && (
        <div id="scorecard" className="scroll-mt-20">
          <MatchScorecard
            match={fallbackMatch ?? undefined}
            summary={summary ?? undefined}
            statusNote={liveStatusNote}
          />
        </div>
      )}

      {/* Over-by-Over Delivery Breakdown */}
      <div id="overs" className="scroll-mt-20">
        <OversBreakdown inningsList={oversList} />
      </div>
    </div>
  );
}
