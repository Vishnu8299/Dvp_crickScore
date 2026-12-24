import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { MatchCard } from '../components/MatchCard';
import { AwardsSpotlight } from '../components/MatchAwardsCard';
import { PointsTable } from '../components/PointsTable';
import { SponsorSlot } from '../components/SponsorSlot';
import { TeamBadge } from '../components/TeamBadge';
import { TournamentStatsSection } from '../components/TournamentStatsSection';
import {
  formatNrr,
  formatOvers,
  useSeasonData,
  type Match,
  type MatchStatus,
  type SeasonStatus,
} from '../data/api';

type SeasonTab = 'matches' | 'leaderboard' | 'heroes' | 'points';
type LeaderboardCategory = 'batsmen' | 'bowlers' | 'mvp';
type MatchFilter = 'all' | MatchStatus;

const SEASON_TABS: { id: SeasonTab; label: string }[] = [
  { id: 'matches', label: 'Matches' },
  { id: 'leaderboard', label: 'Leaderboard' },
  { id: 'heroes', label: 'Heroes' },
  { id: 'points', label: 'Points Table' },
];

const LEADERBOARD_CATEGORIES: { id: LeaderboardCategory; label: string }[] = [
  { id: 'batsmen', label: 'Batsmen' },
  { id: 'bowlers', label: 'Bowlers' },
  { id: 'mvp', label: 'MVP' },
];

const MATCH_FILTERS: { id: MatchFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'live', label: 'Live' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'completed', label: 'Completed' },
];

function seasonStatusStyle(status: SeasonStatus): {
  label: string;
  badgeClass: string;
} {
  switch (status) {
    case 'active':
      return {
        label: 'Active Season',
        badgeClass: 'bg-straw text-deep-green',
      };
    case 'upcoming':
      return {
        label: 'Upcoming',
        badgeClass: 'border border-chalk/30 bg-white/10 text-chalk',
      };
    case 'completed':
      return {
        label: 'Completed',
        badgeClass: 'border border-straw/40 bg-black/30 text-straw',
      };
  }
}

