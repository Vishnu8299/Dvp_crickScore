import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { MatchCard } from '../components/MatchCard';
import {
  resolveMatchSeasonId,
  useMatches,
  useSeasons,
  type Match,
  type MatchStatus,
} from '../data/api';

type FilterOption = 'all' | MatchStatus;

const FILTER_OPTIONS: { value: FilterOption; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'live', label: 'Live' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'completed', label: 'Completed' },
];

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

export function SchedulePage() {
  const { matches, loading, error } = useMatches();
  const { seasons } = useSeasons();
  const prefersReducedMotion = useReducedMotion();
  const [filter, setFilter] = useState<FilterOption>('all');
  const [seasonFilter, setSeasonFilter] = useState<string>('all');
  const [groupFilter, setGroupFilter] = useState<string>('all');

  const seasonMatches = useMemo(() => {
    if (seasonFilter === 'all' || seasons.length === 0) return matches;
    return matches.filter(
      (m) => resolveMatchSeasonId(m, seasons) === seasonFilter,
    );
  }, [matches, seasonFilter, seasons]);

  const availableGroups = useMemo(
    () =>
      (['A', 'B', 'C', 'D'] as const).filter((g) =>
        seasonMatches.some((m) => m.group === g),
      ),
    [seasonMatches],
  );

  const counts = useMemo(
    () => ({
      all: seasonMatches.length,
      live: seasonMatches.filter((m) => m.status === 'live').length,
      upcoming: seasonMatches.filter((m) => m.status === 'upcoming').length,
      completed: seasonMatches.filter((m) => m.status === 'completed').length,
    }),
    [seasonMatches],
  );

  const groupedByDate = useMemo(() => {
    const statusFiltered =
      filter === 'all'
        ? seasonMatches
        : seasonMatches.filter((m) => m.status === filter);
    const filtered =
      groupFilter === 'all'
        ? statusFiltered
        : statusFiltered.filter((m) => m.group === groupFilter);

    const sorted = [...filtered].sort(
      (a, b) =>
        new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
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
  }, [seasonMatches, filter, groupFilter]);

  if (loading) {
    return <LoadingSkeleton lines={4} />;
  }

  if (error) {
    return <ErrorState message={error} />;
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Broadcast Fixture Hero Banner */}
      <section className="stadium-hero-bg pitch-stripes relative overflow-hidden rounded-2xl border border-[#FFC233]/30 p-4 text-[#F7F9FF] shadow-xl shadow-black/25 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#FFC233]/35 bg-[#0B1B3A]/75 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#FFC233] backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-[#FFC233]" aria-hidden="true" />
              Tournament Fixtures
            </div>
            <h1 className="mt-2 font-display text-3xl font-extrabold uppercase tracking-wide text-[#F7F9FF] sm:text-5xl">
              Schedule
            </h1>
            <p className="mt-0.5 text-xs text-[#F7F9FF]/80 sm:text-sm">
              DVPPL Cricket T10 matchdays, live clashes, and results
            </p>
          </div>

          {/* Mobile & Desktop Quick Match Tally */}
          <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center">
            <div className="rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-center backdrop-blur-sm">
              <span className="block font-scoreboard text-xl font-extrabold leading-none tabular-nums text-[#FFC233] sm:text-2xl">
                {counts.all}
              </span>
              <span className="mt-0.5 block font-display text-[10px] font-bold uppercase tracking-widest text-[#F7F9FF]/70">
                Fixtures
              </span>
            </div>
            <div className="rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-center backdrop-blur-sm">
              <span className="flex items-center justify-center gap-1 font-scoreboard text-xl font-extrabold leading-none tabular-nums text-[#F7F9FF] sm:text-2xl">
                {counts.live > 0 && (
                  <span
                    className="h-2 w-2 rounded-full bg-ball-red animate-pulse"
                    aria-hidden="true"
                  />
                )}
                {counts.live}
              </span>
              <span className="mt-0.5 block font-display text-[10px] font-bold uppercase tracking-widest text-[#F7F9FF]/70">
                Live
              </span>
            </div>
            <div className="rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-center backdrop-blur-sm">
              <span className="block font-scoreboard text-xl font-extrabold leading-none tabular-nums text-[#F7F9FF] sm:text-2xl">
                {counts.upcoming}
              </span>
              <span className="mt-0.5 block font-display text-[10px] font-bold uppercase tracking-widest text-[#F7F9FF]/70">
                Upcoming
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Mobile-First Segmented Filter Bar + Horizontal Season Strip */}
      <div className="space-y-2.5">
        <div
          className="grid grid-cols-4 gap-1 rounded-2xl border border-white/15 bg-[#132A55]/95 p-1 shadow-md backdrop-blur-md sm:inline-grid sm:w-auto sm:gap-1.5"
          role="group"
          aria-label="Filter matches by status"
        >
          {FILTER_OPTIONS.map((option) => {
            const active = filter === option.value;
            const count = counts[option.value];
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setFilter(option.value)}
                className={`relative flex min-h-[44px] items-center justify-center gap-1 rounded-xl px-1 py-2 font-display text-[11px] font-extrabold uppercase tracking-wide transition-colors sm:px-4 sm:text-sm sm:tracking-wider sm:gap-1.5 ${
                  active
                    ? 'text-[#0B1B3A]'
                    : 'text-[#F7F9FF]/75 hover:text-[#F7F9FF]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="schedule-filter-pill"
                    className="absolute inset-0 rounded-xl bg-[#FFC233] shadow-sm"
                    transition={
                      prefersReducedMotion
                        ? { duration: 0.1 }
                        : { type: 'spring', stiffness: 420, damping: 32 }
                    }
                  />
                )}
                {option.value === 'live' && count > 0 && (
                  <span
                    className="relative z-10 h-1.5 w-1.5 shrink-0 rounded-full bg-ball-red animate-pulse"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10 whitespace-nowrap">{option.label}</span>
                <span
                  className={`relative z-10 shrink-0 rounded-full px-1.5 py-0.5 font-scoreboard text-[10px] leading-none sm:text-[11px] ${
                    active
                      ? 'bg-[#0B1B3A]/20 text-[#0B1B3A]'
                      : 'bg-[#0B1B3A]/60 text-[#FFC233]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {seasons.length > 1 && (
          <div
            className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap"
            role="group"
            aria-label="Filter schedule by season"
          >
            <button
              type="button"
              onClick={() => setSeasonFilter('all')}
              className={`min-h-[44px] shrink-0 rounded-xl px-3.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                seasonFilter === 'all'
                  ? 'bg-[#FFC233] text-[#0B1B3A] shadow-sm'
                  : 'border border-white/15 bg-[#132A55]/90 text-[#F7F9FF]/80 hover:border-[#FFC233]/40'
              }`}
            >
              All Seasons
            </button>
            {seasons.map((s) => {
              const active = seasonFilter === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSeasonFilter(s.id)}
                  className={`min-h-[44px] shrink-0 rounded-xl px-3.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                    active
                      ? 'bg-[#FFC233] text-[#0B1B3A] shadow-sm'
                      : 'border border-white/15 bg-[#132A55]/90 text-[#F7F9FF]/80 hover:border-[#FFC233]/40'
                  }`}
                >
                  {s.name} ({s.year})
                </button>
              );
            })}
          </div>
        )}

        {availableGroups.length > 0 && (
          <div
            className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap"
            role="group"
            aria-label="Filter schedule by group"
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
      </div>

      {groupedByDate.length === 0 ? (
        <EmptyState
          title={`No ${filter === 'all' ? '' : `${filter} `}matches`}
          description="Try another filter to see upcoming fixtures or completed tournament results."
          action={
            filter !== 'all' ? (
              <button
                type="button"
                onClick={() => setFilter('all')}
                className="min-h-[44px] rounded-xl bg-[#FFC233] px-5 py-2 font-display text-sm font-bold uppercase tracking-wider text-[#0B1B3A] shadow"
              >
                Show All Matches
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-6">
          {groupedByDate.map((group) => (
            <section key={group.key} className="space-y-3">
              {/* Matchday Header Bar */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-white/15 bg-[#132A55]/90 px-3.5 py-2.5 shadow-sm">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="h-6 w-1 shrink-0 rounded-full bg-[#FFC233]"
                    aria-hidden="true"
                  />
                  <h2 className="truncate font-display text-lg font-extrabold uppercase tracking-wider text-[#F7F9FF] sm:text-xl">
                    {group.heading}
                  </h2>
                </div>
                <span className="shrink-0 rounded-full border border-[#FFC233]/30 bg-[#0B1B3A] px-2.5 py-0.5 font-scoreboard text-xs font-bold uppercase tracking-wider tabular-nums text-[#FFC233]">
                  {group.matches.length} match
                  {group.matches.length === 1 ? '' : 'es'}
                </span>
              </div>

              <div className="grid gap-3.5 md:grid-cols-2">
                {group.matches.map((match, idx) => (
                  <motion.div
                    key={match.id}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0.05 }
                        : { duration: 0.2, delay: Math.min(idx * 0.04, 0.2) }
                    }
                  >
                    <MatchCard
                      match={match}
                      seasonLabel={
                        seasons.length > 1
                          ? seasons.find(
                              (s) => s.id === resolveMatchSeasonId(match, seasons),
                            )?.name
                          : undefined
                      }
                    />
                  </motion.div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
