import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { MatchCard } from '../components/MatchCard';
import { AwardsSpotlight } from '../components/MatchAwardsCard';
import { PartnerShowcase } from '../components/PartnerShowcase';
import { PointsTable } from '../components/PointsTable';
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

type SeasonTab = 'matches' | 'groups' | 'leaderboard' | 'heroes' | 'points';
type LeaderboardCategory = 'batsmen' | 'bowlers' | 'mvp';
type MatchFilter = 'all' | MatchStatus;

const SEASON_TABS: { id: SeasonTab; label: string }[] = [
  { id: 'matches', label: 'Matches' },
  { id: 'groups', label: 'Groups' },
  { id: 'points', label: 'Points Table' },
  { id: 'leaderboard', label: 'Leaderboard' },
  { id: 'heroes', label: 'Heroes' },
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
        badgeClass: 'bg-[#FFC233] text-[#0B1B3A]',
      };
    case 'upcoming':
      return {
        label: 'Upcoming',
        badgeClass: 'border border-white/25 bg-white/10 text-[#F7F9FF]',
      };
    case 'completed':
      return {
        label: 'Completed',
        badgeClass: 'border border-[#FFC233]/40 bg-[#0B1B3A]/70 text-[#FFC233]',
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
    groupSections,
    stats,
    loading,
    error,
  } = useSeasonData(seasonId);

  const [activeTab, setActiveTab] = useState<SeasonTab>('matches');
  const [leaderboardCategory, setLeaderboardCategory] =
    useState<LeaderboardCategory>('batsmen');
  const [matchFilter, setMatchFilter] = useState<MatchFilter>('all');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [pointsGroupFilter, setPointsGroupFilter] = useState<string>('all');
  const [selectedGroupView, setSelectedGroupView] = useState<string>('all');
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    setMatchFilter('all');
    setGroupFilter('all');
    setPointsGroupFilter('all');
    setSelectedGroupView('all');
  }, [season?.id]);

  const availableGroups = useMemo(
    () =>
      (['A', 'B', 'C', 'D'] as const).filter((g) =>
        matches.some((m) => m.group === g),
      ),
    [matches],
  );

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
    const statusFiltered =
      matchFilter === 'all'
        ? matches
        : matches.filter((m) => m.status === matchFilter);
    const filtered =
      groupFilter === 'all'
        ? statusFiltered
        : statusFiltered.filter((m) => m.group === groupFilter);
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
  }, [matches, matchFilter, groupFilter]);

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
    <div className="space-y-5 sm:space-y-6">
      {/* Hero + Season Switcher */}
      <section className="stadium-hero-bg pitch-stripes shimmer-sweep relative overflow-hidden rounded-3xl border border-[#FFC233]/35 text-[#F7F9FF] shadow-2xl">
        <div
          aria-hidden="true"
          className="h-1.5 w-full bg-gradient-to-r from-[#FFC233] via-[#E5332A] to-[#FFC233]"
        />
        <div className="p-4 sm:p-6">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFC233]/35 bg-[#0B1B3A]/80 px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#FFC233] backdrop-blur-sm">
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[#FFC233]"
                    aria-hidden="true"
                  />
                  DVPPL Cricket Tournament
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider ${statusMeta.badgeClass}`}
                >
                  {statusMeta.label}
                </span>
                <span className="rounded-full border border-white/20 bg-[#0B1B3A]/75 px-2.5 py-0.5 font-scoreboard text-xs font-bold tabular-nums text-[#F7F9FF]/90">
                  {season.year}
                </span>
              </div>

              <h1 className="font-display text-3xl font-extrabold uppercase tracking-wide text-[#F7F9FF] sm:text-5xl">
                {season.name}
              </h1>

              {season.description && (
                <p className="max-w-2xl text-xs text-[#F7F9FF]/80 sm:text-sm">
                  {season.description}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/15 bg-[#132A55]/75 p-2.5 backdrop-blur-md sm:grid-cols-4 sm:gap-4 sm:px-5 sm:py-3">
              <div className="rounded-xl bg-black/20 px-2.5 py-1.5 sm:bg-transparent sm:p-0">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#F7F9FF]/65">
                  Teams
                </p>
                <p className="font-scoreboard text-2xl font-extrabold tabular-nums text-[#F7F9FF]">
                  {teams.length}
                </p>
              </div>
              <div className="rounded-xl bg-black/20 px-2.5 py-1.5 sm:bg-transparent sm:p-0">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#F7F9FF]/65">
                  Matches
                </p>
                <p className="font-scoreboard text-2xl font-extrabold tabular-nums text-[#FFC233]">
                  {stats.matchesPlayed}/{matches.length}
                </p>
              </div>
              <div className="rounded-xl bg-black/20 px-2.5 py-1.5 sm:bg-transparent sm:p-0">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#F7F9FF]/65">
                  Total Runs
                </p>
                <p className="font-scoreboard text-2xl font-extrabold tabular-nums text-[#F7F9FF]">
                  {stats.totalRuns.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl bg-black/20 px-2.5 py-1.5 sm:bg-transparent sm:p-0">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#F7F9FF]/65">
                  Wickets
                </p>
                <p className="font-scoreboard text-2xl font-extrabold tabular-nums text-[#FFC233]">
                  {stats.totalWickets}
                </p>
              </div>
            </div>
          </div>

          {/* Season Selector Pills (Mobile Horizontal Snap Bar) */}
          <div
            className="mt-4 flex items-center gap-2 overflow-x-auto border-t border-white/15 pt-3.5 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap"
            role="navigation"
            aria-label="Select tournament season"
          >
            <span className="shrink-0 text-[11px] font-bold uppercase tracking-widest text-[#F7F9FF]/65">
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
                  className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl px-3 py-1.5 font-display text-sm font-extrabold uppercase tracking-wider transition-all ${
                    selected
                      ? 'bg-[#FFC233] text-[#0B1B3A] shadow-md ring-2 ring-white/40'
                      : 'border border-white/20 bg-[#132A55]/85 text-[#F7F9FF]/85 hover:border-[#FFC233]/50 hover:text-[#F7F9FF]'
                  }`}
                >
                  <span>{item.name}</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-scoreboard text-[11px] font-bold tabular-nums ${
                      selected
                        ? 'bg-[#0B1B3A]/20 text-[#0B1B3A]'
                        : 'bg-white/10 text-[#FFC233]'
                    }`}
                  >
                    {item.year}
                  </span>
                  {item.status === 'active' && (
                    <span
                      className={`h-2 w-2 rounded-full ${
                        selected ? 'bg-[#E5332A] animate-pulse' : 'bg-[#FFC233]'
                      }`}
                      title="Active season"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Mobile-First Scrollable 5-Tab Season Dock */}
      <div
        role="tablist"
        aria-label="Season views"
        className="flex items-center gap-1 overflow-x-auto rounded-2xl border border-white/15 bg-[#132A55]/95 p-1 shadow-md backdrop-blur-md [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:inline-flex"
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
              className={`relative flex min-h-[44px] shrink-0 items-center justify-center rounded-xl px-3.5 py-2 text-center font-display text-xs font-extrabold uppercase tracking-wider transition-colors sm:px-5 sm:text-sm ${
                active
                  ? 'text-[#0B1B3A]'
                  : 'text-[#F7F9FF]/75 hover:text-[#F7F9FF]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="season-section-pill"
                  className="absolute inset-0 rounded-xl bg-[#FFC233] shadow-sm"
                  transition={
                    prefersReducedMotion
                      ? { duration: 0.08 }
                      : { type: 'spring', stiffness: 420, damping: 32 }
                  }
                />
              )}
              <span className="relative z-10 whitespace-nowrap">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* TAB 1: MATCHES                                                    */}
      {/* ================================================================= */}
      {activeTab === 'matches' && (
        <div className="space-y-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF] sm:text-3xl">
                {season.name} Matches
              </h2>
              <p className="text-xs font-medium text-[#F7F9FF]/70">
                Fixtures, live encounters, and completed scorecards for{' '}
                {season.name}
              </p>
            </div>

            <div
              className="grid grid-cols-4 gap-1 rounded-2xl border border-white/15 bg-[#132A55]/95 p-1 shadow-md backdrop-blur-md sm:inline-grid sm:w-auto"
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
                    className={`flex min-h-[44px] items-center justify-center gap-1 rounded-xl px-1.5 py-1.5 font-display text-[11px] font-extrabold uppercase tracking-wide transition-colors sm:px-3.5 sm:text-sm sm:tracking-wider ${
                      active
                        ? 'bg-[#FFC233] text-[#0B1B3A] shadow-sm'
                        : 'text-[#F7F9FF]/80 hover:text-[#F7F9FF]'
                    }`}
                  >
                    <span className="whitespace-nowrap">{opt.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-scoreboard text-[10px] leading-none tabular-nums sm:text-xs ${
                        active
                          ? 'bg-[#0B1B3A]/20 text-[#0B1B3A]'
                          : 'bg-[#0B1B3A]/60 text-[#FFC233]'
                      }`}
                    >
                      {matchCounts[opt.id]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {availableGroups.length > 0 && (
            <div
              className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap"
              role="group"
              aria-label="Filter season matches by group"
            >
              <button
                type="button"
                onClick={() => setGroupFilter('all')}
                className={`min-h-[44px] shrink-0 rounded-xl px-3.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                  groupFilter === 'all'
                    ? 'bg-[#FFC233] text-[#0B1B3A] shadow-sm'
                    : 'border border-white/15 bg-[#132A55]/90 text-[#F7F9FF]/80 hover:border-[#FFC233]/40'
                }`}
              >
                All Groups
              </button>
              {availableGroups.map((g) => {
                const active = groupFilter === g;
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGroupFilter(g)}
                    className={`min-h-[44px] shrink-0 rounded-xl px-3.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                      active
                        ? 'bg-[#FFC233] text-[#0B1B3A] shadow-sm'
                        : 'border border-white/15 bg-[#132A55]/90 text-[#F7F9FF]/80 hover:border-[#FFC233]/40'
                    }`}
                  >
                    Group {g}
                  </button>
                );
              })}
            </div>
          )}

          {groupedMatches.length === 0 ? (
            <EmptyState
              title={`No ${matchFilter === 'all' ? '' : `${matchFilter} `}Matches in ${season.name}`}
              description="Fixtures scheduled for this season will appear here as soon as they are added by the Admin."
            />
          ) : (
            <div className="space-y-6">
              {groupedMatches.map((group) => (
                <section key={group.key} className="space-y-3">
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-[#132A55]/90 px-3.5 py-2.5 shadow-sm">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-6 w-1 shrink-0 rounded-full bg-[#FFC233]"
                        aria-hidden="true"
                      />
                      <h3 className="truncate font-display text-lg font-extrabold uppercase tracking-wide text-[#F7F9FF] sm:text-xl">
                        {group.heading}
                      </h3>
                    </div>
                    <span className="shrink-0 rounded-full border border-[#FFC233]/30 bg-[#0B1B3A] px-2.5 py-0.5 font-scoreboard text-xs font-bold uppercase tracking-wider tabular-nums text-[#FFC233]">
                      {group.matches.length}{' '}
                      {group.matches.length === 1 ? 'Match' : 'Matches'}
                    </span>
                  </div>

                  <div className="grid gap-3.5 md:grid-cols-2">
                    {group.matches.map((match) => (
                      <MatchCard key={match.id} match={match} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}

          {teams.length > 0 && stats.matchesPlayed === 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-[#132A55]/90 px-3.5 py-2.5 shadow-sm">
                <div className="flex items-center gap-2">
                  <span
                    className="h-5 w-1 rounded-full bg-[#FFC233]"
                    aria-hidden="true"
                  />
                  <h3 className="font-display text-lg font-extrabold uppercase tracking-wider text-[#F7F9FF] sm:text-xl">
                    Clubs in {season.name}
                  </h3>
                </div>
                <Link
                  to="/teams"
                  className="inline-flex min-h-[44px] items-center font-display text-xs font-extrabold uppercase tracking-wider text-[#FFC233] hover:underline"
                >
                  All Squads →
                </Link>
              </div>
              <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:grid sm:grid-cols-2 sm:overflow-visible lg:grid-cols-3">
                {teams.map((t) => (
                  <Link
                    key={t.id}
                    to={`/teams/${t.id}`}
                    className="group flex min-w-[220px] snap-start items-center justify-between gap-3 rounded-2xl border border-white/15 bg-[#132A55]/90 p-3 shadow-md transition-colors hover:border-[#FFC233]/55 sm:min-w-0"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <TeamBadge
                        shortName={t.shortName}
                        name={t.name}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-display text-lg font-extrabold uppercase text-[#F7F9FF] group-hover:text-[#FFC233]">
                          {t.name}
                        </p>
                        <p className="truncate text-[11px] font-semibold text-[#F7F9FF]/65">
                          {t.village}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-lg bg-[#0B1B3A] px-2 py-0.5 font-scoreboard text-xs font-bold tabular-nums text-[#FFC233]">
                      {t.players.length}P
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {stats.matchesPlayed > 0 && <TournamentStatsSection stats={stats} />}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: GROUPS (Per-Season Groups & Teams Directory)               */}
      {/* ================================================================= */}
      {activeTab === 'groups' && (
        <div className="space-y-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF] sm:text-3xl">
                {season.name} Groups &amp; Teams
              </h2>
              <p className="text-xs font-medium text-[#F7F9FF]/70">
                Participating teams organized by group for {season.name} ({season.year})
              </p>
            </div>

            {groupSections.length > 0 && (
              <div
                className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                role="group"
                aria-label="Filter groups view"
              >
                <button
                  type="button"
                  onClick={() => setSelectedGroupView('all')}
                  className={`min-h-[44px] shrink-0 rounded-xl px-3.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                    selectedGroupView === 'all'
                      ? 'bg-[#FFC233] text-[#0B1B3A] shadow-sm'
                      : 'border border-white/15 bg-[#132A55]/90 text-[#F7F9FF]/80'
                  }`}
                >
                  All Groups ({groupSections.length})
                </button>
                {groupSections.map((sec) => (
                  <button
                    key={sec.group}
                    type="button"
                    onClick={() => setSelectedGroupView(sec.group)}
                    className={`min-h-[44px] shrink-0 rounded-xl px-3.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                      selectedGroupView === sec.group
                        ? 'bg-[#FFC233] text-[#0B1B3A] shadow-sm'
                        : 'border border-white/15 bg-[#132A55]/90 text-[#F7F9FF]/80'
                    }`}
                  >
                    {sec.label} ({sec.teams.length})
                  </button>
                ))}
              </div>
            )}
          </div>

          {groupSections.length === 0 ? (
            teams.length === 0 ? (
              <EmptyState
                title={`No Groups or Teams in ${season.name}`}
                description="Assign teams to Groups A, B, C, or D in Admin -> Seasons to view grouped teams and separated standings."
              />
            ) : (
              <div className="space-y-4">
                <div className="rounded-2xl border border-[#FFC233]/35 bg-[#132A55]/90 px-4 py-3 text-xs font-semibold text-[#FFC233]">
                  Groups (A / B / C / D) are not configured for {season.name} yet. Set each team&apos;s group in <strong>Admin → Seasons</strong> to group teams and split the Points Table.
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {teams.map((t) => (
                    <Link
                      key={t.id}
                      to={`/teams/${t.id}`}
                      className="group flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-white/15 bg-[#132A55]/90 p-3.5 shadow-md transition-colors hover:border-[#FFC233]/55"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <TeamBadge shortName={t.shortName} name={t.name} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-display text-xl font-extrabold uppercase leading-tight text-[#F7F9FF] group-hover:text-[#FFC233]" title={t.name}>
                            {t.name}
                          </p>
                          <p className="truncate text-xs font-semibold text-[#F7F9FF]/65">
                            {t.village} • {t.players.length} Players
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-extrabold uppercase text-[#FFC233]">
                        Squad →
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {groupSections
                .filter(
                  (sec) =>
                    selectedGroupView === 'all' ||
                    sec.group === selectedGroupView,
                )
                .map((sec) => {
                  const standingByTeamId = new Map(
                    sec.standings.map((row) => [row.teamId, row]),
                  );
                  return (
                    <section
                      key={sec.group}
                      className="overflow-hidden rounded-2xl border border-white/15 bg-[#132A55]/95 shadow-lg"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#0B1B3A] px-4 py-3 text-[#F7F9FF]">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FFC233] font-display text-lg font-extrabold text-[#0B1B3A] shadow-sm">
                            {sec.group}
                          </span>
                          <div className="min-w-0">
                            <h3 className="truncate font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF] leading-none">
                              {sec.label}
                            </h3>
                            <p className="mt-0.5 truncate text-[11px] font-semibold text-[#FFC233]/90 tabular-nums">
                              {sec.teams.length} Team
                              {sec.teams.length === 1 ? '' : 's'} •{' '}
                              {sec.matches.length} Match
                              {sec.matches.length === 1 ? '' : 'es'}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setPointsGroupFilter(sec.group);
                              setActiveTab('points');
                            }}
                            className="min-h-[36px] rounded-lg border border-[#FFC233]/40 bg-[#132A55] px-2.5 py-1 font-display text-[11px] font-extrabold uppercase tracking-wider text-[#FFC233] transition-colors hover:bg-[#FFC233] hover:text-[#0B1B3A]"
                          >
                            Table →
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setGroupFilter(sec.group);
                              setActiveTab('matches');
                            }}
                            className="min-h-[36px] rounded-lg bg-[#FFC233] px-2.5 py-1 font-display text-[11px] font-extrabold uppercase tracking-wider text-[#0B1B3A] transition-opacity hover:opacity-90"
                          >
                            Matches →
                          </button>
                        </div>
                      </div>

                      {sec.teams.length === 0 ? (
                        <div className="p-4 text-xs font-medium text-[#F7F9FF]/70">
                          No teams assigned to {sec.label} in {season.name} yet.
                        </div>
                      ) : (
                        <ul className="divide-y divide-white/10">
                          {sec.teams.map((team, tIdx) => {
                            const row = standingByTeamId.get(team.id);
                            const captain = team.players.find(
                              (p) => p.isCaptain,
                            );
                            return (
                              <li key={team.id}>
                                <Link
                                  to={`/teams/${team.id}`}
                                  className="group flex min-h-[56px] items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-white/[0.04]"
                                >
                                  <div className="flex min-w-0 flex-1 items-center gap-3">
                                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#0B1B3A] font-scoreboard text-xs font-extrabold tabular-nums text-[#FFC233] ring-1 ring-white/10">
                                      {row?.rank ?? tIdx + 1}
                                    </span>
                                    <TeamBadge
                                      shortName={team.shortName}
                                      name={team.name}
                                      size="sm"
                                      tone={
                                        row && row.rank <= 2 && row.played > 0
                                          ? 'gold'
                                          : 'green'
                                      }
                                    />
                                    <div className="min-w-0 flex-1">
                                      <p className="truncate font-display text-lg font-extrabold uppercase leading-tight tracking-wide text-[#F7F9FF] group-hover:text-[#FFC233] sm:text-xl" title={team.name}>
                                        {team.name}
                                      </p>
                                      <p className="truncate text-[11px] font-semibold text-[#F7F9FF]/65">
                                        {team.village}
                                        {captain
                                          ? ` • C: ${captain.name}`
                                          : ''}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="shrink-0 text-right">
                                    {row && row.played > 0 ? (
                                      <>
                                        <span className="block font-scoreboard text-base font-extrabold tabular-nums text-[#FFC233]">
                                          {row.points} pts
                                        </span>
                                        <span className="block font-scoreboard text-[11px] font-semibold tabular-nums text-[#F7F9FF]/70">
                                          {row.won}W-{row.lost}L
                                        </span>
                                      </>
                                    ) : (
                                      <span className="rounded-lg bg-[#0B1B3A] px-2 py-0.5 font-scoreboard text-xs font-bold tabular-nums text-[#FFC233]">
                                        {team.players.length}P
                                      </span>
                                    )}
                                  </div>
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </section>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: LEADERBOARD (Batsmen | Bowlers | MVP)                      */}
      {/* ================================================================= */}
      {activeTab === 'leaderboard' && (
        <div className="space-y-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF] sm:text-3xl">
                {season.name} Leaderboard
              </h2>
              <p className="text-xs font-medium text-[#F7F9FF]/70">
                Top Batsmen, Bowlers, and MVP Impact Rankings across{' '}
                {stats.matchesPlayed} match{stats.matchesPlayed === 1 ? '' : 'es'}
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Leaderboard category"
              className="grid w-full grid-cols-3 gap-1 rounded-2xl border border-white/15 bg-[#132A55]/95 p-1 shadow-md backdrop-blur-md sm:inline-grid sm:w-auto"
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
                    className={`min-h-[44px] rounded-xl px-3 py-1.5 font-display text-sm font-extrabold uppercase tracking-wider transition-colors sm:px-5 ${
                      active
                        ? 'bg-[#FFC233] text-[#0B1B3A] shadow-sm'
                        : 'text-[#F7F9FF]/80 hover:text-[#F7F9FF]'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>

          {stats.matchesPlayed === 0 ? (
            <div className="space-y-4">
              <div className="stadium-hero-bg pitch-stripes rounded-3xl border border-[#FFC233]/30 p-5 text-[#F7F9FF] shadow-xl">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFC233] px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-[#0B1B3A]">
                  Season Race Open
                </span>
                <h3 className="mt-2 font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF] sm:text-3xl">
                  {season.name} Championship Caps &amp; Trophies
                </h3>
                <p className="mt-1 text-xs text-[#F7F9FF]/80 sm:text-sm">
                  Rankings update live ball-by-ball once the opening match gets underway ({matches.length} scheduled fixture{matches.length === 1 ? '' : 's'} ready).
                </p>

                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-[#FFC233]/40 bg-[#132A55]/90 p-4">
                    <span className="rounded-full bg-[#FFC233] px-2.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-[#0B1B3A]">
                      Orange Cap
                    </span>
                    <p className="mt-2 font-display text-xl font-extrabold uppercase text-[#F7F9FF]">
                      Top Run Scorer
                    </p>
                    <p className="mt-0.5 text-xs text-[#F7F9FF]/70">
                      Tracks runs, strike rate, 4s &amp; 6s across {season.name}.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#E5332A]/45 bg-[#132A55]/90 p-4">
                    <span className="rounded-full bg-[#E5332A] px-2.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-[#F7F9FF]">
                      Golden Ball
                    </span>
                    <p className="mt-2 font-display text-xl font-extrabold uppercase text-[#F7F9FF]">
                      Leading Wicket Taker
                    </p>
                    <p className="mt-0.5 text-xs text-[#F7F9FF]/70">
                      Tracks wickets, best bowling figures &amp; economy.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#1FA66A]/45 bg-[#132A55]/90 p-4">
                    <span className="rounded-full bg-[#1FA66A]/25 px-2.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-[#6EE7B7]">
                      ★ MVP Crown
                    </span>
                    <p className="mt-2 font-display text-xl font-extrabold uppercase text-[#F7F9FF]">
                      Most Valuable Player
                    </p>
                    <p className="mt-0.5 text-xs text-[#F7F9FF]/70">
                      Combined batting, bowling, boundary &amp; impact points.
                    </p>
                  </div>
                </div>
              </div>
            </div>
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
                        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#FFC233]/55 bg-gradient-to-r from-[#132A55] to-[#0B1B3A] p-4 text-[#F7F9FF] shadow-lg sm:p-5">
                          <div className="flex min-w-0 items-center gap-3.5">
                            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FFC233] font-scoreboard text-2xl font-extrabold text-[#0B1B3A] shadow">
                              #1
                            </span>
                            <div className="min-w-0">
                              <span className="inline-block rounded-full bg-[#FFC233]/20 px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-[#FFC233]">
                                Orange Cap • Leading Run Scorer
                              </span>
                              <Link
                                to={`/players/${awards.allBatters[0].playerId}`}
                                className="mt-1 block truncate font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF] hover:text-[#FFC233] sm:text-3xl"
                              >
                                {awards.allBatters[0].name}{' '}
                                <span className="text-base text-[#FFC233]">
                                  ({awards.allBatters[0].teamShort})
                                </span>
                              </Link>
                            </div>
                          </div>
                          <div className="flex items-baseline gap-4 font-scoreboard tabular-nums">
                            <div className="text-right">
                              <span className="block text-3xl font-extrabold text-[#FFC233] sm:text-4xl">
                                {awards.allBatters[0].runs}
                              </span>
                              <span className="text-xs font-bold uppercase tracking-wider text-[#F7F9FF]/70">
                                Runs ({awards.allBatters[0].balls}b)
                              </span>
                            </div>
                            <div className="border-l border-white/15 pl-4 text-right">
                              <span className="block text-xl font-extrabold text-[#F7F9FF]">
                                {awards.allBatters[0].strikeRate.toFixed(1)}
                              </span>
                              <span className="text-xs font-bold uppercase tracking-wider text-[#F7F9FF]/70">
                                Strike Rate
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Mobile Card Stack (no horizontal scroll needed on phones) */}
                      <div className="space-y-2.5 md:hidden">
                        {awards.allBatters.map((b, idx) => (
                          <Link
                            key={b.playerId}
                            to={`/players/${b.playerId}`}
                            className={`block min-w-0 rounded-2xl border p-3.5 shadow-md ${
                              idx === 0
                                ? 'border-[#FFC233]/50 bg-[#FFC233]/12'
                                : 'border-white/12 bg-[#132A55]/90'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                                <span
                                  className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-scoreboard text-sm font-extrabold tabular-nums ${
                                    idx === 0
                                      ? 'bg-[#FFC233] text-[#0B1B3A]'
                                      : 'bg-[#0B1B3A] text-[#FFC233] ring-1 ring-white/10'
                                  }`}
                                >
                                  {idx + 1}
                                </span>
                                <TeamBadge
                                  shortName={b.teamShort}
                                  size="xs"
                                  tone={idx === 0 ? 'gold' : 'green'}
                                />
                                <span className="truncate font-display text-lg font-extrabold uppercase text-[#F7F9FF]" title={b.name}>
                                  {b.name}
                                </span>
                              </div>
                              <span className="shrink-0 font-scoreboard text-2xl font-extrabold tabular-nums text-[#FFC233]">
                                {b.runs}
                              </span>
                            </div>
                            <div className="mt-2 grid grid-cols-4 gap-1.5 rounded-xl bg-[#0B1B3A]/75 px-2.5 py-1.5 text-center text-[11px]">
                              <div>
                                <span className="block text-[9px] uppercase text-[#F7F9FF]/60">
                                  Inn
                                </span>
                                <span className="font-scoreboard text-sm font-bold tabular-nums text-[#F7F9FF]">
                                  {b.innings ?? 1}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[9px] uppercase text-[#F7F9FF]/60">
                                  HS
                                </span>
                                <span className="font-scoreboard text-sm font-bold tabular-nums text-[#F7F9FF]">
                                  {b.highScore ?? b.runs}
                                  {b.highScoreNotOut ? '*' : ''}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[9px] uppercase text-[#F7F9FF]/60">
                                  SR
                                </span>
                                <span className="font-scoreboard text-sm font-bold tabular-nums text-[#F7F9FF]">
                                  {b.strikeRate.toFixed(1)}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[9px] uppercase text-[#F7F9FF]/60">
                                  4s/6s
                                </span>
                                <span className="font-scoreboard text-sm font-bold tabular-nums text-[#FFC233]">
                                  {b.fours}/{b.sixes}
                                </span>
                              </div>
                            </div>
                          </Link>
                        ))}
                      </div>

                      <section className="hidden overflow-hidden rounded-2xl border border-white/15 bg-[#132A55]/95 shadow-lg md:block">
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                            <thead className="bg-[#0B1B3A] font-display text-xs uppercase tracking-wider text-[#F7F9FF]/85">
                              <tr>
                                <th className="w-14 px-3 py-3 text-center font-bold">
                                  #
                                </th>
                                <th className="sticky left-0 z-10 bg-[#0B1B3A] px-4 py-3 font-bold">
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
                            <tbody className="divide-y divide-white/10">
                              {awards.allBatters.map((b, idx) => {
                                const isTop = idx === 0;
                                return (
                                  <tr
                                    key={b.playerId}
                                    className={
                                      isTop
                                        ? 'bg-[#FFC233]/[0.1]'
                                        : 'hover:bg-white/[0.04]'
                                    }
                                  >
                                    <td className="px-3 py-3 text-center font-scoreboard text-base font-extrabold tabular-nums text-[#FFC233]">
                                      {idx + 1}
                                    </td>
                                    <td
                                      className={`sticky left-0 z-10 px-4 py-3 shadow-[2px_0_8px_-2px_rgba(0,0,0,0.35)] ${
                                        isTop ? 'bg-[#1D3557]' : 'bg-[#132A55]'
                                      }`}
                                    >
                                      <Link
                                        to={`/players/${b.playerId}`}
                                        className="flex min-w-0 items-center gap-2 font-display text-lg font-extrabold uppercase tracking-wide text-[#F7F9FF] hover:text-[#FFC233]"
                                      >
                                        <TeamBadge
                                          shortName={b.teamShort}
                                          size="xs"
                                          tone={isTop ? 'gold' : 'green'}
                                        />
                                        <span className="truncate">{b.name}</span>
                                      </Link>
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-base tabular-nums text-[#F7F9FF]/80">
                                      {b.innings ?? 1}
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-lg font-extrabold tabular-nums text-[#FFC233]">
                                      {b.runs}
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-base tabular-nums text-[#F7F9FF]/80">
                                      {b.balls}
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-base font-bold tabular-nums text-[#F7F9FF]">
                                      {b.highScore ?? b.runs}
                                      {b.highScoreNotOut ? '*' : ''}
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-base font-bold tabular-nums text-[#F7F9FF]/85">
                                      {b.strikeRate.toFixed(1)}
                                    </td>
                                    <td className="px-4 py-3 text-right font-scoreboard text-base font-bold tabular-nums text-[#F7F9FF]">
                                      {b.fours} /{' '}
                                      <span className="text-[#FFC233]">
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
                        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E5332A]/50 bg-gradient-to-r from-[#2D1020] to-[#0B1B3A] p-4 text-[#F7F9FF] shadow-lg sm:p-5">
                          <div className="flex min-w-0 items-center gap-3.5">
                            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E5332A] font-scoreboard text-2xl font-extrabold text-[#F7F9FF] shadow">
                              #1
                            </span>
                            <div className="min-w-0">
                              <span className="inline-block rounded-full bg-[#E5332A]/25 px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-[#FFC233]">
                                Golden Ball • Leading Wicket Taker
                              </span>
                              <Link
                                to={`/players/${awards.allBowlers[0].playerId}`}
                                className="mt-1 block truncate font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF] hover:text-[#FFC233] sm:text-3xl"
                              >
                                {awards.allBowlers[0].name}{' '}
                                <span className="text-base text-[#FFC233]">
                                  ({awards.allBowlers[0].teamShort})
                                </span>
                              </Link>
                            </div>
                          </div>
                          <div className="flex items-baseline gap-4 font-scoreboard tabular-nums">
                            <div className="text-right">
                              <span className="block text-3xl font-extrabold text-[#FFC233] sm:text-4xl">
                                {awards.allBowlers[0].wickets}W
                              </span>
                              <span className="text-xs font-bold uppercase tracking-wider text-[#F7F9FF]/70">
                                {awards.allBowlers[0].runsConceded} Runs (
                                {formatOvers(awards.allBowlers[0].balls)} ov)
                              </span>
                            </div>
                            <div className="border-l border-white/15 pl-4 text-right">
                              <span className="block text-xl font-extrabold text-[#F7F9FF]">
                                {awards.allBowlers[0].economy < 900
                                  ? awards.allBowlers[0].economy.toFixed(2)
                                  : '0.00'}
                              </span>
                              <span className="text-xs font-bold uppercase tracking-wider text-[#F7F9FF]/70">
                                Economy
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Mobile Card Stack (no horizontal scroll needed on phones) */}
                      <div className="space-y-2.5 md:hidden">
                        {awards.allBowlers.map((bw, idx) => (
                          <Link
                            key={bw.playerId}
                            to={`/players/${bw.playerId}`}
                            className={`block min-w-0 rounded-2xl border p-3.5 shadow-md ${
                              idx === 0
                                ? 'border-[#E5332A]/50 bg-[#E5332A]/12'
                                : 'border-white/12 bg-[#132A55]/90'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                                <span
                                  className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-scoreboard text-sm font-extrabold tabular-nums ${
                                    idx === 0
                                      ? 'bg-[#E5332A] text-[#F7F9FF]'
                                      : 'bg-[#0B1B3A] text-[#FFC233] ring-1 ring-white/10'
                                  }`}
                                >
                                  {idx + 1}
                                </span>
                                <TeamBadge
                                  shortName={bw.teamShort}
                                  size="xs"
                                  tone={idx === 0 ? 'red' : 'green'}
                                />
                                <span className="truncate font-display text-lg font-extrabold uppercase text-[#F7F9FF]" title={bw.name}>
                                  {bw.name}
                                </span>
                              </div>
                              <span className="shrink-0 font-scoreboard text-2xl font-extrabold tabular-nums text-[#FFC233]">
                                {bw.wickets}W
                              </span>
                            </div>
                            <div className="mt-2 grid grid-cols-4 gap-1.5 rounded-xl bg-[#0B1B3A]/75 px-2.5 py-1.5 text-center text-[11px]">
                              <div>
                                <span className="block text-[9px] uppercase text-[#F7F9FF]/60">
                                  Ov
                                </span>
                                <span className="font-scoreboard text-sm font-bold tabular-nums text-[#F7F9FF]">
                                  {formatOvers(bw.balls)}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[9px] uppercase text-[#F7F9FF]/60">
                                  Runs
                                </span>
                                <span className="font-scoreboard text-sm font-bold tabular-nums text-[#F7F9FF]">
                                  {bw.runsConceded}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[9px] uppercase text-[#F7F9FF]/60">
                                  Best
                                </span>
                                <span className="font-scoreboard text-sm font-bold tabular-nums text-[#FFC233]">
                                  {bw.bestWickets !== undefined
                                    ? `${bw.bestWickets}/${bw.bestRuns ?? 0}`
                                    : `${bw.wickets}/${bw.runsConceded}`}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[9px] uppercase text-[#F7F9FF]/60">
                                  Econ
                                </span>
                                <span className="font-scoreboard text-sm font-bold tabular-nums text-[#F7F9FF]">
                                  {bw.economy < 900 ? bw.economy.toFixed(2) : '0.00'}
                                </span>
                              </div>
                            </div>
                          </Link>
                        ))}
                      </div>

                      <section className="hidden overflow-hidden rounded-2xl border border-white/15 bg-[#132A55]/95 shadow-lg md:block">
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                            <thead className="bg-[#0B1B3A] font-display text-xs uppercase tracking-wider text-[#F7F9FF]/85">
                              <tr>
                                <th className="w-14 px-3 py-3 text-center font-bold">
                                  #
                                </th>
                                <th className="sticky left-0 z-10 bg-[#0B1B3A] px-4 py-3 font-bold">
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
                            <tbody className="divide-y divide-white/10">
                              {awards.allBowlers.map((bw, idx) => {
                                const isTop = idx === 0;
                                return (
                                  <tr
                                    key={bw.playerId}
                                    className={
                                      isTop
                                        ? 'bg-[#FFC233]/[0.1]'
                                        : 'hover:bg-white/[0.04]'
                                    }
                                  >
                                    <td className="px-3 py-3 text-center font-scoreboard text-base font-extrabold tabular-nums text-[#FFC233]">
                                      {idx + 1}
                                    </td>
                                    <td
                                      className={`sticky left-0 z-10 px-4 py-3 shadow-[2px_0_8px_-2px_rgba(0,0,0,0.35)] ${
                                        isTop ? 'bg-[#1D3557]' : 'bg-[#132A55]'
                                      }`}
                                    >
                                      <Link
                                        to={`/players/${bw.playerId}`}
                                        className="flex min-w-0 items-center gap-2 font-display text-lg font-extrabold uppercase tracking-wide text-[#F7F9FF] hover:text-[#FFC233]"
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
                                    <td className="px-3 py-3 text-right font-scoreboard text-base tabular-nums text-[#F7F9FF]/80">
                                      {bw.innings ?? 1}
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-base tabular-nums text-[#F7F9FF]">
                                      {formatOvers(bw.balls)}
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-base tabular-nums text-[#F7F9FF]/85">
                                      {bw.runsConceded}
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-lg font-extrabold tabular-nums text-[#FFC233]">
                                      {bw.wickets}
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-base font-bold tabular-nums text-[#F7F9FF]">
                                      {bw.bestWickets !== undefined
                                        ? `${bw.bestWickets}/${bw.bestRuns ?? 0}`
                                        : `${bw.wickets}/${bw.runsConceded}`}
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-base tabular-nums text-[#F7F9FF]/75">
                                      {bw.maidens}
                                    </td>
                                    <td className="px-4 py-3 text-right font-scoreboard text-base font-bold tabular-nums text-[#F7F9FF]">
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
                        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#FFC233]/60 bg-gradient-to-r from-[#132A55] to-[#0B1B3A] p-4 text-[#F7F9FF] shadow-lg sm:p-5">
                          <div className="flex min-w-0 items-center gap-3.5">
                            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FFC233] font-scoreboard text-2xl font-extrabold text-[#0B1B3A] shadow">
                              ★
                            </span>
                            <div className="min-w-0">
                              <span className="inline-block rounded-full bg-[#FFC233] px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-[#0B1B3A]">
                                MVP Leader • {season.name}
                              </span>
                              <Link
                                to={`/players/${awards.allMvps[0].playerId}`}
                                className="mt-1 block truncate font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF] hover:text-[#FFC233] sm:text-3xl"
                              >
                                {awards.allMvps[0].name}{' '}
                                <span className="text-base text-[#FFC233]">
                                  ({awards.allMvps[0].teamShort})
                                </span>
                              </Link>
                            </div>
                          </div>
                          <div className="flex items-baseline gap-4 font-scoreboard tabular-nums">
                            <div className="text-right">
                              <span className="block text-3xl font-extrabold text-[#FFC233] sm:text-4xl">
                                {awards.allMvps[0].impactPoints}
                              </span>
                              <span className="text-xs font-bold uppercase tracking-wider text-[#F7F9FF]/70">
                                Impact Points
                              </span>
                            </div>
                            <div className="border-l border-white/15 pl-4 text-right text-sm font-bold text-[#F7F9FF]/90">
                              <span className="block">
                                {awards.allMvps[0].runs} Runs (
                                {awards.allMvps[0].balls}b)
                              </span>
                              <span className="block text-[#FFC233]">
                                {awards.allMvps[0].wickets}/
                                {awards.allMvps[0].runsConceded} Wkts
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Mobile Card Stack (no horizontal scroll needed on phones) */}
                      <div className="space-y-2.5 md:hidden">
                        {awards.allMvps.map((mvp, idx) => (
                          <Link
                            key={mvp.playerId}
                            to={`/players/${mvp.playerId}`}
                            className={`block min-w-0 rounded-2xl border p-3.5 shadow-md ${
                              idx === 0
                                ? 'border-[#FFC233]/55 bg-[#FFC233]/12'
                                : 'border-white/12 bg-[#132A55]/90'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                                <span
                                  className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-scoreboard text-sm font-extrabold tabular-nums ${
                                    idx === 0
                                      ? 'bg-[#FFC233] text-[#0B1B3A]'
                                      : 'bg-[#0B1B3A] text-[#FFC233] ring-1 ring-white/10'
                                  }`}
                                >
                                  {idx + 1}
                                </span>
                                <TeamBadge
                                  shortName={mvp.teamShort}
                                  size="xs"
                                  tone={idx === 0 ? 'gold' : 'green'}
                                />
                                <span className="truncate font-display text-lg font-extrabold uppercase text-[#F7F9FF]" title={mvp.name}>
                                  {mvp.name}
                                </span>
                              </div>
                              <span className="shrink-0 rounded-lg bg-[#0B1B3A] px-2 py-0.5 font-scoreboard text-lg font-extrabold tabular-nums text-[#FFC233]">
                                {mvp.impactPoints} pts
                              </span>
                            </div>
                            <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-xl bg-[#0B1B3A]/75 px-2.5 py-1.5 text-center text-[11px]">
                              <div>
                                <span className="block text-[9px] uppercase text-[#F7F9FF]/60">
                                  Bat
                                </span>
                                <span className="font-scoreboard text-sm font-bold tabular-nums text-[#F7F9FF]">
                                  {mvp.runs > 0 || mvp.balls > 0
                                    ? `${mvp.runs}(${mvp.balls})`
                                    : '—'}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[9px] uppercase text-[#F7F9FF]/60">
                                  Bowl
                                </span>
                                <span className="font-scoreboard text-sm font-bold tabular-nums text-[#FFC233]">
                                  {mvp.bowlingBalls > 0 || mvp.wickets > 0
                                    ? `${mvp.wickets}/${mvp.runsConceded}`
                                    : '—'}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[9px] uppercase text-[#F7F9FF]/60">
                                  4s / 6s
                                </span>
                                <span className="font-scoreboard text-sm font-bold tabular-nums text-[#F7F9FF]">
                                  {mvp.fours}/{mvp.sixes}
                                </span>
                              </div>
                            </div>
                          </Link>
                        ))}
                      </div>

                      <section className="hidden overflow-hidden rounded-2xl border border-white/15 bg-[#132A55]/95 shadow-lg md:block">
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                            <thead className="bg-[#0B1B3A] font-display text-xs uppercase tracking-wider text-[#F7F9FF]/85">
                              <tr>
                                <th className="w-14 px-3 py-3 text-center font-bold">
                                  #
                                </th>
                                <th className="sticky left-0 z-10 bg-[#0B1B3A] px-4 py-3 font-bold">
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
                            <tbody className="divide-y divide-white/10">
                              {awards.allMvps.map((mvp, idx) => {
                                const isTop = idx === 0;
                                return (
                                  <tr
                                    key={mvp.playerId}
                                    className={
                                      isTop
                                        ? 'bg-[#FFC233]/[0.1]'
                                        : 'hover:bg-white/[0.04]'
                                    }
                                  >
                                    <td className="px-3 py-3 text-center font-scoreboard text-base font-extrabold tabular-nums text-[#FFC233]">
                                      {idx + 1}
                                    </td>
                                    <td
                                      className={`sticky left-0 z-10 px-4 py-3 shadow-[2px_0_8px_-2px_rgba(0,0,0,0.35)] ${
                                        isTop ? 'bg-[#1D3557]' : 'bg-[#132A55]'
                                      }`}
                                    >
                                      <Link
                                        to={`/players/${mvp.playerId}`}
                                        className="flex min-w-0 items-center gap-2 font-display text-lg font-extrabold uppercase tracking-wide text-[#F7F9FF] hover:text-[#FFC233]"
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
                                    <td className="px-3 py-3 text-right font-scoreboard text-base tabular-nums text-[#F7F9FF]/80">
                                      {mvp.matches ?? 1}
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-base font-bold tabular-nums text-[#F7F9FF]">
                                      {mvp.runs > 0 || mvp.balls > 0
                                        ? `${mvp.runs}(${mvp.balls})`
                                        : '—'}
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-base font-bold tabular-nums text-[#FFC233]">
                                      {mvp.bowlingBalls > 0 || mvp.wickets > 0
                                        ? `${mvp.wickets}/${mvp.runsConceded}`
                                        : '—'}
                                    </td>
                                    <td className="px-3 py-3 text-right font-scoreboard text-base tabular-nums text-[#F7F9FF]/85">
                                      {mvp.fours}/{mvp.sixes}
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                      <span className="inline-flex min-w-[2.5rem] justify-center rounded-lg bg-[#0B1B3A] px-2.5 py-0.5 font-scoreboard text-lg font-extrabold tabular-nums text-[#FFC233]">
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
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF] sm:text-3xl">
              {season.name} Heroes
            </h2>
            <p className="text-xs font-medium text-[#F7F9FF]/70">
              Match winners, record-breaking spells, power hitters, and Man of
              the Match honors
            </p>
          </div>

          {stats.matchesPlayed === 0 ? (
            <div className="space-y-5">
              <section className="stadium-hero-bg pitch-stripes rounded-3xl border border-[#FFC233]/30 p-5 text-[#F7F9FF] shadow-xl">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFC233] px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-[#0B1B3A]">
                  Honors Contenders
                </span>
                <h3 className="mt-2 font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF] sm:text-3xl">
                  Team Captains &amp; Key Leaders
                </h3>
                <p className="mt-1 text-xs text-[#F7F9FF]/80 sm:text-sm">
                  Record holders, boundary kings, and Man of the Match winners unlock once {season.name} begins. Meet the skippers leading each club:
                </p>

                {teams.length > 0 && (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {teams.map((t) => {
                      const cap = t.players.find((p) => p.isCaptain);
                      const wk = t.players.find(
                        (p) => p.isWicketkeeper || p.role === 'WK',
                      );
                      return (
                        <Link
                          key={t.id}
                          to={cap ? `/players/${cap.id}` : `/teams/${t.id}`}
                          className="group flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-white/15 bg-[#132A55]/90 p-3.5 transition-colors hover:border-[#FFC233]/60"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            <TeamBadge
                              shortName={t.shortName}
                              name={t.name}
                              size="sm"
                              tone="gold"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-display text-lg font-extrabold uppercase text-[#F7F9FF] group-hover:text-[#FFC233]">
                                {cap ? cap.name : t.name}
                              </p>
                              <p className="truncate text-[11px] font-semibold text-[#F7F9FF]/70">
                                {cap ? `Captain • ${t.name}` : `${t.village} Squad`}
                                {wk && wk.id !== cap?.id ? ` • WK: ${wk.name}` : ''}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 text-xs font-extrabold uppercase text-[#FFC233]">
                            →
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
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
              <section className="space-y-3 rounded-2xl border border-white/15 bg-[#132A55]/95 p-4 shadow-lg sm:p-5">
                <h3 className="font-display text-xl font-extrabold uppercase tracking-wide text-[#FFC233]">
                  Season Record Breakers
                </h3>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {heroes.highestScore && (
                    <div className="min-w-0 rounded-2xl border border-[#FFC233]/40 bg-[#0B1B3A]/85 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-[#FFC233] px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-[#0B1B3A]">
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
                        className="mt-2 block truncate font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF] hover:text-[#FFC233]"
                      >
                        {heroes.highestScore.name}
                      </Link>
                      <p className="font-scoreboard text-2xl font-extrabold tabular-nums text-[#FFC233]">
                        {heroes.highestScore.runs}
                        {heroes.highestScore.isOut ? '' : '*'}{' '}
                        <span className="text-sm font-semibold text-[#F7F9FF]/70">
                          ({heroes.highestScore.balls}b •{' '}
                          {heroes.highestScore.fours}×4 •{' '}
                          {heroes.highestScore.sixes}×6)
                        </span>
                      </p>
                      <Link
                        to={`/matches/${heroes.highestScore.matchId}`}
                        className="mt-1 inline-block truncate text-xs font-semibold text-[#F7F9FF]/70 hover:text-[#FFC233]"
                      >
                        Match {heroes.highestScore.matchNumber} vs{' '}
                        {heroes.highestScore.opponentShort} →
                      </Link>
                    </div>
                  )}

                  {heroes.bestBowling && (
                    <div className="min-w-0 rounded-2xl border border-[#E5332A]/45 bg-[#0B1B3A]/85 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-[#E5332A] px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-[#F7F9FF]">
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
                        className="mt-2 block truncate font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF] hover:text-[#FFC233]"
                      >
                        {heroes.bestBowling.name}
                      </Link>
                      <p className="font-scoreboard text-2xl font-extrabold tabular-nums text-[#FFC233]">
                        {heroes.bestBowling.wickets}/
                        {heroes.bestBowling.runsConceded}{' '}
                        <span className="text-sm font-semibold text-[#F7F9FF]/70">
                          ({formatOvers(heroes.bestBowling.balls)} ov • Econ{' '}
                          {heroes.bestBowling.economy.toFixed(2)})
                        </span>
                      </p>
                      <Link
                        to={`/matches/${heroes.bestBowling.matchId}`}
                        className="mt-1 inline-block truncate text-xs font-semibold text-[#F7F9FF]/70 hover:text-[#FFC233]"
                      >
                        Match {heroes.bestBowling.matchNumber} vs{' '}
                        {heroes.bestBowling.opponentShort} →
                      </Link>
                    </div>
                  )}

                  {heroes.mostSixes && (
                    <div className="min-w-0 rounded-2xl border border-white/15 bg-[#0B1B3A]/85 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-[#FFC233]/15 px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-[#FFC233]">
                          Sixes King
                        </span>
                        <TeamBadge
                          shortName={heroes.mostSixes.teamShort}
                          size="xs"
                        />
                      </div>
                      <Link
                        to={`/players/${heroes.mostSixes.playerId}`}
                        className="mt-2 block truncate font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF] hover:text-[#FFC233]"
                      >
                        {heroes.mostSixes.name}
                      </Link>
                      <p className="font-scoreboard text-2xl font-extrabold tabular-nums text-[#FFC233]">
                        {heroes.mostSixes.sixes} Sixes{' '}
                        <span className="text-sm font-semibold text-[#F7F9FF]/70">
                          ({heroes.mostSixes.runs} runs total)
                        </span>
                      </p>
                      <p className="mt-1 text-xs font-semibold tabular-nums text-[#F7F9FF]/65">
                        SR {heroes.mostSixes.strikeRate.toFixed(1)}
                      </p>
                    </div>
                  )}

                  {heroes.mostFours && (
                    <div className="min-w-0 rounded-2xl border border-white/15 bg-[#0B1B3A]/85 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-[#FFC233]/15 px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-[#FFC233]">
                          Fours Machine
                        </span>
                        <TeamBadge
                          shortName={heroes.mostFours.teamShort}
                          size="xs"
                        />
                      </div>
                      <Link
                        to={`/players/${heroes.mostFours.playerId}`}
                        className="mt-2 block truncate font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF] hover:text-[#FFC233]"
                      >
                        {heroes.mostFours.name}
                      </Link>
                      <p className="font-scoreboard text-2xl font-extrabold tabular-nums text-[#FFC233]">
                        {heroes.mostFours.fours} Fours{' '}
                        <span className="text-sm font-semibold text-[#F7F9FF]/70">
                          ({heroes.mostFours.runs} runs total)
                        </span>
                      </p>
                      <p className="mt-1 text-xs font-semibold text-[#F7F9FF]/65">
                        Boundary specialist
                      </p>
                    </div>
                  )}

                  {heroes.bestStrikeRate && (
                    <div className="min-w-0 rounded-2xl border border-white/15 bg-[#0B1B3A]/85 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-[#FFC233]/15 px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-[#FFC233]">
                          Power Striker (SR)
                        </span>
                        <TeamBadge
                          shortName={heroes.bestStrikeRate.teamShort}
                          size="xs"
                        />
                      </div>
                      <Link
                        to={`/players/${heroes.bestStrikeRate.playerId}`}
                        className="mt-2 block truncate font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF] hover:text-[#FFC233]"
                      >
                        {heroes.bestStrikeRate.name}
                      </Link>
                      <p className="font-scoreboard text-2xl font-extrabold tabular-nums text-[#FFC233]">
                        SR {heroes.bestStrikeRate.strikeRate.toFixed(1)}{' '}
                        <span className="text-sm font-semibold text-[#F7F9FF]/70">
                          ({heroes.bestStrikeRate.runs} off{' '}
                          {heroes.bestStrikeRate.balls}b)
                        </span>
                      </p>
                      <p className="mt-1 text-xs font-semibold tabular-nums text-[#F7F9FF]/65">
                        {heroes.bestStrikeRate.fours}×4 •{' '}
                        {heroes.bestStrikeRate.sixes}×6
                      </p>
                    </div>
                  )}

                  {heroes.bestEconomy && (
                    <div className="min-w-0 rounded-2xl border border-white/15 bg-[#0B1B3A]/85 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-[#1FA66A]/20 px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-[#6EE7B7]">
                          Miserly Economy
                        </span>
                        <TeamBadge
                          shortName={heroes.bestEconomy.teamShort}
                          size="xs"
                        />
                      </div>
                      <Link
                        to={`/players/${heroes.bestEconomy.playerId}`}
                        className="mt-2 block truncate font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF] hover:text-[#FFC233]"
                      >
                        {heroes.bestEconomy.name}
                      </Link>
                      <p className="font-scoreboard text-2xl font-extrabold tabular-nums text-[#FFC233]">
                        {heroes.bestEconomy.economy.toFixed(2)} Econ{' '}
                        <span className="text-sm font-semibold text-[#F7F9FF]/70">
                          ({heroes.bestEconomy.wickets}/
                          {heroes.bestEconomy.runsConceded} in{' '}
                          {formatOvers(heroes.bestEconomy.balls)} ov)
                        </span>
                      </p>
                      <p className="mt-1 text-xs font-semibold text-[#F7F9FF]/65">
                        Tightest spell in {season.name}
                      </p>
                    </div>
                  )}
                </div>
              </section>

              {/* Season Milestones */}
              {heroes.milestones.length > 0 && (
                <section className="space-y-3 rounded-2xl border border-white/15 bg-[#132A55]/95 p-4 shadow-lg sm:p-5">
                  <h3 className="font-display text-xl font-extrabold uppercase tracking-wide text-[#FFC233]">
                    Impact Milestones (30+ &amp; 3W+ Hauls)
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {heroes.milestones.map((m, idx) => (
                      <div
                        key={`${m.matchId}-${m.playerId}-${m.kind}-${idx}`}
                        className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-white/12 bg-[#0B1B3A]/85 px-3.5 py-3"
                      >
                        <div className="min-w-0 flex-1">
                          <span
                            className={`inline-block rounded-md px-2 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider ${
                              m.kind === 'fifty'
                                ? 'bg-[#FFC233] text-[#0B1B3A]'
                                : m.kind === 'threeWickets'
                                  ? 'bg-[#E5332A] text-[#F7F9FF]'
                                  : 'bg-[#1FA66A]/20 text-[#6EE7B7]'
                            }`}
                          >
                            {m.label} • Match {m.matchNumber}
                          </span>
                          <Link
                            to={`/players/${m.playerId}`}
                            className="mt-1 block truncate font-display text-lg font-extrabold uppercase text-[#F7F9FF] hover:text-[#FFC233]"
                          >
                            {m.name} ({m.teamShort})
                          </Link>
                          <p className="font-scoreboard text-sm font-bold tabular-nums text-[#FFC233]">
                            {m.detail}
                          </p>
                        </div>
                        <Link
                          to={`/matches/${m.matchId}`}
                          className="inline-flex min-h-[36px] shrink-0 items-center rounded-lg border border-white/20 px-2.5 py-1 text-[11px] font-bold uppercase text-[#FFC233] hover:border-[#FFC233]"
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
                <section className="space-y-3 rounded-2xl border border-white/15 bg-[#132A55]/95 p-4 shadow-lg sm:p-5">
                  <h3 className="font-display text-xl font-extrabold uppercase tracking-wide text-[#FFC233]">
                    Man of the Match Honor Roll
                  </h3>
                  <div className="divide-y divide-white/10">
                    {heroes.motmWinners.map((item) => (
                      <div
                        key={item.matchId}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <TeamBadge
                            shortName={item.mvp.teamShort}
                            size="sm"
                            tone="gold"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                to={`/players/${item.mvp.playerId}`}
                                className="truncate font-display text-xl font-extrabold uppercase tracking-wide text-[#F7F9FF] hover:text-[#FFC233]"
                              >
                                ★ {item.mvp.name}
                              </Link>
                              <span className="rounded-md bg-[#0B1B3A] px-2 py-0.5 font-scoreboard text-xs font-bold tabular-nums text-[#FFC233]">
                                Match {item.matchNumber}: {item.teamAShort} vs{' '}
                                {item.teamBShort}
                              </span>
                            </div>
                            <p className="truncate text-xs text-[#F7F9FF]/70">
                              {item.result}
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-3">
                          <span className="font-scoreboard text-sm font-extrabold tabular-nums text-[#FFC233]">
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
                            className="inline-flex min-h-[36px] items-center rounded-lg border border-white/20 px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wider text-[#FFC233] hover:border-[#FFC233]"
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
      {/* TAB 4: POINTS TABLE (Separated by Group A/B/C/D when configured)  */}
      {/* ================================================================= */}
      {activeTab === 'points' && (
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF] sm:text-3xl">
                {season.name} Points Table
              </h2>
              <p className="text-xs font-medium text-[#F7F9FF]/70">
                {groupSections.length > 0
                  ? `Separated group standings for ${season.name} • Top 2 per group qualify`
                  : `Standings computed from ${season.name} completed matches • T10 Net Run Rate rules`}
              </p>
            </div>

            {groupSections.length > 0 && (
              <div
                className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                role="group"
                aria-label="Filter points table by group"
              >
                <button
                  type="button"
                  onClick={() => setPointsGroupFilter('all')}
                  className={`min-h-[44px] shrink-0 rounded-xl px-3.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                    pointsGroupFilter === 'all'
                      ? 'bg-[#FFC233] text-[#0B1B3A] shadow-sm'
                      : 'border border-white/15 bg-[#132A55]/90 text-[#F7F9FF]/80'
                  }`}
                >
                  All Groups
                </button>
                {groupSections.map((sec) => (
                  <button
                    key={sec.group}
                    type="button"
                    onClick={() => setPointsGroupFilter(sec.group)}
                    className={`min-h-[44px] shrink-0 rounded-xl px-3.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                      pointsGroupFilter === sec.group
                        ? 'bg-[#FFC233] text-[#0B1B3A] shadow-sm'
                        : 'border border-white/15 bg-[#132A55]/90 text-[#F7F9FF]/80'
                    }`}
                  >
                    {sec.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setPointsGroupFilter('overall')}
                  className={`min-h-[44px] shrink-0 rounded-xl px-3.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                    pointsGroupFilter === 'overall'
                      ? 'bg-[#FFC233] text-[#0B1B3A] shadow-sm'
                      : 'border border-white/15 bg-[#132A55]/90 text-[#F7F9FF]/80'
                  }`}
                >
                  Overall
                </button>
              </div>
            )}
          </div>

          {standings.length === 0 && groupSections.length === 0 ? (
            <EmptyState
              title={`No Standings in ${season.name} Yet`}
              description="Assign teams or schedule matches in this season via Admin to populate its Points Table."
            />
          ) : groupSections.length > 0 && pointsGroupFilter !== 'overall' ? (
            <div className="space-y-6">
              {groupSections
                .filter(
                  (sec) =>
                    pointsGroupFilter === 'all' ||
                    sec.group === pointsGroupFilter,
                )
                .map((sec) => {
                  const grpLeader = sec.standings[0];
                  return (
                    <section key={sec.group} className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-[#132A55]/95 px-4 py-3 shadow-md">
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFC233] font-display text-lg font-extrabold text-[#0B1B3A]">
                            {sec.group}
                          </span>
                          <div className="min-w-0 flex-1">
                            <h3 className="truncate font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF] leading-none">
                              {sec.label} Points Table
                            </h3>
                            <p className="mt-0.5 truncate text-xs font-semibold text-[#F7F9FF]/70">
                              {sec.teams.length} Team
                              {sec.teams.length === 1 ? '' : 's'}
                              {grpLeader && grpLeader.played > 0
                                ? ` • Leader: ${grpLeader.teamName} (${grpLeader.points} pts)`
                                : ''}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedGroupView(sec.group);
                            setActiveTab('groups');
                          }}
                          className="min-h-[40px] shrink-0 rounded-xl border border-white/15 bg-[#0B1B3A] px-3 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-[#FFC233] transition-colors hover:border-[#FFC233]"
                        >
                          View {sec.label} Teams →
                        </button>
                      </div>

                      {sec.standings.length === 0 ? (
                        <EmptyState
                          title={`No Teams in ${sec.label} Yet`}
                          description={`Assign teams to ${sec.label} in Admin -> Seasons for ${season.name}.`}
                        />
                      ) : (
                        <PointsTable standings={sec.standings} />
                      )}
                    </section>
                  );
                })}

              {stats.matchesPlayed > 0 && (
                <TournamentStatsSection stats={stats} />
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                <div className="min-w-0 rounded-2xl border border-white/15 bg-[#132A55]/95 p-3 shadow-md sm:p-4">
                  <p className="text-[9px] font-bold uppercase tracking-widest text-[#F7F9FF]/65 sm:text-[10px]">
                    Leader
                  </p>
                  <p className="mt-1 truncate font-display text-lg font-extrabold uppercase tracking-wide text-[#F7F9FF] sm:text-2xl">
                    {leader?.teamName ?? '—'}
                  </p>
                  <p className="font-scoreboard text-xs font-bold tabular-nums text-[#FFC233] sm:text-sm">
                    {leader?.points ?? 0} pts • {leader?.won ?? 0}W
                  </p>
                </div>

                <div className="min-w-0 rounded-2xl border border-white/15 bg-[#132A55]/95 p-3 shadow-md sm:p-4">
                  <p className="text-[9px] font-bold uppercase tracking-widest text-[#F7F9FF]/65 sm:text-[10px]">
                    Best NRR
                  </p>
                  <p className="mt-1 truncate font-display text-lg font-extrabold uppercase tracking-wide text-[#F7F9FF] sm:text-2xl">
                    {bestNrrRow?.teamName ?? '—'}
                  </p>
                  <p className="font-scoreboard text-xs font-bold tabular-nums text-[#6EE7B7] sm:text-sm">
                    {bestNrrRow ? formatNrr(bestNrrRow.nrr) : '0.000'}
                  </p>
                </div>

                <div className="min-w-0 rounded-2xl border border-white/15 bg-[#132A55]/95 p-3 shadow-md sm:p-4">
                  <p className="text-[9px] font-bold uppercase tracking-widest text-[#F7F9FF]/65 sm:text-[10px]">
                    Done
                  </p>
                  <p className="mt-1 font-scoreboard text-2xl font-extrabold leading-none tabular-nums text-[#FFC233] sm:text-3xl">
                    {matchCounts.completed}/{matches.length}
                  </p>
                  <p className="mt-1 truncate text-[10px] font-medium text-[#F7F9FF]/65 sm:text-xs">
                    {standings.length} squads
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

      {/* Tournament Partners */}
      <PartnerShowcase title="Tournament Partners" />
    </div>
  );
}
