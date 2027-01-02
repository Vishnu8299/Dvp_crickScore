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
        <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-[#FFC233]">
          League Standings
        </p>
        <h1 className="font-display text-4xl font-extrabold uppercase tracking-wide text-[#F7F9FF] sm:text-5xl">
          Points Table
        </h1>
        <p className="mt-0.5 text-sm text-[#F7F9FF]/75">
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
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <div className="min-w-0 rounded-2xl border border-white/15 bg-[#132A55]/90 p-3 shadow-md sm:p-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#F7F9FF]/65">
                Table Leader
              </p>
              <p className="mt-1 truncate font-display text-lg font-extrabold uppercase tracking-wide text-[#F7F9FF] sm:text-2xl">
                {leader?.teamName ?? '—'}
              </p>
              <p className="font-scoreboard text-xs font-bold tabular-nums text-[#FFC233] sm:text-sm">
                {leader?.points ?? 0} pts • {leader?.won ?? 0}W
              </p>
            </div>

            <div className="min-w-0 rounded-2xl border border-white/15 bg-[#132A55]/90 p-3 shadow-md sm:p-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#F7F9FF]/65">
                Best NRR
              </p>
              <p className="mt-1 truncate font-display text-lg font-extrabold uppercase tracking-wide text-[#F7F9FF] sm:text-2xl">
                {bestNrrRow?.teamName ?? '—'}
              </p>
              <p className="font-scoreboard text-xs font-bold tabular-nums text-[#6EE7B7] sm:text-sm">
                {bestNrrRow ? formatNrr(bestNrrRow.nrr) : '0.000'}
              </p>
            </div>

            <div className="min-w-0 rounded-2xl border border-white/15 bg-[#132A55]/90 p-3 shadow-md sm:p-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#F7F9FF]/65">
                Completed
              </p>
              <p className="mt-1 font-scoreboard text-2xl font-extrabold leading-none tabular-nums text-[#FFC233] sm:text-3xl">
                {completedCount}
              </p>
              <p className="mt-1 truncate text-[11px] font-medium text-[#F7F9FF]/65">
                {standings.length} squads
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
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-[#132A55]/90 px-4 py-3 shadow-md">
        <span className="text-xs font-bold uppercase tracking-widest text-[#FFC233]">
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
