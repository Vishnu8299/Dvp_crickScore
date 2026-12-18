import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { StatusBadge } from '../components/StatusBadge';
import { TeamBadge } from '../components/TeamBadge';
import { usePlayerHistory, type PlayerRole } from '../data/api';

const ROLE_LABELS: Record<PlayerRole, string> = {
  BAT: 'Batter',
  BOWL: 'Bowler',
  AR: 'All-Rounder',
  WK: 'Wicketkeeper',
};

export function PlayerDetailPage() {
  const { playerId } = useParams<{ playerId: string }>();
  const { playerHistory, notFound, loading, error } = usePlayerHistory(playerId);

  if (loading) {
    return <LoadingSkeleton lines={4} />;
  }

  if (error) {
    return <ErrorState message={error} />;
  }

  if (notFound || !playerHistory) {
    return (
      <div className="space-y-4">
        <Link
          to="/teams"
          className="inline-flex items-center gap-1.5 font-display text-sm font-bold uppercase tracking-wider text-deep-green hover:text-ball-red dark:text-straw dark:hover:text-chalk"
        >
          ← Back to Teams
        </Link>
        <EmptyState
          title="Player Not Found"
          description={`We couldn't find career history for "${playerId ?? ''}".`}
          action={
            <Link
              to="/teams"
              className="inline-flex rounded-xl bg-deep-green px-4 py-2 font-display text-sm font-bold uppercase tracking-wider text-straw dark:bg-straw dark:text-deep-green"
            >
              View Teams
            </Link>
          }
        />
      </div>
    );
  }

  const bestBowling =
    playerHistory.inningsBowled > 0
      ? `${playerHistory.bestBowlingWickets}/${playerHistory.bestBowlingRuns}`
      : '—';
  const highScoreLabel = `${playerHistory.highScore}${
    playerHistory.highScoreNotOut && playerHistory.inningsBatted > 0 ? '*' : ''
  }`;

  const battingStats = [
    { label: 'Matches', value: String(playerHistory.matchesPlayed) },
    { label: 'Innings', value: String(playerHistory.inningsBatted) },
    { label: 'Not Outs', value: String(playerHistory.notOuts) },
    { label: 'Runs', value: String(playerHistory.runs) },
    { label: 'High Score', value: highScoreLabel },
    { label: 'Average', value: playerHistory.battingAverage.toFixed(1) },
    { label: 'Strike Rate', value: playerHistory.strikeRate.toFixed(1) },
    { label: '4s / 6s', value: `${playerHistory.fours} / ${playerHistory.sixes}` },
  ];

  const bowlingStats = [
    { label: 'Innings', value: String(playerHistory.inningsBowled) },
    { label: 'Overs', value: playerHistory.oversBowled },
    { label: 'Runs', value: String(playerHistory.runsConceded) },
    { label: 'Wickets', value: String(playerHistory.wickets) },
    { label: 'Best', value: bestBowling },
    { label: 'Economy', value: playerHistory.economy.toFixed(2) },
    { label: 'Maidens', value: String(playerHistory.maidens) },
    {
      label: 'WD / NB',
      value: `${playerHistory.wides} / ${playerHistory.noBalls}`,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          to={`/teams/${playerHistory.teamId}`}
          className="inline-flex items-center gap-1.5 font-display text-sm font-bold uppercase tracking-wider text-deep-green transition-colors hover:text-ball-red dark:text-straw dark:hover:text-chalk"
        >
          ← Back to {playerHistory.teamName}
        </Link>
      </div>

      {/* Player Career Hero */}
      <section className="stadium-hero-bg pitch-stripes rounded-3xl border border-straw/30 p-5 text-chalk shadow-xl sm:p-6">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div className="flex items-center gap-4">
            <TeamBadge
              shortName={playerHistory.teamShort}
              name={playerHistory.teamName}
              size="lg"
              tone="gold"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={`/teams/${playerHistory.teamId}`}
                  className="rounded bg-white/15 px-2.5 py-0.5 font-display text-xs font-bold uppercase tracking-wider text-straw hover:bg-white/25"
                >
                  {playerHistory.teamName}
                </Link>
                <span className="rounded bg-chalk/15 px-2.5 py-0.5 font-display text-xs font-bold uppercase tracking-wider text-chalk">
                  {ROLE_LABELS[playerHistory.role] ?? playerHistory.role}
                </span>
                {playerHistory.isCaptain && (
                  <span className="rounded bg-straw px-2 py-0.5 font-display text-xs font-extrabold uppercase tracking-wider text-deep-green">
                    Captain (C)
                  </span>
                )}
                {playerHistory.isViceCaptain && (
                  <span className="rounded border border-straw/60 bg-straw/20 px-2 py-0.5 font-display text-xs font-extrabold uppercase tracking-wider text-straw">
                    Vice-Captain (VC)
                  </span>
                )}
                {(playerHistory.isWicketkeeper ||
                  playerHistory.role === 'WK') && (
                  <span className="rounded bg-white/15 px-2 py-0.5 font-display text-xs font-extrabold uppercase tracking-wider text-chalk">
                    Wicketkeeper (WK)
                  </span>
                )}
              </div>
              <h1 className="mt-1.5 font-display text-4xl font-extrabold uppercase tracking-wide text-chalk sm:text-5xl">
                {playerHistory.name}
              </h1>
              <p className="text-xs font-medium text-chalk/75">
                DVPPL Season 5 • Stored Player History &amp; Career Record
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-2xl border border-chalk/15 bg-black/25 px-4 py-3 text-center sm:gap-5">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-chalk/60">
                Matches
              </p>
              <p className="font-scoreboard text-2xl font-extrabold text-chalk">
                {playerHistory.matchesPlayed}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-chalk/60">
                Runs
              </p>
              <p className="font-scoreboard text-2xl font-extrabold text-straw">
                {playerHistory.runs}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-chalk/60">
                Wickets
              </p>
              <p className="font-scoreboard text-2xl font-extrabold text-ball-red">
                {playerHistory.wickets}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Career Batting & Bowling Grids */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-deep-green/15 bg-white p-4 shadow-sm dark:border-straw/20 dark:bg-[#0B2D22] sm:p-5">
          <h2 className="mb-3 font-display text-xl font-extrabold uppercase tracking-wide text-deep-green dark:text-straw">
            Career Batting
          </h2>
          <div className="grid grid-cols-4 gap-2.5">
            {battingStats.map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-deep-green/10 bg-chalk p-2.5 text-center dark:border-straw/15 dark:bg-[#071F17]"
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-deep-green/60 dark:text-chalk/60">
                  {item.label}
                </p>
                <p className="mt-0.5 font-scoreboard text-xl font-extrabold text-deep-green dark:text-chalk">
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-deep-green/15 bg-white p-4 shadow-sm dark:border-straw/20 dark:bg-[#0B2D22] sm:p-5">
          <h2 className="mb-3 font-display text-xl font-extrabold uppercase tracking-wide text-deep-green dark:text-straw">
            Career Bowling
          </h2>
          <div className="grid grid-cols-4 gap-2.5">
            {bowlingStats.map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-deep-green/10 bg-chalk p-2.5 text-center dark:border-straw/15 dark:bg-[#071F17]"
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-deep-green/60 dark:text-chalk/60">
                  {item.label}
                </p>
                <p className="mt-0.5 font-scoreboard text-xl font-extrabold text-deep-green dark:text-chalk">
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Match-by-Match History */}
      <section className="overflow-hidden rounded-2xl border border-deep-green/15 bg-white shadow-sm dark:border-straw/20 dark:bg-[#0B2D22]">
        <div className="flex items-center justify-between border-b border-deep-green/10 px-4 py-3.5 dark:border-straw/15">
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
            Match-by-Match History
          </h2>
          <span className="font-scoreboard text-xs font-bold uppercase tracking-wider text-deep-green/60 dark:text-straw">
            {playerHistory.history.length} appearances
          </span>
        </div>

        {playerHistory.history.length === 0 ? (
          <div className="p-6 text-sm text-deep-green/70 dark:text-chalk/70">
            No match appearances recorded for {playerHistory.name} yet.
          </div>
        ) : (
          <ul className="divide-y divide-deep-green/10 dark:divide-straw/10">
            {playerHistory.history.map((entry, idx) => (
              <motion.li
                key={entry.matchId}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, delay: Math.min(idx * 0.04, 0.2) }}
                className="space-y-2.5 px-4 py-4 sm:px-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <TeamBadge
                      shortName={entry.opponentShort}
                      name={entry.opponentName}
                      size="xs"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-display text-lg font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                        {entry.status === 'completed' ? (
                          <Link
                            to={`/matches/${entry.matchId}`}
                            className="hover:text-ball-red dark:hover:text-straw"
                          >
                            Match {entry.matchNumber} vs {entry.opponentName} →
                          </Link>
                        ) : (
                          `Match ${entry.matchNumber} vs ${entry.opponentName}`
                        )}
                      </p>
                      <p className="text-xs text-deep-green/65 dark:text-chalk/65">
                        {entry.stage} •{' '}
                        {new Date(entry.startTime).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                    </div>
                  </div>

                  <StatusBadge
                    status={
                      entry.status === 'live'
                        ? 'live'
                        : entry.didWin
                          ? 'win'
                          : 'loss'
                    }
                  />
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="rounded-xl bg-chalk px-3.5 py-2.5 dark:bg-[#071F17]">
                    <span className="block text-[10px] font-bold uppercase tracking-widest text-deep-green/60 dark:text-straw/75">
                      Batting
                    </span>
                    {entry.batted ? (
                      <div className="mt-0.5 flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-scoreboard text-xl font-extrabold text-deep-green dark:text-chalk">
                          {entry.runs}
                          {!entry.isOut ? '*' : ''}{' '}
                          <span className="text-xs font-semibold opacity-75">
                            ({entry.balls}b • {entry.fours}×4 • {entry.sixes}×6)
                          </span>
                        </span>
                        <span className="text-xs font-medium text-deep-green/70 dark:text-chalk/70">
                          {entry.isOut
                            ? entry.dismissal ?? 'out'
                            : 'not out'}
                        </span>
                      </div>
                    ) : (
                      <p className="mt-0.5 text-xs font-semibold text-deep-green/55 dark:text-chalk/55">
                        Did not bat
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl bg-chalk px-3.5 py-2.5 dark:bg-[#071F17]">
                    <span className="block text-[10px] font-bold uppercase tracking-widest text-deep-green/60 dark:text-straw/75">
                      Bowling
                    </span>
                    {entry.bowled ? (
                      <div className="mt-0.5 flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-scoreboard text-xl font-extrabold text-ball-red dark:text-straw">
                          {entry.wickets}-{entry.runsConceded}{' '}
                          <span className="text-xs font-semibold text-deep-green/75 dark:text-chalk/75">
                            ({entry.oversBowled} ov)
                          </span>
                        </span>
                        {entry.maidens > 0 && (
                          <span className="text-xs font-semibold text-deep-green/70 dark:text-chalk/70">
                            {entry.maidens} maiden{entry.maidens === 1 ? '' : 's'}
                          </span>
                        )}
                      </div>
                    ) : (
                      <p className="mt-0.5 text-xs font-semibold text-deep-green/55 dark:text-chalk/55">
                        Did not bowl
                      </p>
                    )}
                  </div>
                </div>

                {entry.result && (
                  <p className="text-xs font-semibold text-deep-green/70 dark:text-chalk/70">
                    {entry.result}
                  </p>
                )}
              </motion.li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
