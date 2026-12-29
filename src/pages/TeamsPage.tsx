import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { TeamCard } from '../components/TeamCard';
import { useStandings, useTeams } from '../data/api';

type TeamSort = 'default' | 'rank' | 'squad';

export function TeamsPage() {
  const { teams, loading: teamsLoading, error: teamsError } = useTeams();
  const {
    standings,
    loading: standingsLoading,
    error: standingsError,
  } = useStandings();
  const prefersReducedMotion = useReducedMotion();
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<TeamSort>('default');

  const standingByTeam = useMemo(
    () => new Map(standings.map((s) => [s.teamId, s])),
    [standings],
  );

  const totalPlayers = useMemo(
    () => teams.reduce((sum, t) => sum + t.players.length, 0),
    [teams],
  );

  const uniqueVillages = useMemo(
    () =>
      new Set(
        teams
          .map((t) => t.village.trim().toLowerCase())
          .filter(Boolean),
      ).size,
    [teams],
  );

  const filteredTeams = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? teams.filter(
          (t) =>
            t.name.toLowerCase().includes(q) ||
            t.shortName.toLowerCase().includes(q) ||
            t.village.toLowerCase().includes(q) ||
            t.players.some((p) => p.name.toLowerCase().includes(q)),
        )
      : [...teams];

    if (sortBy === 'rank') {
      return [...list].sort((a, b) => {
        const ra = standingByTeam.get(a.id)?.rank ?? 999;
        const rb = standingByTeam.get(b.id)?.rank ?? 999;
        return ra - rb || a.name.localeCompare(b.name);
      });
    }
    if (sortBy === 'squad') {
      return [...list].sort(
        (a, b) =>
          b.players.length - a.players.length || a.name.localeCompare(b.name),
      );
    }
    return list;
  }, [teams, query, sortBy, standingByTeam]);

  if (teamsLoading || standingsLoading) {
    return <LoadingSkeleton lines={6} />;
  }

  const error = teamsError ?? standingsError;
  if (error) {
    return <ErrorState message={error} />;
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Broadcast Franchises Hero */}
      <section className="stadium-hero-bg pitch-stripes shimmer-sweep relative overflow-hidden rounded-2xl border border-straw/35 p-4 text-chalk shadow-xl shadow-black/25 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-straw/35 bg-black/30 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-straw backdrop-blur-sm">
              <span
                className="h-1.5 w-1.5 rounded-full bg-straw"
                aria-hidden="true"
              />
              League Franchises
            </div>
            <h1 className="mt-2 font-display text-3xl font-extrabold uppercase tracking-wide text-chalk sm:text-5xl">
              Teams &amp; Squads
            </h1>
            <p className="mt-0.5 text-xs text-chalk/80 sm:text-sm">
              Competing village clubs, captains, and full DVPPL T10 rosters
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center">
            <div className="rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-center backdrop-blur-sm">
              <span className="block font-scoreboard text-xl font-extrabold leading-none text-straw sm:text-2xl">
                {teams.length}
              </span>
              <span className="mt-0.5 block font-display text-[10px] font-bold uppercase tracking-widest text-chalk/70">
                Clubs
              </span>
            </div>
            <div className="rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-center backdrop-blur-sm">
              <span className="block font-scoreboard text-xl font-extrabold leading-none text-chalk sm:text-2xl">
                {totalPlayers}
              </span>
              <span className="mt-0.5 block font-display text-[10px] font-bold uppercase tracking-widest text-chalk/70">
                Players
              </span>
            </div>
            <div className="rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-center backdrop-blur-sm">
              <span className="block font-scoreboard text-xl font-extrabold leading-none text-chalk sm:text-2xl">
                {uniqueVillages}
              </span>
              <span className="mt-0.5 block font-display text-[10px] font-bold uppercase tracking-widest text-chalk/70">
                Villages
              </span>
            </div>
          </div>
        </div>
      </section>

      {teams.length > 0 && (
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          {/* Mobile-First Instant Search */}
          <div className="relative flex-1 sm:max-w-sm">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search team, village, or player..."
              aria-label="Search teams or players"
              className="min-h-[44px] w-full rounded-2xl border border-deep-green/15 bg-white/95 pl-3.5 pr-9 text-sm font-semibold text-deep-green shadow-sm backdrop-blur-md placeholder:text-deep-green/45 focus:border-straw focus:outline-none dark:border-straw/25 dark:bg-[#072017]/95 dark:text-chalk dark:placeholder:text-chalk/45"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear team search"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full bg-deep-green/10 px-2 py-0.5 text-xs font-bold text-deep-green dark:bg-white/15 dark:text-chalk"
              >
                ×
              </button>
            )}
          </div>

          {/* Touch-Friendly Sort Pills */}
          <div
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="group"
            aria-label="Sort teams"
          >
            {(
              [
                { value: 'default', label: 'A–Z Clubs' },
                { value: 'rank', label: 'Table Rank' },
                { value: 'squad', label: 'Squad Size' },
              ] as const
            ).map((opt) => {
              const active = sortBy === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSortBy(opt.value)}
                  className={`min-h-[38px] shrink-0 rounded-xl px-3.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                    active
                      ? 'bg-deep-green text-straw shadow-sm dark:bg-straw dark:text-deep-green'
                      : 'border border-deep-green/15 bg-white/90 text-deep-green/75 hover:border-deep-green/35 dark:border-straw/25 dark:bg-[#072017]/90 dark:text-chalk/80'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {teams.length === 0 ? (
        <EmptyState
          title="No Teams Registered Yet"
          description="Squads will appear here once added in the tournament Admin console."
        />
      ) : filteredTeams.length === 0 ? (
        <EmptyState
          title="No Matching Teams"
          description={`Nothing matched "${query}". Try searching a village name or player.`}
          action={
            <button
              type="button"
              onClick={() => setQuery('')}
              className="min-h-[42px] rounded-xl bg-deep-green px-4 py-2 font-display text-sm font-bold uppercase tracking-wider text-straw dark:bg-straw dark:text-deep-green"
            >
              Show All Teams
            </button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTeams.map((team, idx) => (
            <motion.div
              key={team.id}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0.05 }
                  : { duration: 0.2, delay: Math.min(idx * 0.04, 0.24) }
              }
            >
              <TeamCard team={team} standing={standingByTeam.get(team.id)} />
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
