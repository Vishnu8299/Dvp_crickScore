import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ErrorState } from '../components/ErrorState';
import { FlippableMatchCard } from '../components/FlippableMatchCard';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { AwardsSpotlight } from '../components/MatchAwardsCard';
import { MatchScorecard } from '../components/MatchScorecard';
import { MatchSquadsSection } from '../components/MatchSquadsSection';
import { OversBreakdown } from '../components/OversBreakdown';
import { PartnerShowcase } from '../components/PartnerShowcase';
import { Scoreboard, type FlashEvent } from '../components/Scoreboard';
import { ScoreFlipCounter } from '../components/ScoreFlipCounter';
import { ShareScoreButton } from '../components/ShareScoreButton';
import { TeamBadge } from '../components/TeamBadge';
import { ViewCountBadge } from '../components/ViewCountBadge';
import {
  computeMatchAwards,
  formatOvers,
  formatPlayerDisplayName,
  formatRunRate,
  resolveMatchSeasonId,
  useConnectionStatus,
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
import {
  createInitialFlashTracker,
  evaluateLiveFlashEvent,
  getRealisticSceneDurationMs,
  resolveRealisticSceneKind,
  type DeliveryAnimationEvent,
  type FlashTrackerState,
} from '../engine/flashEvent';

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
    const timer = window.setInterval(() => {
      setCountdown(formatCountdown(match.startTime));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [match.startTime]);

  const parsedStart = new Date(match.startTime);
  const formattedDate = Number.isNaN(parsedStart.getTime())
    ? match.startTime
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

  const teamAInfo = teams.find((t) => t.id === match.teamAId);
  const teamBInfo = teams.find((t) => t.id === match.teamBId);

  const blocks = [
    { label: 'Days', value: countdown.days },
    { label: 'Hrs', value: countdown.hours },
    { label: 'Min', value: countdown.minutes },
    { label: 'Sec', value: countdown.seconds },
  ];

  return (
    <section className="stadium-hero-bg pitch-stripes shimmer-sweep relative overflow-hidden rounded-3xl border border-boundary-gold/35 p-4 text-flood-white shadow-2xl sm:p-6">
      {/* Top Broadcast Tag Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 rounded-full border border-boundary-gold/40 bg-[#0B1B3A]/75 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-boundary-gold backdrop-blur-sm">
          <span className="h-2 w-2 rounded-full bg-pitch-green animate-pulse" />
          {season ? `${season.name} (${season.year})` : 'DVPPL Cricket'} • Up Next
        </span>
        <span className="rounded-full bg-boundary-gold px-3 py-1 font-display text-xs font-extrabold uppercase tracking-wider text-[#0B1B3A] shadow-sm">
          Match {match.matchNumber}
          {match.group ? ` • Group ${match.group}` : ''} • {match.stage}
        </span>
      </div>

      {/* Head-to-Head Showdown Box */}
      <div className="mt-3.5 grid items-center gap-3 rounded-2xl border border-white/15 bg-[#0B1B3A]/75 p-3.5 backdrop-blur-md sm:grid-cols-[1fr_auto_1fr] sm:gap-5 sm:p-5">
        <Link
          to={`/teams/${match.teamAId}`}
          className="group flex min-h-[44px] items-center gap-3 rounded-xl p-1.5 transition-colors hover:bg-white/5"
        >
          <TeamBadge
            shortName={match.teamAShort}
            name={match.teamAName}
            size="lg"
            tone="gold"
          />
          <div className="min-w-0 flex-1">
            <p className="break-words font-display text-xl font-extrabold uppercase leading-tight tracking-wide text-flood-white group-hover:text-boundary-gold sm:text-3xl">
              {match.teamAName}
            </p>
            <p className="text-xs font-medium text-flood-white/70">
              {teamAInfo?.village ?? 'Home Challenger'}
            </p>
          </div>
        </Link>

        <div className="flex items-center justify-center gap-2 sm:flex-col">
          <span className="h-px flex-1 bg-white/15 sm:hidden" />
          <span className="rounded-full bg-ball-red px-3.5 py-1 font-display text-sm font-extrabold uppercase tracking-[0.2em] text-flood-white ring-1 ring-boundary-gold/45 shadow-md">
            VS
          </span>
          <span className="h-px flex-1 bg-white/15 sm:hidden" />
        </div>

        <Link
          to={`/teams/${match.teamBId}`}
          className="group flex min-h-[44px] items-center gap-3 rounded-xl p-1.5 transition-colors hover:bg-white/5 sm:flex-row-reverse sm:text-right"
        >
          <TeamBadge
            shortName={match.teamBShort}
            name={match.teamBName}
            size="lg"
            tone="green"
          />
          <div className="min-w-0 flex-1">
            <p className="break-words font-display text-xl font-extrabold uppercase leading-tight tracking-wide text-flood-white group-hover:text-boundary-gold sm:text-3xl">
              {match.teamBName}
            </p>
            <p className="text-xs font-medium text-flood-white/70">
              {teamBInfo?.village ?? 'Away Challenger'}
            </p>
          </div>
        </Link>
      </div>

      {/* Countdown + Kickoff Meta */}
      <div className="mt-4 flex flex-col gap-3.5 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex-1">
          {countdown.isReady ? (
            <div className="rounded-2xl border border-ball-red/60 bg-ball-red/20 px-4 py-3 backdrop-blur-sm">
              <div className="flex items-center gap-2.5">
                <span
                  className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-ball-red animate-pulse"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-display text-lg font-extrabold uppercase tracking-wider text-boundary-gold">
                    Starting Soon • Waiting for Toss
                  </p>
                  <p className="text-xs text-flood-white/80">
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
                  className="flex flex-col items-center rounded-2xl border border-white/15 bg-[#132A55]/90 py-2.5 shadow-inner backdrop-blur-sm"
                >
                  <span className="font-scoreboard text-3xl font-extrabold leading-none text-boundary-gold sm:text-4xl">
                    {String(block.value).padStart(2, '0')}
                  </span>
                  <span className="mt-1 text-[10px] font-bold uppercase tracking-widest text-flood-white/65">
                    {block.label}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center lg:flex-col lg:items-end">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-flood-white/85">
            <span className="rounded-lg border border-white/15 bg-[#0B1B3A]/85 px-2.5 py-1 font-scoreboard text-boundary-gold">
              {formattedDate} • {formattedTime}
            </span>
            <span className="rounded-lg border border-white/15 bg-[#0B1B3A]/85 px-2.5 py-1 text-flood-white/85">
              {match.venue}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/matches/${match.id}`}
              className="inline-flex min-h-[44px] items-center rounded-xl bg-boundary-gold px-4 font-display text-xs font-extrabold uppercase tracking-wider text-[#0B1B3A] shadow-sm transition-opacity hover:opacity-90"
            >
              Match Info &amp; Squads →
            </Link>
            <Link
              to="/schedule"
              className="inline-flex min-h-[44px] items-center rounded-xl border border-boundary-gold/40 bg-[#132A55]/85 px-3.5 font-display text-xs font-extrabold uppercase tracking-wider text-boundary-gold backdrop-blur-sm transition-colors hover:bg-boundary-gold/15"
            >
              Schedule
            </Link>
            <Link
              to="/tournament"
              className="inline-flex min-h-[44px] items-center rounded-xl border border-white/20 bg-[#132A55]/80 px-3.5 font-display text-xs font-extrabold uppercase tracking-wider text-flood-white backdrop-blur-sm transition-colors hover:border-boundary-gold/50"
            >
              Points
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
    <section className="stadium-hero-bg pitch-stripes overflow-hidden rounded-3xl border border-boundary-gold/35 p-4 text-flood-white shadow-2xl sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 rounded-full bg-pitch-green px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[#0B1B3A]">
          Match Result
        </span>
        <span className="text-xs font-semibold text-flood-white/80">
          Match {match.matchNumber}
          {match.group ? ` • Group ${match.group}` : ''} • {match.stage}
        </span>
      </div>

      <h1 className="mt-2.5 font-display text-3xl font-extrabold uppercase tracking-wide text-boundary-gold sm:text-4xl">
        {match.result ?? 'Match Completed'}
      </h1>
      <p className="mt-1 text-xs font-medium text-flood-white/80">
        {match.teamAName} vs {match.teamBName}
        {match.tossWinner
          ? ` • Toss: ${match.tossWinner} won & chose to ${match.tossDecision === 'bowl' ? 'bowl' : 'bat'}`
          : ''}
      </p>

      <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
        {match.innings.map((inn) => {
          const isWinner = match.winnerTeamId === inn.battingTeamId;
          return (
            <div
              key={inn.inningsNumber}
              className={`flex items-center justify-between rounded-2xl border px-4 py-3 ${
                isWinner
                  ? 'border-boundary-gold/55 bg-[#132A55]/95 shadow-sm'
                  : 'border-white/15 bg-[#0B1B3A]/80'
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
                  <p className="truncate font-display text-lg font-extrabold uppercase tracking-wide text-flood-white">
                    {inn.battingTeamName}
                  </p>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-flood-white/70">
                    {inn.inningsNumber === 1 ? '1st Innings' : '2nd Innings'}
                  </p>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className="flex items-baseline justify-end gap-0.5 font-scoreboard text-2xl font-extrabold text-flood-white">
                  <ScoreFlipCounter value={inn.runs} />
                  <span className="text-boundary-gold">/</span>
                  <ScoreFlipCounter value={inn.wickets} />
                </div>
                <p className="font-scoreboard text-xs font-semibold text-boundary-gold">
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

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <ViewCountBadge matchId={match.id} variant="hero" />
          <ShareScoreButton match={match} variant="hero" />
        </div>
        <Link
          to={`/matches/${match.id}`}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-boundary-gold px-4 font-display text-sm font-extrabold uppercase tracking-wider text-[#0B1B3A] transition-opacity hover:opacity-90"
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-[#132A55]/90 p-3.5 shadow-sm backdrop-blur-md">
        <div>
          <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-boundary-gold">
            Match Scoreboards
          </p>
          <h2 className="font-display text-xl font-extrabold uppercase tracking-wide text-flood-white sm:text-2xl">
            Completed Match Scorecards
          </h2>
        </div>

        <Link
          to={`/matches/${activeCompleted.id}`}
          className="inline-flex min-h-[44px] items-center rounded-xl border border-boundary-gold/45 bg-[#0B1B3A] px-3.5 font-display text-xs font-extrabold uppercase tracking-wider text-boundary-gold transition-colors hover:bg-boundary-gold hover:text-[#0B1B3A]"
        >
          Match {activeCompleted.matchNumber} Full Summary →
        </Link>
      </div>

      {completedMatches.length > 1 && (
        <div
          className="flex flex-wrap gap-2"
          role="tablist"
          aria-label="Select completed match scoreboard"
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
                className={`min-h-[44px] rounded-full px-4 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                  isSelected
                    ? 'bg-boundary-gold text-[#0B1B3A] shadow-sm'
                    : 'border border-white/15 bg-[#132A55] text-flood-white/80 hover:border-boundary-gold/50'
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
  const { reconnecting } = useConnectionStatus();
  const { season: activeSeason, stats: tournamentStats } = useSeasonData();
  const [flash, setFlash] = useState<FlashEvent | null>(null);
  const [deliveryAnim, setDeliveryAnim] =
    useState<DeliveryAnimationEvent | null>(null);
  const [sceneAnim, setSceneAnim] = useState<DeliveryAnimationEvent | null>(
    null,
  );
  const [liveTab, setLiveTab] = useState<
    'live' | 'scorecard' | 'overs' | 'squads'
  >('live');
  const [selectedCompletedId, setSelectedCompletedId] = useState<string | null>(
    null,
  );
  const flashTrackerRef = useRef<FlashTrackerState>(createInitialFlashTracker());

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
    ? liveMatch.innings[liveMatch.currentInningsIndex] ?? null
    : null;

  useEffect(() => {
    const {
      nextState,
      flash: nextFlash,
      delivery: nextDelivery,
    } = evaluateLiveFlashEvent(flashTrackerRef.current, {
      match: liveMatch ?? null,
      innings: activeInnings,
      reconnecting,
    });
    flashTrackerRef.current = nextState;

    if (!liveMatch || !activeInnings) {
      setFlash(null);
      setDeliveryAnim(null);
      setSceneAnim(null);
      return;
    }

    const nextSceneKind = resolveRealisticSceneKind(nextDelivery);
    if (nextFlash && !nextSceneKind) {
      setFlash(nextFlash);
    }
    if (nextDelivery) {
      setDeliveryAnim(nextDelivery);
      if (nextSceneKind) {
        setSceneAnim(nextDelivery);
      }
    }
  }, [liveMatch, activeInnings, reconnecting]);

  // Clear per-delivery micro-animation cleanly under 600ms
  useEffect(() => {
    if (!deliveryAnim) return;
    const deliveryId = deliveryAnim.id;
    const timeout = setTimeout(() => {
      setDeliveryAnim((current) =>
        current?.id === deliveryId ? null : current,
      );
    }, 560);
    return () => clearTimeout(timeout);
  }, [deliveryAnim]);

  // Clear realistic broadcast strip animation within duration budget (<= 1.5s for SIX/WICKET)
  useEffect(() => {
    if (!sceneAnim) return;
    const kind = resolveRealisticSceneKind(sceneAnim);
    if (!kind) return;
    const sceneId = sceneAnim.id;
    const timeout = setTimeout(() => {
      setSceneAnim((current) => (current?.id === sceneId ? null : current));
    }, getRealisticSceneDurationMs(kind));
    return () => clearTimeout(timeout);
  }, [sceneAnim]);

  // Auto-dismiss under 1.5s (1350ms) so effects stay crisp and never linger
  useEffect(() => {
    if (!flash) return;
    const flashId = flash.id;
    const timeout = setTimeout(() => {
      setFlash((current) => (current?.id === flashId ? null : current));
    }, 1350);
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

    // Build quick sticky status summary when idle
    const stickyIdleSummary = idleSelectedCompleted
      ? {
          badge: 'LATEST RESULT',
          label: `${idleSelectedCompleted.teamAShort} vs ${idleSelectedCompleted.teamBShort}`,
          detail: idleSelectedCompleted.result ?? 'Completed',
        }
      : nextMatch
        ? {
            badge: `UP NEXT • M${nextMatch.matchNumber}`,
            label: `${nextMatch.teamAShort} vs ${nextMatch.teamBShort}`,
            detail: new Date(nextMatch.startTime).toLocaleTimeString('en-IN', {
              hour: 'numeric',
              minute: '2-digit',
            }),
          }
        : null;

    return (
      <div className="space-y-5">
        {stickyIdleSummary && (
          <div className="sticky top-[56px] z-20 flex items-center justify-between gap-2 rounded-2xl border border-white/15 bg-[#132A55]/95 px-3.5 py-2.5 text-flood-white shadow-lg backdrop-blur-md">
            <div className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 rounded-md bg-pitch-green px-2 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-[#0B1B3A]">
                {stickyIdleSummary.badge}
              </span>
              <span className="truncate font-display text-base font-extrabold uppercase tracking-wide text-flood-white">
                {stickyIdleSummary.label}
              </span>
            </div>
            <span className="shrink-0 truncate font-scoreboard text-xs font-bold text-boundary-gold sm:text-sm">
              {stickyIdleSummary.detail}
            </span>
          </div>
        )}

        {idleSelectedCompleted ? (
          <MatchResultBlock match={idleSelectedCompleted} />
        ) : nextMatch ? (
          <NextMatchCountdown
            match={nextMatch}
            teams={teams}
            season={activeSeason}
          />
        ) : (
          <section className="stadium-hero-bg pitch-stripes relative overflow-hidden rounded-3xl border border-boundary-gold/35 p-5 text-flood-white shadow-2xl sm:p-8">
            <span className="inline-flex items-center gap-2 rounded-full border border-boundary-gold/40 bg-[#0B1B3A]/75 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-boundary-gold">
              <span className="h-2 w-2 rounded-full bg-pitch-green animate-pulse" />
              {activeSeason
                ? `DVPPL ${activeSeason.name} (${activeSeason.year})`
                : 'DVPPL Cricket T10'}
            </span>
            <h1 className="mt-3 font-display text-3xl font-extrabold uppercase tracking-wide text-flood-white sm:text-5xl">
              Live Match Center
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-flood-white/80">
              Fixtures and live ball-by-ball scores will appear right here as soon as tournament officials schedule the next clash.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <Link
                to="/schedule"
                className="inline-flex min-h-[44px] items-center rounded-xl bg-boundary-gold px-4 font-display text-sm font-extrabold uppercase tracking-wider text-[#0B1B3A] shadow-sm transition-opacity hover:opacity-90"
              >
                View Schedule →
              </Link>
              <Link
                to="/tournament"
                className="inline-flex min-h-[44px] items-center rounded-xl border border-boundary-gold/40 bg-[#132A55]/85 px-4 font-display text-sm font-extrabold uppercase tracking-wider text-boundary-gold backdrop-blur-sm transition-colors hover:bg-boundary-gold/15"
              >
                Points &amp; Standings
              </Link>
              <Link
                to="/teams"
                className="inline-flex min-h-[44px] items-center rounded-xl border border-white/20 bg-[#132A55]/80 px-4 font-display text-sm font-extrabold uppercase tracking-wider text-flood-white backdrop-blur-sm transition-colors hover:border-boundary-gold/50"
              >
                Squads ({teams.length})
              </Link>
            </div>
          </section>
        )}

        <PartnerShowcase title="Tournament Partners" />

        {idleSelectedCompleted && nextMatch && (
          <NextMatchCountdown
            match={nextMatch}
            teams={teams}
            season={activeSeason}
          />
        )}

        {additionalUpcoming.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/15 bg-[#132A55]/90 px-4 py-2 shadow-sm backdrop-blur-md">
              <div className="flex items-center gap-2">
                <span
                  className="h-5 w-1 rounded-full bg-boundary-gold"
                  aria-hidden="true"
                />
                <h2 className="font-display text-lg font-extrabold uppercase tracking-wider text-flood-white sm:text-xl">
                  Upcoming Matchdays
                </h2>
              </div>
              <Link
                to="/schedule"
                className="inline-flex min-h-[44px] items-center font-display text-xs font-extrabold uppercase tracking-wider text-boundary-gold hover:underline"
              >
                All {upcomingMatches.length} Fixtures →
              </Link>
            </div>
            <div className="grid gap-3.5 md:grid-cols-2">
              {additionalUpcoming.map((m) => (
                <FlippableMatchCard
                  key={m.id}
                  match={m}
                  teams={teams}
                  seasonLabel={
                    seasons.length > 1
                      ? seasons.find(
                          (s) => s.id === resolveMatchSeasonId(m, seasons),
                        )?.name
                      : undefined
                  }
                />
              ))}
            </div>
          </section>
        )}

        {teams.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/15 bg-[#132A55]/90 px-4 py-2 shadow-sm backdrop-blur-md">
              <div className="flex items-center gap-2">
                <span
                  className="h-5 w-1 rounded-full bg-pitch-green"
                  aria-hidden="true"
                />
                <h2 className="font-display text-lg font-extrabold uppercase tracking-wider text-flood-white sm:text-xl">
                  Competing Squads
                </h2>
              </div>
              <Link
                to="/teams"
                className="inline-flex min-h-[44px] items-center font-display text-xs font-extrabold uppercase tracking-wider text-boundary-gold hover:underline"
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
                    className="group min-h-[44px] min-w-[230px] snap-start overflow-hidden rounded-2xl border border-white/15 bg-[#132A55]/95 shadow-sm backdrop-blur-md transition-colors hover:border-boundary-gold/60 sm:min-w-0"
                  >
                    <div
                      className="h-1.5 w-full"
                      style={{ backgroundColor: team.color || '#1FA66A' }}
                    />
                    <div className="flex items-center justify-between gap-3 p-3.5">
                      <div className="flex min-w-0 items-center gap-3">
                        <TeamBadge
                          shortName={team.shortName}
                          name={team.name}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-display text-lg font-extrabold uppercase tracking-wide text-flood-white group-hover:text-boundary-gold">
                            {team.name}
                          </p>
                          <p className="truncate text-[11px] font-medium text-flood-white/70">
                            {team.village}
                            {captain ? ` • C: ${captain.name}` : ''}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-lg border border-white/15 bg-[#0B1B3A] px-2 py-1 font-scoreboard text-xs font-bold text-boundary-gold">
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

  // ACTIVE LIVE MATCH VIEW
  // Top-to-bottom: sticky compact score + batters/bowler + this over ball chips (via Scoreboard), then tabs!
  const activeBatters = activeInnings.batters.filter((b) => !b.isOut);
  const dismissedBatters = activeInnings.batters.filter((b) => b.isOut);
  const orderedBatters = [...activeBatters, ...dismissedBatters];
  const commentaryList = [...activeInnings.recentBalls].reverse();
  const liveAwards = computeMatchAwards(liveMatch);

  return (
    <div className="space-y-4">
      <Scoreboard
        match={liveMatch}
        innings={activeInnings}
        flash={flash}
        deliveryAnim={deliveryAnim}
        sceneAnim={sceneAnim}
        onSkipScene={() => setSceneAnim(null)}
      />

      {/* Live / Full Scorecard / Overs / Squads & Info Tabs (>= 44px touch targets) */}
      <div
        className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/15 bg-[#132A55]/95 p-1.5 shadow-md sm:flex sm:items-center"
        role="tablist"
        aria-label="Live match view mode"
      >
        {[
          { id: 'live' as const, label: 'Live' },
          {
            id: 'scorecard' as const,
            label: `Scorecard (${liveMatch.innings.length})`,
          },
          { id: 'overs' as const, label: 'Overs' },
          { id: 'squads' as const, label: 'Squads & Info' },
        ].map((tab) => {
          const isSelected = liveTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setLiveTab(tab.id)}
              className={`min-h-[44px] flex-1 rounded-xl px-3 font-display text-xs font-extrabold uppercase tracking-wider transition-colors sm:px-4 sm:text-sm ${
                isSelected
                  ? 'bg-boundary-gold text-[#0B1B3A] shadow-sm'
                  : 'text-flood-white/80 hover:bg-white/5 hover:text-flood-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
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
        /* Live Tab: Batting, Bowling & Ball-by-Ball Commentary */
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            {/* Batting Statistics Table */}
            <section className="overflow-hidden rounded-2xl border border-white/15 bg-[#132A55]/95 shadow-lg">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                <div className="flex items-center gap-2">
                  <TeamBadge
                    shortName={activeInnings.battingTeamShort}
                    size="xs"
                  />
                  <h2 className="font-display text-xl font-extrabold uppercase tracking-wide text-flood-white">
                    Batting — {activeInnings.battingTeamShort}
                  </h2>
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-boundary-gold">
                  * Striker
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#0B1B3A]/75 text-[11px] uppercase tracking-wider text-boundary-gold/85">
                    <tr>
                      <th className="px-3 py-2.5 font-bold sm:px-4">Batter</th>
                      <th className="px-1.5 py-2.5 text-right font-bold sm:px-2.5">
                        R
                      </th>
                      <th className="px-1.5 py-2.5 text-right font-bold sm:px-2.5">
                        B
                      </th>
                      <th className="px-1.5 py-2.5 text-right font-bold sm:px-2.5">
                        4s
                      </th>
                      <th className="px-1.5 py-2.5 text-right font-bold sm:px-2.5">
                        6s
                      </th>
                      <th className="px-3 py-2.5 text-right font-bold sm:px-4">
                        SR
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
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
                              ? 'bg-pitch-green/15'
                              : batter.isOut
                                ? 'opacity-70'
                                : ''
                          }
                        >
                          <td className="px-3 py-2.5 sm:px-4">
                            <div className="flex flex-wrap items-center gap-1.5 font-semibold text-flood-white">
                              {isStriker && (
                                <span
                                  className="inline-block h-2 w-2 shrink-0 rounded-full bg-pitch-green"
                                  aria-hidden="true"
                                />
                              )}
                              <Link
                                to={`/players/${batter.playerId}`}
                                className="inline-flex min-h-[44px] items-center transition-colors hover:text-boundary-gold"
                              >
                                {formatPlayerDisplayName(
                                  batter.playerId,
                                  batter.name,
                                  teams,
                                )}
                                {isStriker ? ' *' : ''}
                              </Link>
                              {isNonStriker && (
                                <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-flood-white/75">
                                  Not out
                                </span>
                              )}
                            </div>
                            {batter.isOut && batter.dismissal && (
                              <p
                                className={`-mt-1 text-xs ${
                                  batter.dismissal === 'run out'
                                    ? 'font-bold uppercase tracking-wide text-ball-red'
                                    : 'text-flood-white/65'
                                }`}
                              >
                                {batter.dismissal}
                              </p>
                            )}
                          </td>
                          <td className="px-1.5 py-2.5 text-right font-scoreboard text-lg font-extrabold text-boundary-gold sm:px-2.5">
                            {batter.runs}
                          </td>
                          <td className="px-1.5 py-2.5 text-right font-scoreboard text-base text-flood-white/85 sm:px-2.5">
                            {batter.balls}
                          </td>
                          <td className="px-1.5 py-2.5 text-right font-scoreboard text-base text-flood-white/85 sm:px-2.5">
                            {batter.fours}
                          </td>
                          <td className="px-1.5 py-2.5 text-right font-scoreboard text-base text-flood-white/85 sm:px-2.5">
                            {batter.sixes}
                          </td>
                          <td className="px-3 py-2.5 text-right font-scoreboard text-base text-flood-white/80 sm:px-4">
                            {strikeRate}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Bowling Statistics Table */}
            {activeInnings.bowlers.length > 0 && (
              <section className="overflow-hidden rounded-2xl border border-white/15 bg-[#132A55]/95 shadow-lg">
                <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <TeamBadge
                      shortName={activeInnings.bowlingTeamShort}
                      size="xs"
                      tone="red"
                    />
                    <h2 className="font-display text-xl font-extrabold uppercase tracking-wide text-flood-white">
                      Bowling — {activeInnings.bowlingTeamShort}
                    </h2>
                  </div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-boundary-gold">
                    Max 2 Ov
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#0B1B3A]/75 text-[11px] uppercase tracking-wider text-boundary-gold/85">
                      <tr>
                        <th className="px-3 py-2.5 font-bold sm:px-4">
                          Bowler
                        </th>
                        <th className="px-1.5 py-2.5 text-right font-bold sm:px-2.5">
                          O
                        </th>
                        <th className="px-1.5 py-2.5 text-right font-bold sm:px-2.5">
                          M
                        </th>
                        <th className="px-1.5 py-2.5 text-right font-bold sm:px-2.5">
                          R
                        </th>
                        <th className="px-1.5 py-2.5 text-right font-bold sm:px-2.5">
                          W
                        </th>
                        <th className="px-3 py-2.5 text-right font-bold sm:px-4">
                          Econ
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {activeInnings.bowlers.map((bowler) => {
                        const isCurrent =
                          bowler.playerId === activeInnings.currentBowlerId;
                        return (
                          <tr
                            key={bowler.playerId}
                            className={isCurrent ? 'bg-ball-red/15' : ''}
                          >
                            <td className="px-3 py-2.5 font-semibold text-flood-white sm:px-4">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {isCurrent && (
                                  <span
                                    className="inline-block h-2 w-2 shrink-0 rounded-full bg-ball-red"
                                    aria-hidden="true"
                                  />
                                )}
                                <Link
                                  to={`/players/${bowler.playerId}`}
                                  className="inline-flex min-h-[44px] items-center transition-colors hover:text-boundary-gold"
                                >
                                  {formatPlayerDisplayName(
                                    bowler.playerId,
                                    bowler.name,
                                    teams,
                                  )}
                                </Link>
                                {isCurrent && (
                                  <span className="rounded bg-ball-red/25 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-boundary-gold">
                                    Bowling
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-1.5 py-2.5 text-right font-scoreboard text-base font-bold text-flood-white/90 sm:px-2.5">
                              {formatOvers(bowler.balls)}
                            </td>
                            <td className="px-1.5 py-2.5 text-right font-scoreboard text-base text-flood-white/80 sm:px-2.5">
                              {bowler.maidens}
                            </td>
                            <td className="px-1.5 py-2.5 text-right font-scoreboard text-base text-flood-white/80 sm:px-2.5">
                              {bowler.runsConceded}
                            </td>
                            <td className="px-1.5 py-2.5 text-right font-scoreboard text-lg font-extrabold text-ball-red sm:px-2.5">
                              {bowler.wickets}
                            </td>
                            <td className="px-3 py-2.5 text-right font-scoreboard text-base text-flood-white/80 sm:px-4">
                              {formatRunRate(bowler.runsConceded, bowler.balls)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </div>

          {/* Ball-by-Ball Commentary */}
          <section className="flex flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#132A55]/95 shadow-lg lg:col-span-5">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <h2 className="font-display text-xl font-extrabold uppercase tracking-wide text-flood-white">
                Ball-by-Ball Commentary
              </h2>
              <span className="font-scoreboard text-xs font-bold uppercase tracking-wider text-boundary-gold">
                {commentaryList.length} balls
              </span>
            </div>

            {commentaryList.length === 0 ? (
              <div className="p-6 text-center text-sm text-flood-white/65">
                Waiting for the first delivery of this innings.
              </div>
            ) : (
              <ul className="max-h-[28rem] divide-y divide-white/10 overflow-y-auto">
                <AnimatePresence initial={false}>
                  {commentaryList.map((ball, idx) => (
                    <motion.li
                      key={ball.id}
                      initial={
                        idx === 0 && !prefersReducedMotion
                          ? { opacity: 0, x: -10 }
                          : false
                      }
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2, ease: 'easeOut' }}
                      className={`flex items-start gap-3 px-4 py-3 text-sm ${
                        idx === 0 ? 'bg-[#0B1B3A]/65' : ''
                      }`}
                    >
                      <span className="mt-0.5 w-9 shrink-0 font-scoreboard text-base font-bold text-boundary-gold">
                        {ball.overLabel}
                      </span>
                      <span
                        className={`mt-0.5 inline-flex h-6 min-w-[1.85rem] shrink-0 items-center justify-center rounded-full px-1.5 font-scoreboard text-xs ${
                          ball.isWicket
                            ? 'bg-ball-red font-extrabold text-flood-white'
                            : ball.runsOffBat === 6 && !ball.overthrowRuns
                              ? 'bg-ball-red font-extrabold text-flood-white'
                              : ball.runsOffBat === 4 && !ball.overthrowRuns
                                ? 'bg-boundary-gold font-extrabold text-[#0B1B3A]'
                                : ball.extraType === 'wide' ||
                                    ball.extraType === 'noball' ||
                                    ball.extraType === 'bye' ||
                                    ball.extraType === 'legbye'
                                  ? 'border border-dashed border-boundary-gold font-bold text-boundary-gold'
                                  : 'bg-[#0B1B3A] font-semibold text-flood-white'
                        }`}
                      >
                        {ball.chipLabel}
                      </span>
                      <p className="leading-snug text-flood-white/90">
                        {ball.commentary}
                      </p>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
          </section>
        </div>
      )}

      {/* Tournament Partners Showcase */}
      <PartnerShowcase title="Tournament Partners" />

      {/* Flippable Upcoming Match Cards (if any scheduled while live match runs) */}
      {upcomingMatches.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/15 bg-[#132A55]/90 px-4 py-2 shadow-sm backdrop-blur-md">
            <div className="flex items-center gap-2">
              <span
                className="h-5 w-1 rounded-full bg-boundary-gold"
                aria-hidden="true"
              />
              <h2 className="font-display text-lg font-extrabold uppercase tracking-wider text-flood-white sm:text-xl">
                Upcoming Matchdays
              </h2>
            </div>
            <Link
              to="/schedule"
              className="inline-flex min-h-[44px] items-center font-display text-xs font-extrabold uppercase tracking-wider text-boundary-gold hover:underline"
            >
              All {upcomingMatches.length} Fixtures →
            </Link>
          </div>
          <div className="grid gap-3.5 md:grid-cols-2">
            {upcomingMatches.slice(0, 4).map((m) => (
              <FlippableMatchCard
                key={m.id}
                match={m}
                teams={teams}
                seasonLabel={
                  seasons.length > 1
                    ? seasons.find(
                        (s) => s.id === resolveMatchSeasonId(m, seasons),
                      )?.name
                    : undefined
                }
              />
            ))}
          </div>
        </section>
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
