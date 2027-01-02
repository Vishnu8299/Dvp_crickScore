import { Link, useParams } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { MatchCard } from '../components/MatchCard';
import { PlayerCard } from '../components/PlayerCard';
import { StatusBadge } from '../components/StatusBadge';
import { TeamBadge } from '../components/TeamBadge';
import {
  formatNrr,
  formatOvers,
  usePlayerHistories,
  useTeam,
  type Match,
} from '../data/api';

function formatMatchScoresForTeam(match: Match, teamId: string) {
  const ownInn = match.innings.find((i) => i.battingTeamId === teamId);
  const oppInn = match.innings.find((i) => i.battingTeamId !== teamId);
  const ownScore = ownInn
    ? `${ownInn.runs}/${ownInn.wickets} (${formatOvers(ownInn.balls)})`
    : '—';
  const oppScore = oppInn
    ? `${oppInn.runs}/${oppInn.wickets} (${formatOvers(oppInn.balls)})`
    : '—';
  return { ownScore, oppScore };
}

export function TeamDetailPage() {
  const { teamId } = useParams<{ teamId: string }>();
  const { team, players, matches, standing, loading, error } = useTeam(teamId);
  const { histories } = usePlayerHistories();

  if (loading) {
    return <LoadingSkeleton lines={4} />;
  }

  if (error) {
    return <ErrorState message={error} />;
  }

  if (!team) {
    return (
      <div className="space-y-4">
        <Link
          to="/teams"
          className="inline-flex min-h-[44px] items-center gap-1.5 font-display text-sm font-bold uppercase tracking-wider text-[#FFC233] hover:text-[#F7F9FF]"
        >
          ← Back to Teams
        </Link>

        <EmptyState
          title="Team Not Found"
          description={`We couldn't find a team matching "${teamId ?? ''}".`}
          action={
            <Link
              to="/teams"
              className="inline-flex min-h-[44px] items-center rounded-xl bg-[#FFC233] px-4 py-2 font-display text-sm font-bold uppercase tracking-wider text-[#0B1B3A]"
            >
              View All Teams
            </Link>
          }
        />
      </div>
    );
  }

  const played = standing?.played ?? 0;
  const won = standing?.won ?? 0;
  const lost = standing?.lost ?? 0;
  const points = standing?.points ?? 0;
  const nrr = formatNrr(standing?.nrr ?? 0);

  const completedMatches = matches.filter((m) => m.status === 'completed');
  const upcomingOrLive = matches.filter((m) => m.status !== 'completed');
  const clubColor = team.color || '#1FA66A';
  const captain = players.find((p) => p.isCaptain);
  const viceCaptain = players.find((p) => p.isViceCaptain);

  return (
    <div className="space-y-5 sm:space-y-6">
      <Link
        to="/teams"
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#132A55]/90 px-3.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-[#FFC233] shadow-sm transition-colors hover:border-[#FFC233]"
      >
        ← Back to Teams
      </Link>

      {/* Team Hero Profile */}
      <section className="stadium-hero-bg pitch-stripes overflow-hidden rounded-3xl border border-[#FFC233]/35 text-[#F7F9FF] shadow-xl">
        <div
          aria-hidden="true"
          className="h-2 w-full"
          style={{ backgroundColor: clubColor }}
        />
        <div className="flex flex-col justify-between gap-5 p-4 sm:flex-row sm:items-end sm:p-6">
          <div className="flex items-center gap-3.5 sm:gap-4">
            <TeamBadge
              shortName={team.shortName}
              name={team.name}
              size="lg"
              tone="gold"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-white/15 px-2 py-0.5 font-display text-[11px] font-bold uppercase tracking-wider text-[#FFC233]">
                  {team.village}
                </span>
                {standing?.rank && played > 0 && (
                  <span className="rounded bg-[#FFC233] px-2 py-0.5 font-scoreboard text-[11px] font-extrabold uppercase tracking-wider tabular-nums text-[#0B1B3A]">
                    Rank #{standing.rank}
                  </span>
                )}
              </div>
              <h1 className="mt-1 font-display text-3xl font-extrabold uppercase leading-tight tracking-wide text-[#F7F9FF] break-words sm:text-5xl">
                {team.name}
              </h1>
              <p className="mt-0.5 text-xs font-medium text-[#F7F9FF]/80">
                {players.length} Squad Players
                {captain ? ` • Captain: ${captain.name}` : ''}
                {viceCaptain && viceCaptain.id !== captain?.id
                  ? ` • VC: ${viceCaptain.name}`
                  : ''}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-1 rounded-2xl border border-white/15 bg-[#0B1B3A]/75 px-2 py-2.5 text-center backdrop-blur-sm sm:gap-4 sm:px-5 sm:py-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#F7F9FF]/65">
                P
              </p>
              <p className="font-scoreboard text-xl font-extrabold tabular-nums text-[#F7F9FF] sm:text-2xl">
                {played}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#F7F9FF]/65">
                W
              </p>
              <p className="font-scoreboard text-xl font-extrabold tabular-nums text-[#FFC233] sm:text-2xl">
                {won}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#F7F9FF]/65">
                L
              </p>
              <p className="font-scoreboard text-xl font-extrabold text-ball-red sm:text-2xl">
                {lost}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#F7F9FF]/65">
                NRR
              </p>
              <p className="whitespace-nowrap font-scoreboard text-sm font-extrabold tabular-nums text-[#F7F9FF] sm:text-xl">
                {nrr}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#F7F9FF]/65">
                Pts
              </p>
              <p className="font-scoreboard text-xl font-extrabold tabular-nums text-[#FFC233] sm:text-2xl">
                {points}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Squad List */}
        <section className="overflow-hidden rounded-2xl border border-white/15 bg-[#132A55]/95 shadow-lg lg:col-span-6">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF]">
              Squad
            </h2>
            <span className="rounded-full bg-[#0B1B3A] px-2.5 py-0.5 font-scoreboard text-xs font-bold uppercase tracking-wider tabular-nums text-[#FFC233]">
              {players.length} Players
            </span>
          </div>

          {players.length === 0 ? (
            <div className="p-6 text-sm text-[#F7F9FF]/65">
              No players registered in this squad yet.
            </div>
          ) : (
            <ul className="divide-y divide-white/10">
              {players.map((player, index) => (
                <PlayerCard
                  key={player.id}
                  player={player}
                  index={index}
                  history={histories.find((h) => h.playerId === player.id)}
                />
              ))}
            </ul>
          )}
        </section>

        {/* Results & Upcoming Fixtures */}
        <div className="space-y-5 lg:col-span-6">
          <section className="overflow-hidden rounded-2xl border border-white/15 bg-[#132A55]/95 shadow-lg">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF]">
                Match Results
              </h2>
              <span className="font-scoreboard text-xs font-bold uppercase tracking-wider tabular-nums text-[#F7F9FF]/65">
                {completedMatches.length} played
              </span>
            </div>

            {completedMatches.length === 0 ? (
              <div className="px-4 py-6 text-sm text-[#F7F9FF]/70">
                No completed matches for {team.name} yet.
              </div>
            ) : (
              <ul className="divide-y divide-white/10">
                {completedMatches.map((match) => {
                  const isTeamA = match.teamAId === team.id;
                  const opponentName = isTeamA
                    ? match.teamBName
                    : match.teamAName;
                  const opponentShort = isTeamA
                    ? match.teamBShort
                    : match.teamAShort;
                  const { ownScore, oppScore } = formatMatchScoresForTeam(
                    match,
                    team.id,
                  );
                  const didWin = match.winnerTeamId === team.id;
                  const isTie = !match.winnerTeamId;

                  return (
                    <li key={match.id} className="space-y-2 px-4 py-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <TeamBadge
                            shortName={opponentShort}
                            name={opponentName}
                            size="xs"
                          />
                          <span className="truncate font-display text-lg font-extrabold uppercase tracking-wide text-[#F7F9FF]">
                            vs {opponentName}
                          </span>
                        </div>
                        <StatusBadge
                          status={isTie ? 'tie' : didWin ? 'win' : 'loss'}
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[#0B1B3A]/75 px-3 py-2 text-xs text-[#F7F9FF]/85">
                        <span className="font-scoreboard text-sm font-extrabold tabular-nums text-[#FFC233]">
                          {team.shortName} {ownScore}
                        </span>
                        <span aria-hidden="true" className="opacity-45">
                          •
                        </span>
                        <span className="font-scoreboard text-sm font-semibold">
                          {opponentShort} {oppScore}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {match.result ? (
                          <p className="text-xs font-semibold text-[#F7F9FF]/70">
                            {match.result}
                          </p>
                        ) : (
                          <span />
                        )}
                        <Link
                          to={`/matches/${match.id}`}
                          className="inline-flex min-h-[36px] items-center font-display text-xs font-extrabold uppercase tracking-wider text-[#FFC233] hover:underline"
                        >
                          Scorecard →
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {upcomingOrLive.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-xl font-extrabold uppercase tracking-wider text-[#FFC233]">
                Upcoming &amp; Live Fixtures
              </h2>
              <div className="space-y-3">
                {upcomingOrLive.map((match) => (
                  <MatchCard key={match.id} match={match} />
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
