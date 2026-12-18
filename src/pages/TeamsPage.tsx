import { motion } from 'framer-motion';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { TeamCard } from '../components/TeamCard';
import { useStandings, useTeams } from '../data/api';

export function TeamsPage() {
  const { teams, loading: teamsLoading, error: teamsError } = useTeams();
  const {
    standings,
    loading: standingsLoading,
    error: standingsError,
  } = useStandings();

  if (teamsLoading || standingsLoading) {
    return <LoadingSkeleton lines={6} />;
  }

  const error = teamsError ?? standingsError;
  if (error) {
    return <ErrorState message={error} />;
  }

  const standingByTeam = new Map(standings.map((s) => [s.teamId, s]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-ball-red dark:text-straw">
            League Franchises
          </p>
          <h1 className="font-display text-4xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk sm:text-5xl">
            Teams
          </h1>
          <p className="mt-0.5 text-sm text-deep-green/70 dark:text-chalk/70">
            {teams.length} competing village squads in DVPPL Season 5
          </p>
        </div>
      </div>

      {teams.length === 0 ? (
        <EmptyState
          title="No Teams Registered Yet"
          description="Squads will appear here once added in the tournament Admin console."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {teams.map((team, idx) => (
            <motion.div
              key={team.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: Math.min(idx * 0.04, 0.24) }}
            >
              <TeamCard team={team} standing={standingByTeam.get(team.id)} />
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
