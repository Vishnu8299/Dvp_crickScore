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
          className="inline-flex items-center gap-1.5 font-display text-sm font-bold uppercase tracking-wider text-deep-green hover:text-ball-red dark:text-straw dark:hover:text-chalk"
        >
          ← Back to Teams
        </Link>

        <EmptyState
          title="Team Not Found"
          description={`We couldn't find a team matching "${teamId ?? ''}".`}
          action={
            <Link
              to="/teams"
              className="inline-flex rounded-xl bg-deep-green px-4 py-2 font-display text-sm font-bold uppercase tracking-wider text-straw dark:bg-straw dark:text-deep-green"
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
  const clubColor = team.color || '#0B3D2E';
  const captain = players.find((p) => p.isCaptain);
  const viceCaptain = players.find((p) => p.isViceCaptain);

  return (
    <div className="space-y-5 sm:space-y-6">
      <Link
        to="/teams"
        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-deep-green/15 bg-white/90 px-3 py-1 font-display text-xs font-extrabold uppercase tracking-wider text-deep-green shadow-sm backdrop-blur-md transition-colors hover:border-straw hover:text-ball-red dark:border-straw/25 dark:bg-[#072017]/90 dark:text-straw dark:hover:text-chalk"
      >
        ← Back to Teams
      </Link>

      {/* Team Hero Profile */}
      <section className="stadium-hero-bg pitch-stripes overflow-hidden rounded-3xl border border-straw/35 text-chalk shadow-xl">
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
                <span className="rounded bg-white/15 px-2 py-0.5 font-display text-[11px] font-bold uppercase tracking-wider text-straw">
                  {team.village}
                </span>
                {standing?.rank && played > 0 && (
                  <span className="rounded bg-straw px-2 py-0.5 font-scoreboard text-[11px] font-extrabold uppercase tracking-wider text-deep-green">
                    Rank #{standing.rank}
                  </span>
                )}
              </div>
              <h1 className="mt-1 font-display text-3xl font-extrabold uppercase leading-tight tracking-wide text-chalk break-words sm:text-5xl">
                {team.name}
              </h1>
              <p className="mt-0.5 text-xs font-medium text-chalk/80">
                {players.length} Squad Players
                {captain ? ` • Captain: ${captain.name}` : ''}
                {viceCaptain && viceCaptain.id !== captain?.id
                  ? ` • VC: ${viceCaptain.name}`
                  : ''}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-1.5 rounded-2xl border border-chalk/20 bg-black/30 px-2.5 py-2.5 text-center backdrop-blur-sm sm:gap-4 sm:px-5 sm:py-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-chalk/60">
                P
              </p>
              <p className="font-scoreboard text-xl font-extrabold text-chalk sm:text-2xl">
                {played}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-chalk/60">
                W
              </p>
              <p className="font-scoreboard text-xl font-extrabold text-straw sm:text-2xl">
                {won}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-chalk/60">
                L
              </p>
              <p className="font-scoreboard text-xl font-extrabold text-ball-red sm:text-2xl">
                {lost}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-chalk/60">
                NRR
              </p>
              <p className="whitespace-nowrap font-scoreboard text-sm font-extrabold text-chalk sm:text-xl">
                {nrr}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-chalk/60">
                Pts
              </p>
              <p className="font-scoreboard text-xl font-extrabold text-straw sm:text-2xl">
                {points}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Squad List */}
        <section className="overflow-hidden rounded-2xl border border-deep-green/15 bg-white/95 shadow-sm backdrop-blur-md dark:border-straw/25 dark:bg-[#072017]/95 lg:col-span-6">
          <div className="flex items-center justify-between border-b border-deep-green/10 px-4 py-3.5 dark:border-straw/15">
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
              Squad
            </h2>
            <span className="rounded-full bg-deep-green/10 px-2.5 py-0.5 font-scoreboard text-xs font-bold uppercase tracking-wider text-deep-green dark:bg-black/25 dark:text-straw">
              {players.length} Players
            </span>
          </div>

          {players.length === 0 ? (
            <div className="p-6 text-sm text-deep-green/65 dark:text-chalk/65">
              No players registered in this squad yet.
            </div>
          ) : (
            <ul className="divide-y divide-deep-green/10 dark:divide-straw/10">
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
          <section className="overflow-hidden rounded-2xl border border-deep-green/15 bg-white/95 shadow-sm backdrop-blur-md dark:border-straw/25 dark:bg-[#072017]/95">
            <div className="flex items-center justify-between border-b border-deep-green/10 px-4 py-3.5 dark:border-straw/15">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                Match Results
              </h2>
              <span className="font-scoreboard text-xs font-bold uppercase tracking-wider text-deep-green/60 dark:text-chalk/60">
                {completedMatches.length} played
              </span>
            </div>

            {completedMatches.length === 0 ? (
              <div className="px-4 py-6 text-sm text-deep-green/70 dark:text-chalk/70">
                No completed matches for {team.name} yet.
              </div>
            ) : (
              <ul className="divide-y divide-deep-green/10 dark:divide-straw/10">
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
                          <span className="truncate font-display text-lg font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                            vs {opponentName}
                          </span>
                        </div>
                        <StatusBadge
                          status={isTie ? 'tie' : didWin ? 'win' : 'loss'}
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-chalk px-3 py-2 text-xs text-deep-green/85 dark:bg-[#071F17] dark:text-chalk/85">
                        <span className="font-scoreboard text-sm font-extrabold text-deep-green dark:text-straw">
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
                          <p className="text-xs font-semibold text-deep-green/70 dark:text-chalk/70">
                            {match.result}
                          </p>
                        ) : (
                          <span />
                        )}
                        <Link
                          to={`/matches/${match.id}`}
                          className="font-display text-xs font-extrabold uppercase tracking-wider text-ball-red hover:underline dark:text-straw"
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
              <h2 className="font-display text-xl font-extrabold uppercase tracking-wider text-deep-green dark:text-straw">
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