function formatDateHeading(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getDateKey(iso: string): string {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function TournamentPage() {
  const { seasonId } = useParams<{ seasonId?: string }>();
  const navigate = useNavigate();

  const {
    seasons,
    season,
    matches,
    teams,
    standings,
    stats,
    loading,
    error,
  } = useSeasonData(seasonId);

  const [activeTab, setActiveTab] = useState<SeasonTab>('matches');
  const [leaderboardCategory, setLeaderboardCategory] =
    useState<LeaderboardCategory>('batsmen');
  const [matchFilter, setMatchFilter] = useState<MatchFilter>('all');

  useEffect(() => {
    setMatchFilter('all');
  }, [season?.id]);

  const matchCounts = useMemo(
    () => ({
      all: matches.length,
      live: matches.filter((m) => m.status === 'live').length,
      upcoming: matches.filter((m) => m.status === 'upcoming').length,
      completed: matches.filter((m) => m.status === 'completed').length,
    }),
    [matches],
  );

  const groupedMatches = useMemo(() => {
    const filtered =
      matchFilter === 'all'
        ? matches
        : matches.filter((m) => m.status === matchFilter);
    const sorted = [...filtered].sort(
      (a, b) =>
        new Date(a.startTime).getTime() - new Date(b.startTime).getTime() ||
        a.matchNumber - b.matchNumber,
    );
    const groups: { key: string; heading: string; matches: Match[] }[] = [];
    for (const match of sorted) {
      const key = getDateKey(match.startTime);
      let group = groups.find((g) => g.key === key);
      if (!group) {
        group = {
          key,
          heading: formatDateHeading(match.startTime),
          matches: [],
        };
        groups.push(group);
      }
      group.matches.push(match);
    }
    return groups;
  }, [matches, matchFilter]);

  if (loading) {
    return <LoadingSkeleton lines={5} />;
  }

  if (error) {
    return <ErrorState message={error} />;
  }

  if (!season || seasons.length === 0) {
    return (
      <EmptyState
        title="No Tournament Seasons Yet"
        description="A tournament season will appear once created by an administrator."
      />
    );
  }

  const statusMeta = seasonStatusStyle(season.status);
  const { awards, heroes } = stats;
  const leader = standings[0];
  const bestNrrRow =
    standings.length > 0
      ? [...standings].sort((a, b) => b.nrr - a.nrr)[0]
      : null;

  return (
    <div className="space-y-6">
      {/* Hero + Season Switcher */}
      <section className="stadium-hero-bg pitch-stripes overflow-hidden rounded-3xl border border-straw/35 p-5 text-chalk shadow-xl sm:p-6">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-xs font-bold uppercase tracking-[0.2em] text-straw">
                DVPPL Cricket Tournament
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider ${statusMeta.badgeClass}`}
              >
                {statusMeta.label}
              </span>
              <span className="rounded-full border border-chalk/20 bg-black/25 px-2.5 py-0.5 font-scoreboard text-xs font-bold text-chalk/85">
                {season.year}
              </span>
            </div>

            <h1 className="font-display text-4xl font-extrabold uppercase tracking-wide text-chalk sm:text-5xl">
              {season.name}
            </h1>

            {season.description && (
              <p className="max-w-2xl text-sm text-chalk/80">
                {season.description}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-chalk/15 bg-black/30 p-3 backdrop-blur-sm sm:grid-cols-4 sm:gap-4 sm:px-5">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-chalk/60">
                Teams
              </p>
              <p className="font-scoreboard text-2xl font-extrabold text-chalk">
                {teams.length}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-chalk/60">
                Matches
              </p>
              <p className="font-scoreboard text-2xl font-extrabold text-straw">
                {stats.matchesPlayed}/{matches.length}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-chalk/60">
                Total Runs
              </p>
              <p className="font-scoreboard text-2xl font-extrabold text-chalk">
                {stats.totalRuns.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-chalk/60">
                Wickets
              </p>
              <p className="font-scoreboard text-2xl font-extrabold text-straw">
                {stats.totalWickets}
              </p>
            </div>
          </div>
        </div>

        {/* Season Selector Pills */}
        <div
          className="mt-5 flex flex-wrap items-center gap-2 border-t border-chalk/15 pt-4"
          role="navigation"
          aria-label="Select tournament season"
        >
          <span className="mr-1 text-[11px] font-bold uppercase tracking-widest text-chalk/65">
            Seasons:
          </span>
          {seasons.map((item) => {
            const selected = item.id === season.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(`/tournament/${item.id}`)}
                aria-pressed={selected}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 font-display text-sm font-extrabold uppercase tracking-wider transition-all ${
                  selected
                    ? 'bg-straw text-deep-green shadow-md ring-2 ring-white/40'
                    : 'border border-chalk/20 bg-black/25 text-chalk/85 hover:border-straw/50 hover:text-chalk'
                }`}
              >
                <span>{item.name}</span>
                <span
                  className={`rounded-md px-1.5 py-0.5 font-scoreboard text-[11px] font-bold ${
                    selected
                      ? 'bg-deep-green/15 text-deep-green'
                      : 'bg-white/10 text-straw'
                  }`}
                >
                  {item.year}
                </span>
                {item.status === 'active' && (
                  <span
                    className={`h-2 w-2 rounded-full ${
                      selected ? 'bg-ball-red animate-pulse' : 'bg-straw'
                    }`}
                    title="Active season"
                  />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Season Section Tabs: Matches | Leaderboard | Heroes | Points Table */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Season views"
          className="grid w-full grid-cols-2 gap-1 rounded-2xl border border-deep-green/15 bg-white p-1 shadow-sm dark:border-straw/20 dark:bg-[#0B2D22] sm:inline-flex sm:w-auto"
        >
          {SEASON_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`relative rounded-xl px-4 py-2 font-display text-base font-extrabold uppercase tracking-wider transition-colors ${
                  active
                    ? 'text-straw dark:text-deep-green'
                    : 'text-deep-green/75 hover:text-deep-green dark:text-chalk/80 dark:hover:text-chalk'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="season-section-pill"
                    className="absolute inset-0 rounded-xl bg-deep-green dark:bg-straw"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ================================================================= */}
      {/* TAB 1: MATCHES                                                    */}
      {/* ================================================================= */}
      {activeTab === 'matches' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk sm:text-3xl">
                {season.name} Matches
              </h2>
              <p className="text-xs font-medium text-deep-green/70 dark:text-chalk/70">
                Fixtures, live encounters, and completed scorecards for{' '}
                {season.name}
              </p>
            </div>

            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Filter season matches"
            >
              {MATCH_FILTERS.map((opt) => {
                const active = matchFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMatchFilter(opt.id)}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-display text-sm font-bold uppercase tracking-wider transition-colors ${
                      active
                        ? 'bg-deep-green text-straw dark:bg-straw dark:text-deep-green'
                        : 'border border-deep-green/15 bg-white text-deep-green/80 hover:border-deep-green/35 dark:border-straw/20 dark:bg-[#0B2D22] dark:text-chalk/80'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-scoreboard text-xs ${
                        active
                          ? 'bg-white/15 dark:bg-deep-green/15'
                          : 'bg-deep-green/10 dark:bg-black/25'
                      }`}
                    >
                      {matchCounts[opt.id]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {groupedMatches.length === 0 ? (
            <EmptyState
              title={`No ${matchFilter === 'all' ? '' : `${matchFilter} `}Matches in ${season.name}`}
              description="Fixtures scheduled for this season will appear here as soon as they are added by the Admin."
            />
          ) : (
            <div className="space-y-7">
              {groupedMatches.map((group) => (
                <section key={group.key} className="space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-deep-green/15 pb-2 dark:border-straw/20">
                    <h3 className="font-display text-xl font-extrabold uppercase tracking-wide text-deep-green dark:text-straw sm:text-2xl">
                      {group.heading}
                    </h3>
                    <span className="font-scoreboard text-xs font-bold uppercase tracking-wider text-deep-green/60 dark:text-chalk/60">
                      {group.matches.length}{' '}
                      {group.matches.length === 1 ? 'Match' : 'Matches'}
                    </span>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    {group.matches.map((match) => (
                      <MatchCard key={match.id} match={match} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}

          {stats.matchesPlayed > 0 && <TournamentStatsSection stats={stats} />}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: LEADERBOARD (Batsmen | Bowlers | MVP)                      */}
      {/* ================================================================= */}
      {activeTab === 'leaderboard' && (
        <div className="space-y-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk sm:text-3xl">
                {season.name} Leaderboard
              </h2>
              <p className="text-xs font-medium text-deep-green/70 dark:text-chalk/70">
                Top Batsmen, Bowlers, and MVP Impact Rankings across{' '}
                {stats.matchesPlayed} match{stats.matchesPlayed === 1 ? '' : 'es'}
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Leaderboard category"
              className="inline-flex rounded-xl border border-deep-green/15 bg-white p-1 shadow-sm dark:border-straw/20 dark:bg-[#0B2D22]"
            >
              {LEADERBOARD_CATEGORIES.map((cat) => {
                const active = leaderboardCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setLeaderboardCategory(cat.id)}
                    className={`rounded-lg px-4 py-1.5 font-display text-sm font-extrabold uppercase tracking-wider transition-colors ${
                      active
                        ? 'bg-ball-red text-chalk shadow-sm dark:bg-straw dark:text-deep-green'
                        : 'text-deep-green/75 hover:text-deep-green dark:text-chalk/75 dark:hover:text-chalk'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>

          {stats.matchesPlayed === 0 ? (
            <EmptyState
              title={`No Leaderboard Data in ${season.name}`}
              description="Player rankings for Batsmen, Bowlers, and MVP will populate automatically once matches are scored."
            />
          ) : (
            <>
              {/* BATSMEN LEADERBOARD */}
              {leaderboardCategory === 'batsmen' && (
                <>
                  {awards.allBatters.length === 0 ? (
                    <EmptyState
                      title="No Batting Records Yet"
                      description="Batting leaders will appear as soon as balls are scored."
                    />
                  ) : (
                    <div className="space-y-4">
                      {awards.allBatters[0] && (
                        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-straw/60 bg-gradient-to-r from-deep-green to-[#0B3D2E] p-4 text-chalk shadow-md sm:p-5">
                          <div className="flex items-center gap-3.5">
                            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-straw font-scoreboard text-2xl font-extrabold text-deep-green shadow">
                              #1
                            </span>
                            <div>
                              <span className="inline-block rounded-full bg-straw/20 px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-straw">
                                Orange Cap • Leading Run Scorer
                              </span>
                              <Link
                                to={`/players/${awards.allBatters[0].playerId}`}
                                className="mt-1 block font-display text-2xl font-extrabold uppercase tracking-wide text-chalk hover:text-straw sm:text-3xl"
                              >
                                {awards.allBatters[0].name}{' '}
                                <span className="text-base text-straw">
                                  ({awards.allBatters[0].teamShort})
                                </span>
                              </Link>
                            </div>
                          </div>
                          <div className="flex items-baseline gap-4 font-scoreboard">
                            <div className="text-right">
                              <span className="block text-3xl font-extrabold text-straw sm:text-4xl">
                                {awards.allBatters[0].runs}
                              </span>
                              <span className="text-xs font-bold uppercase tracking-wider text-chalk/70">
                                Runs ({awards.allBatters[0].balls}b)
                              </span>
                            </div>
                            <div className="border-l border-chalk/20 pl-4 text-right">
                              <span className="block text-xl font-extrabold text-chalk">
                                {awards.allBatters[0].strikeRate.toFixed(1)}
                              </span>
                              <span className="text-xs font-bold uppercase tracking-wider text-chalk/70">
                                Strike Rate
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      <section className="overflow-hidden rounded-2xl border border-deep-green/15 bg-white shadow-sm dark:border-straw/20 dark:bg-[#0B2D22]">
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                            <thead className="bg-deep-green text-xs uppercase tracking-wider text-chalk dark:bg-[#051812]">
                              <tr>
                                <th className="w-14 px-3 py-3 text-center font-bold">
                                  #
                                </th>
                                <th className="sticky left-0 z-10 bg-deep-green px-4 py-3 font-bold dark:bg-[#051812]">
                                  Batter
                                </th>
                                <th className="px-3 py-3 text-right font-bold">
                                  Inn
                                </th>
                                <th className="px-3 py-3 text-right font-bold">
                                  Runs
                                </th>
                                <th className="px-3 py-3 text-right font-bold">
                                  Balls
                                </th>
                                <th className="px-3 py-3 text-right font-bold">
                                  HS
                                </th>
                                <th className="px-3 py-3 text-right font-bold">
                                  SR
                                </th>
                                <th className="px-4 py-3 text-right font-bold">
                                  4s / 6s
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-deep-green/10 dark:divide-straw/15">
                              {awards.allBatters.map((b, idx) => {
                                const isTop = idx === 0;
                                return (
                                  <tr
                                    key={b.playerId}
                                    className={
                                      isTop
                                        ? 'bg-straw/15 dark:bg-straw/[0.07]'
                                        : 'hover:bg-deep-green/[0.03] dark:hover:bg-white/[0.04]'
                                    }
                                  >
                                    <td className="px-3 py-3 text-center font-scoreboard text-base font-extrabold text-deep-green dark:text-straw">
                                      {idx + 1}
                                    </td>
                                    <td
                                      className={`sticky left-0 z-10 px-4 py-3 shadow-[2px_0_8px_-2px_rgba(0,0,0,0.08)] dark:shadow-[2px_0_8px_-2px_rgba(0,0,0,0.35)] ${
                                        isTop
                                          ? 'bg-[#FCF6E3] dark:bg-[#103628]'
                                          : 'bg-white dark:bg-[#0B2D22]'
                                      }`}
                                    >
                                      <Link
                                        to={`/players/${b.playerId}`}
                                        className="flex items-center gap-2 font-display text-lg font-extrabold uppercase tracking-wide text-deep-green hover:text-ball-red dark:text-chalk dark:hover:text-straw"
                                      >
                                        <TeamBadge
                                          shortName={b.teamShort}
                                          size="xs"
                                          tone={isTop ? 'gold' : 'green'}
                                        />
                                        <span className="truncate">{b.name}</span>
                                      </Link>
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-base text-deep-green/80 dark:text-chalk/80">
                                      {b.innings ?? 1}
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-lg font-extrabold text-deep-green dark:text-straw">
                                      {b.runs}
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-base text-deep-green/80 dark:text-chalk/80">
                                      {b.balls}
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-base font-bold text-deep-green dark:text-chalk">
                                      {b.highScore ?? b.runs}
                                      {b.highScoreNotOut ? '*' : ''}
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-base font-bold text-deep-green/85 dark:text-chalk/85">
                                      {b.strikeRate.toFixed(1)}
                                    </td>
                                    <td className="px-4 py-3 text-right font-scoreboard text-base font-bold text-deep-green dark:text-chalk">
                                      {b.fours} /{' '}
                                      <span className="text-ball-red dark:text-straw">
                                        {b.sixes}
                                      </span>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </section>
                    </div>
                  )}
                </>
              )}

              {/* BOWLERS LEADERBOARD */}
              {leaderboardCategory === 'bowlers' && (
                <>
                  {awards.allBowlers.length === 0 ? (
                    <EmptyState
                      title="No Bowling Records Yet"
                      description="Bowling leaders will appear as soon as overs are bowled."
                    />
                  ) : (
                    <div className="space-y-4">
                      {awards.allBowlers[0] && (
                        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-ball-red/50 bg-gradient-to-r from-[#2D0D14] to-[#0B2D22] p-4 text-chalk shadow-md sm:p-5">
                          <div className="flex items-center gap-3.5">
                            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ball-red font-scoreboard text-2xl font-extrabold text-chalk shadow">
                              #1
                            </span>
                            <div>
                              <span className="inline-block rounded-full bg-ball-red/25 px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-straw">
                                Golden Ball • Leading Wicket Taker
                              </span>
                              <Link
                                to={`/players/${awards.allBowlers[0].playerId}`}
                                className="mt-1 block font-display text-2xl font-extrabold uppercase tracking-wide text-chalk hover:text-straw sm:text-3xl"
                              >
                                {awards.allBowlers[0].name}{' '}
                                <span className="text-base text-straw">
                                  ({awards.allBowlers[0].teamShort})
                                </span>
                              </Link>
                            </div>
                          </div>
                          <div className="flex items-baseline gap-4 font-scoreboard">
                            <div className="text-right">
                              <span className="block text-3xl font-extrabold text-straw sm:text-4xl">
                                {awards.allBowlers[0].wickets}W
                              </span>
                              <span className="text-xs font-bold uppercase tracking-wider text-chalk/70">
                                {awards.allBowlers[0].runsConceded} Runs (
                                {formatOvers(awards.allBowlers[0].balls)} ov)
                              </span>
                            </div>
                            <div className="border-l border-chalk/20 pl-4 text-right">
                              <span className="block text-xl font-extrabold text-chalk">
                                {awards.allBowlers[0].economy < 900
                                  ? awards.allBowlers[0].economy.toFixed(2)
                                  : '0.00'}
                              </span>
                              <span className="text-xs font-bold uppercase tracking-wider text-chalk/70">
                                Economy
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      <section className="overflow-hidden rounded-2xl border border-deep-green/15 bg-white shadow-sm dark:border-straw/20 dark:bg-[#0B2D22]">
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                            <thead className="bg-deep-green text-xs uppercase tracking-wider text-chalk dark:bg-[#051812]">
                              <tr>
                                <th className="w-14 px-3 py-3 text-center font-bold">
                                  #
                                </th>
                                <th className="sticky left-0 z-10 bg-deep-green px-4 py-3 font-bold dark:bg-[#051812]">
                                  Bowler
                                </th>
                                <th className="px-3 py-3 text-right font-bold">
                                  Inn
                                </th>
                                <th className="px-3 py-3 text-right font-bold">
                                  Ov
                                </th>
                                <th className="px-3 py-3 text-right font-bold">
                                  Runs
                                </th>
                                <th className="px-3 py-3 text-right font-bold">
                                  Wkts
                                </th>
                                <th className="px-3 py-3 text-right font-bold">
                                  Best
                                </th>
                                <th className="px-3 py-3 text-right font-bold">
                                  M
                                </th>
                                <th className="px-4 py-3 text-right font-bold">
                                  Econ
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-deep-green/10 dark:divide-straw/15">
                              {awards.allBowlers.map((bw, idx) => {
                                const isTop = idx === 0;
                                return (
                                  <tr
                                    key={bw.playerId}
                                    className={
                                      isTop
                                        ? 'bg-straw/15 dark:bg-straw/[0.07]'
                                        : 'hover:bg-deep-green/[0.03] dark:hover:bg-white/[0.04]'
                                    }
                                  >
                                    <td className="px-3 py-3 text-center font-scoreboard text-base font-extrabold text-deep-green dark:text-straw">
                                      {idx + 1}
                                    </td>
                                    <td
                                      className={`sticky left-0 z-10 px-4 py-3 shadow-[2px_0_8px_-2px_rgba(0,0,0,0.08)] dark:shadow-[2px_0_8px_-2px_rgba(0,0,0,0.35)] ${
                                        isTop
                                          ? 'bg-[#FCF6E3] dark:bg-[#103628]'
                                          : 'bg-white dark:bg-[#0B2D22]'
                                      }`}
                                    >
                                      <Link
                                        to={`/players/${bw.playerId}`}
                                        className="flex items-center gap-2 font-display text-lg font-extrabold uppercase tracking-wide text-deep-green hover:text-ball-red dark:text-chalk dark:hover:text-straw"
                                      >
                                        <TeamBadge
                                          shortName={bw.teamShort}
                                          size="xs"
                                          tone={isTop ? 'red' : 'green'}
                                        />
                                        <span className="truncate">
                                          {bw.name}
                                        </span>
                                      </Link>
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-base text-deep-green/80 dark:text-chalk/80">
                                      {bw.innings ?? 1}
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-base text-deep-green dark:text-chalk">
                                      {formatOvers(bw.balls)}
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-base text-deep-green/85 dark:text-chalk/85">
                                      {bw.runsConceded}
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-lg font-extrabold text-ball-red dark:text-straw">
                                      {bw.wickets}
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-base font-bold text-deep-green dark:text-chalk">
                                      {bw.bestWickets !== undefined
                                        ? `${bw.bestWickets}/${bw.bestRuns ?? 0}`
                                        : `${bw.wickets}/${bw.runsConceded}`}
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-base text-deep-green/75 dark:text-chalk/75">
                                      {bw.maidens}
                                    </td>
                                    <td className="px-4 py-3 text-right font-scoreboard text-base font-bold text-deep-green dark:text-chalk">
                                      {bw.economy < 900
                                        ? bw.economy.toFixed(2)
                                        : '0.00'}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </section>
                    </div>
                  )}
                </>
              )}

              {/* MVP LEADERBOARD */}
              {leaderboardCategory === 'mvp' && (
                <>
                  {awards.allMvps.length === 0 ? (
                    <EmptyState
                      title="No MVP Rankings Yet"
                      description="Impact rankings will calculate once matches begin."
                    />
                  ) : (
                    <div className="space-y-4">
                      {awards.allMvps[0] && (
                        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-straw/70 bg-gradient-to-r from-[#0B3D2E] to-[#153F2B] p-4 text-chalk shadow-md sm:p-5">
                          <div className="flex items-center gap-3.5">
                            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-straw font-scoreboard text-2xl font-extrabold text-deep-green shadow">
                              ★
                            </span>
                            <div>
                              <span className="inline-block rounded-full bg-straw px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-deep-green">
                                MVP Leader • {season.name}
                              </span>
                              <Link
                                to={`/players/${awards.allMvps[0].playerId}`}
                                className="mt-1 block font-display text-2xl font-extrabold uppercase tracking-wide text-chalk hover:text-straw sm:text-3xl"
                              >
                                {awards.allMvps[0].name}{' '}
                                <span className="text-base text-straw">
                                  ({awards.allMvps[0].teamShort})
                                </span>
                              </Link>
                            </div>
                          </div>
                          <div className="flex items-baseline gap-4 font-scoreboard">
                            <div className="text-right">
                              <span className="block text-3xl font-extrabold text-straw sm:text-4xl">
                                {awards.allMvps[0].impactPoints}
                              </span>
                              <span className="text-xs font-bold uppercase tracking-wider text-chalk/70">
                                Impact Points
                              </span>
                            </div>
                            <div className="border-l border-chalk/20 pl-4 text-right text-sm font-bold text-chalk/90">
                              <span className="block">
                                {awards.allMvps[0].runs} Runs (
                                {awards.allMvps[0].balls}b)
                              </span>
                              <span className="block text-straw">
                                {awards.allMvps[0].wickets}/
                                {awards.allMvps[0].runsConceded} Wkts
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      <section className="overflow-hidden rounded-2xl border border-deep-green/15 bg-white shadow-sm dark:border-straw/20 dark:bg-[#0B2D22]">
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                            <thead className="bg-deep-green text-xs uppercase tracking-wider text-chalk dark:bg-[#051812]">
                              <tr>
                                <th className="w-14 px-3 py-3 text-center font-bold">
                                  #
                                </th>
                                <th className="sticky left-0 z-10 bg-deep-green px-4 py-3 font-bold dark:bg-[#051812]">
                                  Player
                                </th>
                                <th className="px-3 py-3 text-right font-bold">
                                  M
                                </th>
                                <th className="px-3 py-3 text-right font-bold">
                                  Bat
                                </th>
                                <th className="px-3 py-3 text-right font-bold">
                                  Bowl
                                </th>
                                <th className="px-3 py-3 text-right font-bold">
                                  4s / 6s
                                </th>
                                <th className="px-4 py-3 text-right font-bold">
                                  Impact Pts
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-deep-green/10 dark:divide-straw/15">
                              {awards.allMvps.map((mvp, idx) => {
                                const isTop = idx === 0;
                                return (
                                  <tr
                                    key={mvp.playerId}
                                    className={
                                      isTop
                                        ? 'bg-straw/15 dark:bg-straw/[0.07]'
                                        : 'hover:bg-deep-green/[0.03] dark:hover:bg-white/[0.04]'
                                    }
                                  >
                                    <td className="px-3 py-3 text-center font-scoreboard text-base font-extrabold text-deep-green dark:text-straw">
                                      {idx + 1}
                                    </td>
                                    <td
                                      className={`sticky left-0 z-10 px-4 py-3 shadow-[2px_0_8px_-2px_rgba(0,0,0,0.08)] dark:shadow-[2px_0_8px_-2px_rgba(0,0,0,0.35)] ${
                                        isTop
                                          ? 'bg-[#FCF6E3] dark:bg-[#103628]'
                                          : 'bg-white dark:bg-[#0B2D22]'
                                      }`}
                                    >
                                      <Link
                                        to={`/players/${mvp.playerId}`}
                                        className="flex items-center gap-2 font-display text-lg font-extrabold uppercase tracking-wide text-deep-green hover:text-ball-red dark:text-chalk dark:hover:text-straw"
                                      >
                                        <TeamBadge
                                          shortName={mvp.teamShort}
                                          size="xs"
                                          tone={isTop ? 'gold' : 'green'}
                                        />
                                        <span className="truncate">
                                          {mvp.name}
                                        </span>
                                      </Link>
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-base text-deep-green/80 dark:text-chalk/80">
                                      {mvp.matches ?? 1}
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-base font-bold text-deep-green dark:text-chalk">
                                      {mvp.runs > 0 || mvp.balls > 0
                                        ? `${mvp.runs}(${mvp.balls})`
                                        : '—'}
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-base font-bold text-ball-red dark:text-straw">
                                      {mvp.bowlingBalls > 0 || mvp.wickets > 0
                                        ? `${mvp.wickets}/${mvp.runsConceded}`
                                        : '—'}
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-base text-deep-green/85 dark:text-chalk/85">
                                      {mvp.fours}/{mvp.sixes}
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                      <span className="inline-flex min-w-[2.5rem] justify-center rounded-lg bg-deep-green/10 px-2.5 py-0.5 font-scoreboard text-lg font-extrabold text-deep-green dark:bg-straw/20 dark:text-straw">
                                        {mvp.impactPoints}
                                      </span>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </section>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: HEROES                                                     */}
      {/* ================================================================= */}
      {activeTab === 'heroes' && (
        <div className="space-y-6">
          <div>
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk sm:text-3xl">
              {season.name} Heroes
            </h2>
            <p className="text-xs font-medium text-deep-green/70 dark:text-chalk/70">
              Match winners, record-breaking spells, power hitters, and Man of
              the Match honors
            </p>
          </div>

          {stats.matchesPlayed === 0 ? (
            <EmptyState
              title={`No Season Heroes Yet in ${season.name}`}
              description="Tournament awards, record innings, and Man of the Match honors will appear once matches are played."
            />
          ) : (
            <>
              <AwardsSpotlight
                title={`${season.name} Trophy Winners`}
                subtitle="Season Honours"
                mvpLabel="Man of the Series"
                mvp={awards.manOfTheTournament}
                bestBatter={awards.bestBatter}
                bestBowler={awards.bestBowler}
              />

              {/* Record Heroes Grid */}
              <section className="space-y-3 rounded-2xl border border-deep-green/15 bg-white p-4 shadow-sm dark:border-straw/20 dark:bg-[#0B2D22] sm:p-5">
                <h3 className="font-display text-xl font-extrabold uppercase tracking-wide text-deep-green dark:text-straw">
                  Season Record Breakers
                </h3>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {heroes.highestScore && (
                    <div className="rounded-2xl border border-straw/45 bg-straw/10 p-4 dark:bg-[#071F17]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-straw px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-deep-green">
                          Highest Score
                        </span>
                        <TeamBadge
                          shortName={heroes.highestScore.teamShort}
                          size="xs"
                          tone="gold"
                        />
                      </div>
                      <Link
                        to={`/players/${heroes.highestScore.playerId}`}
                        className="mt-2 block truncate font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green hover:underline dark:text-chalk"
                      >
                        {heroes.highestScore.name}
                      </Link>
                      <p className="font-scoreboard text-2xl font-extrabold text-ball-red dark:text-straw">
                        {heroes.highestScore.runs}
                        {heroes.highestScore.isOut ? '' : '*'}{' '}
                        <span className="text-sm font-semibold text-deep-green/70 dark:text-chalk/70">
                          ({heroes.highestScore.balls}b •{' '}
                          {heroes.highestScore.fours}×4 •{' '}
                          {heroes.highestScore.sixes}×6)
                        </span>
                      </p>
                      <Link
                        to={`/matches/${heroes.highestScore.matchId}`}
                        className="mt-1 inline-block text-xs font-semibold text-deep-green/70 hover:text-ball-red dark:text-chalk/70 dark:hover:text-straw"
                      >
                        Match {heroes.highestScore.matchNumber} vs{' '}
                        {heroes.highestScore.opponentShort} →
                      </Link>
                    </div>
                  )}

                  {heroes.bestBowling && (
                    <div className="rounded-2xl border border-ball-red/35 bg-ball-red/5 p-4 dark:border-ball-red/40 dark:bg-[#071F17]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-ball-red px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-chalk">
                          Best Bowling Spell
                        </span>
                        <TeamBadge
                          shortName={heroes.bestBowling.teamShort}
                          size="xs"
                          tone="red"
                        />
                      </div>
                      <Link
                        to={`/players/${heroes.bestBowling.playerId}`}
                        className="mt-2 block truncate font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green hover:underline dark:text-chalk"
                      >
                        {heroes.bestBowling.name}
                      </Link>
                      <p className="font-scoreboard text-2xl font-extrabold text-ball-red dark:text-straw">
                        {heroes.bestBowling.wickets}/
                        {heroes.bestBowling.runsConceded}{' '}
                        <span className="text-sm font-semibold text-deep-green/70 dark:text-chalk/70">
                          ({formatOvers(heroes.bestBowling.balls)} ov • Econ{' '}
                          {heroes.bestBowling.economy.toFixed(2)})
                        </span>
                      </p>
                      <Link
                        to={`/matches/${heroes.bestBowling.matchId}`}
                        className="mt-1 inline-block text-xs font-semibold text-deep-green/70 hover:text-ball-red dark:text-chalk/70 dark:hover:text-straw"
                      >
                        Match {heroes.bestBowling.matchNumber} vs{' '}
                        {heroes.bestBowling.opponentShort} →
                      </Link>
                    </div>
                  )}

                  {heroes.mostSixes && (
                    <div className="rounded-2xl border border-deep-green/15 bg-chalk/80 p-4 dark:border-straw/20 dark:bg-[#071F17]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-deep-green/10 px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-deep-green dark:bg-straw/15 dark:text-straw">
                          Sixes King
                        </span>
                        <TeamBadge
                          shortName={heroes.mostSixes.teamShort}
                          size="xs"
                        />
                      </div>
                      <Link
                        to={`/players/${heroes.mostSixes.playerId}`}
                        className="mt-2 block truncate font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green hover:underline dark:text-chalk"
                      >
                        {heroes.mostSixes.name}
                      </Link>
                      <p className="font-scoreboard text-2xl font-extrabold text-ball-red dark:text-straw">
                        {heroes.mostSixes.sixes} Sixes{' '}
                        <span className="text-sm font-semibold text-deep-green/70 dark:text-chalk/70">
                          ({heroes.mostSixes.runs} runs total)
                        </span>
                      </p>
                      <p className="mt-1 text-xs font-semibold text-deep-green/65 dark:text-chalk/65">
                        SR {heroes.mostSixes.strikeRate.toFixed(1)}
                      </p>
                    </div>
                  )}

                  {heroes.mostFours && (
                    <div className="rounded-2xl border border-deep-green/15 bg-chalk/80 p-4 dark:border-straw/20 dark:bg-[#071F17]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-deep-green/10 px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-deep-green dark:bg-straw/15 dark:text-straw">
                          Fours Machine
                        </span>
                        <TeamBadge
                          shortName={heroes.mostFours.teamShort}
                          size="xs"
                        />
                      </div>
                      <Link
                        to={`/players/${heroes.mostFours.playerId}`}
                        className="mt-2 block truncate font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green hover:underline dark:text-chalk"
                      >
                        {heroes.mostFours.name}
                      </Link>
                      <p className="font-scoreboard text-2xl font-extrabold text-deep-green dark:text-straw">
                        {heroes.mostFours.fours} Fours{' '}
                        <span className="text-sm font-semibold text-deep-green/70 dark:text-chalk/70">
                          ({heroes.mostFours.runs} runs total)
                        </span>
                      </p>
                      <p className="mt-1 text-xs font-semibold text-deep-green/65 dark:text-chalk/65">
                        Boundary specialist
                      </p>
                    </div>
                  )}

                  {heroes.bestStrikeRate && (
                    <div className="rounded-2xl border border-deep-green/15 bg-chalk/80 p-4 dark:border-straw/20 dark:bg-[#071F17]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-deep-green/10 px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-deep-green dark:bg-straw/15 dark:text-straw">
                          Power Striker (SR)
                        </span>
                        <TeamBadge
                          shortName={heroes.bestStrikeRate.teamShort}
                          size="xs"
                        />
                      </div>
                      <Link
                        to={`/players/${heroes.bestStrikeRate.playerId}`}
                        className="mt-2 block truncate font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green hover:underline dark:text-chalk"
                      >
                        {heroes.bestStrikeRate.name}
                      </Link>
                      <p className="font-scoreboard text-2xl font-extrabold text-deep-green dark:text-straw">
                        SR {heroes.bestStrikeRate.strikeRate.toFixed(1)}{' '}
                        <span className="text-sm font-semibold text-deep-green/70 dark:text-chalk/70">
                          ({heroes.bestStrikeRate.runs} off{' '}
                          {heroes.bestStrikeRate.balls}b)
                        </span>
                      </p>
                      <p className="mt-1 text-xs font-semibold text-deep-green/65 dark:text-chalk/65">
                        {heroes.bestStrikeRate.fours}×4 •{' '}
                        {heroes.bestStrikeRate.sixes}×6
                      </p>
                    </div>
                  )}

                  {heroes.bestEconomy && (
                    <div className="rounded-2xl border border-deep-green/15 bg-chalk/80 p-4 dark:border-straw/20 dark:bg-[#071F17]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-deep-green/10 px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-deep-green dark:bg-straw/15 dark:text-straw">
                          Miserly Economy
                        </span>
                        <TeamBadge
                          shortName={heroes.bestEconomy.teamShort}
                          size="xs"
                        />
                      </div>
                      <Link
                        to={`/players/${heroes.bestEconomy.playerId}`}
                        className="mt-2 block truncate font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green hover:underline dark:text-chalk"
                      >
                        {heroes.bestEconomy.name}
                      </Link>
                      <p className="font-scoreboard text-2xl font-extrabold text-deep-green dark:text-straw">
                        {heroes.bestEconomy.economy.toFixed(2)} Econ{' '}
                        <span className="text-sm font-semibold text-deep-green/70 dark:text-chalk/70">
                          ({heroes.bestEconomy.wickets}/
                          {heroes.bestEconomy.runsConceded} in{' '}
                          {formatOvers(heroes.bestEconomy.balls)} ov)
                        </span>
                      </p>
                      <p className="mt-1 text-xs font-semibold text-deep-green/65 dark:text-chalk/65">
                        Tightest spell in {season.name}
                      </p>
                    </div>
                  )}
                </div>
              </section>

              {/* Season Milestones */}
              {heroes.milestones.length > 0 && (
                <section className="space-y-3 rounded-2xl border border-deep-green/15 bg-white p-4 shadow-sm dark:border-straw/20 dark:bg-[#0B2D22] sm:p-5">
                  <h3 className="font-display text-xl font-extrabold uppercase tracking-wide text-deep-green dark:text-straw">
                    Impact Milestones (30+ &amp; 3W+ Hauls)
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {heroes.milestones.map((m, idx) => (
                      <div
                        key={`${m.matchId}-${m.playerId}-${m.kind}-${idx}`}
                        className="flex items-center justify-between gap-3 rounded-xl border border-deep-green/15 bg-chalk/75 px-3.5 py-3 dark:border-straw/20 dark:bg-[#071F17]"
                      >
                        <div className="min-w-0">
                          <span
                            className={`inline-block rounded-md px-2 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider ${
                              m.kind === 'fifty'
                                ? 'bg-straw text-deep-green'
                                : m.kind === 'threeWickets'
                                  ? 'bg-ball-red text-chalk'
                                  : 'bg-deep-green/15 text-deep-green dark:bg-straw/20 dark:text-straw'
                            }`}
                          >
                            {m.label} • Match {m.matchNumber}
                          </span>
                          <Link
                            to={`/players/${m.playerId}`}
                            className="mt-1 block truncate font-display text-lg font-extrabold uppercase text-deep-green hover:underline dark:text-chalk"
                          >
                            {m.name} ({m.teamShort})
                          </Link>
                          <p className="font-scoreboard text-sm font-bold text-deep-green/80 dark:text-straw">
                            {m.detail}
                          </p>
                        </div>
                        <Link
                          to={`/matches/${m.matchId}`}
                          className="shrink-0 rounded-lg border border-deep-green/20 px-2.5 py-1 text-[11px] font-bold uppercase text-deep-green hover:bg-deep-green/5 dark:border-straw/25 dark:text-straw"
                        >
                          Card →
                        </Link>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Match-by-Match Man of the Match Honor Roll */}
              {heroes.motmWinners.length > 0 && (
                <section className="space-y-3 rounded-2xl border border-deep-green/15 bg-white p-4 shadow-sm dark:border-straw/20 dark:bg-[#0B2D22] sm:p-5">
                  <h3 className="font-display text-xl font-extrabold uppercase tracking-wide text-deep-green dark:text-straw">
                    Man of the Match Honor Roll
                  </h3>
                  <div className="divide-y divide-deep-green/10 dark:divide-straw/15">
                    {heroes.motmWinners.map((item) => (
                      <div
                        key={item.matchId}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <TeamBadge
                            shortName={item.mvp.teamShort}
                            size="sm"
                            tone="gold"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                to={`/players/${item.mvp.playerId}`}
                                className="truncate font-display text-xl font-extrabold uppercase tracking-wide text-deep-green hover:text-ball-red dark:text-chalk dark:hover:text-straw"
                              >
                                ★ {item.mvp.name}
                              </Link>
                              <span className="rounded-md bg-deep-green/10 px-2 py-0.5 font-scoreboard text-xs font-bold text-deep-green dark:bg-straw/15 dark:text-straw">
                                Match {item.matchNumber}: {item.teamAShort} vs{' '}
                                {item.teamBShort}
                              </span>
                            </div>
                            <p className="text-xs text-deep-green/70 dark:text-chalk/70">
                              {item.result}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-scoreboard text-sm font-extrabold text-deep-green dark:text-straw">
                            {item.mvp.runs > 0 || item.mvp.balls > 0
                              ? `${item.mvp.runs}(${item.mvp.balls})`
                              : ''}
                            {(item.mvp.runs > 0 || item.mvp.balls > 0) &&
                            (item.mvp.bowlingBalls > 0 || item.mvp.wickets > 0)
                              ? ' • '
                              : ''}
                            {item.mvp.bowlingBalls > 0 || item.mvp.wickets > 0
                              ? `${item.mvp.wickets}/${item.mvp.runsConceded}`
                              : ''}
                          </span>
                          <Link
                            to={`/matches/${item.matchId}`}
                            className="rounded-lg border border-deep-green/20 px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wider text-deep-green hover:border-deep-green/40 dark:border-straw/25 dark:text-straw"
                          >
                            Scorecard →
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: POINTS TABLE                                               */}
      {/* ================================================================= */}
      {activeTab === 'points' && (
        <div className="space-y-6">
          <div>
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk sm:text-3xl">
              {season.name} Points Table
            </h2>
            <p className="text-xs font-medium text-deep-green/70 dark:text-chalk/70">
              Standings computed from {season.name} completed matches • T10 Net
              Run Rate rules
            </p>
          </div>

          {standings.length === 0 ? (
            <EmptyState
              title={`No Standings in ${season.name} Yet`}
              description="Assign teams or schedule matches in this season via Admin to populate its Points Table."
            />
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-deep-green/15 bg-white p-4 shadow-sm dark:border-straw/20 dark:bg-[#0B2D22]">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-deep-green/60 dark:text-straw/75">
                    Table Leader
                  </p>
                  <p className="mt-1 truncate font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                    {leader?.teamName ?? '—'}
                  </p>
                  <p className="font-scoreboard text-sm font-bold text-deep-green/75 dark:text-straw">
                    {leader?.points ?? 0} pts • {leader?.won ?? 0}W
                  </p>
                </div>

                <div className="rounded-2xl border border-deep-green/15 bg-white p-4 shadow-sm dark:border-straw/20 dark:bg-[#0B2D22]">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-deep-green/60 dark:text-straw/75">
                    Best Net Run Rate
                  </p>
                  <p className="mt-1 truncate font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                    {bestNrrRow?.teamName ?? '—'}
                  </p>
                  <p className="font-scoreboard text-sm font-bold text-deep-green/75 dark:text-straw">
                    {bestNrrRow ? formatNrr(bestNrrRow.nrr) : '0.000'}
                  </p>
                </div>

                <div className="rounded-2xl border border-deep-green/15 bg-white p-4 shadow-sm dark:border-straw/20 dark:bg-[#0B2D22]">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-deep-green/60 dark:text-straw/75">
                    Completed Matches
                  </p>
                  <p className="mt-1 font-scoreboard text-3xl font-extrabold leading-none text-deep-green dark:text-straw">
                    {matchCounts.completed}
                  </p>
                  <p className="mt-1 text-xs font-medium text-deep-green/65 dark:text-chalk/65">
                    {standings.length} participating squads
                  </p>
                </div>
              </div>

              <PointsTable standings={standings} />

              {stats.matchesPlayed > 0 && (
                <TournamentStatsSection stats={stats} />
              )}
            </>
          )}
        </div>
      )}

      {/* Sponsors */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-deep-green/15 bg-white px-4 py-3 shadow-sm dark:border-straw/20 dark:bg-[#0B2D22]">
        <span className="text-xs font-bold uppercase tracking-widest text-deep-green/70 dark:text-straw/80">
          Tournament Sponsors
        </span>
        <div className="flex flex-wrap items-center gap-3">
          <SponsorSlot name="Vidya Sagar" label="Match Sponsor" />
          <SponsorSlot name="Satish" label="Powered By" />
        </div>
      </section>
    </div>
  );
}
