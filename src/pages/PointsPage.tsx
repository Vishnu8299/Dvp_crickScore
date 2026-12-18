import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { PointsTable } from '../components/PointsTable';
import { SponsorSlot } from '../components/SponsorSlot';
import { TournamentStatsSection } from '../components/TournamentStatsSection';
import {
  formatNrr,
  useMatches,
  useStandings,
  useTournamentStats,
} from '../data/api';

export function PointsPage() {
  const { standings, loading, error } = useStandings();
  const { matches } = useMatches();
  const { stats } = useTournamentStats();

  if (loading) {
    return <LoadingSkeleton lines={4} />;
  }

  if (error) {
    return <ErrorState message={error} />;
  }

  const leader = standings[0];
  const bestNrrRow =
    standings.length > 0
      ? [...standings].sort((a, b) => b.nrr - a.nrr)[0]
      : null;
  const completedCount = matches.filter((m) => m.status === 'completed').length;

  return (
    <div className="space-y-6">
      <div>
        <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-ball-red dark:text-straw">
          League Standings
        </p>
        <h1 className="font-display text-4xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk sm:text-5xl">
          Points Table
        </h1>
        <p className="mt-0.5 text-sm text-deep-green/70 dark:text-chalk/70">
          Computed from completed matches • T10 Net Run Rate rules
        </p>
      </div>

      {standings.length === 0 ? (
        <EmptyState
          title="No Standings Available Yet"
          description="Teams and standings will appear here once tournament teams are added."
        />
      ) : (
        <>
          {/* Quick Highlights */}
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
                {completedCount}
              </p>
              <p className="mt-1 text-xs font-medium text-deep-green/65 dark:text-chalk/65">
                {standings.length} competing squads
              </p>
            </div>
          </div>

          {/* Standings Table */}
          <PointsTable standings={standings} />

          {/* Tournament Statistics */}
          <TournamentStatsSection stats={stats} />
        </>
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
