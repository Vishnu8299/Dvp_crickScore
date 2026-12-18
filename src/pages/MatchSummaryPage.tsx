import { Link, useParams } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { AwardsSpotlight } from '../components/MatchAwardsCard';
import { StatusBadge } from '../components/StatusBadge';
import { TeamBadge } from '../components/TeamBadge';
import { formatOvers, formatRunRate, useMatchSummary } from '../data/api';

export function MatchSummaryPage() {
  const { matchId } = useParams<{ matchId: string }>();
  const { summary, fallbackMatch, notFound, loading, error } =
    useMatchSummary(matchId);

  if (loading) {
    return <LoadingSkeleton lines={4} />;
  }

  if (error) {
    return <ErrorState message={error} />;
  }

  if (notFound || !summary) {
    return (
      <div className="space-y-4">
        <Link
          to="/schedule"
          className="inline-flex items-center gap-1.5 font-display text-sm font-bold uppercase tracking-wider text-deep-green hover:text-ball-red dark:text-straw dark:hover:text-chalk"
        >
          ← Back to Schedule
        </Link>

        <EmptyState
          title={
            fallbackMatch?.status === 'live'
              ? `Match ${fallbackMatch.matchNumber} Is Still Live`
              : 'Match Summary Not Available'
          }
          description={
            fallbackMatch?.status === 'live'
              ? 'Full post-match archive summary is saved automatically as soon as this match finishes.'
              : `No stored summary found for match "${matchId ?? ''}".`
          }
          action={
            <Link
              to={fallbackMatch?.status === 'live' ? '/' : '/schedule'}
              className="inline-flex rounded-xl bg-deep-green px-4 py-2 font-display text-sm font-bold uppercase tracking-wider text-straw dark:bg-straw dark:text-deep-green"
            >
              {fallbackMatch?.status === 'live'
                ? 'Watch Live Scoreboard'
                : 'View Schedule'}
            </Link>
          }
        />
      </div>
    );
  }

  const { totals, awards } = summary;
  const formattedDate = new Date(summary.startTime).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const matchStatsCards = [
    { label: 'Total Runs', value: String(totals.totalRuns) },
    { label: 'Bat Runs', value: String(totals.totalBatterRuns) },
    {
      label: 'Extras',
      value: String(totals.totalExtras),
      sub: `WD ${totals.extrasBreakdown.wides} • NB ${totals.extrasBreakdown.noBalls} • B ${totals.extrasBreakdown.byes} • LB ${totals.extrasBreakdown.legByes}`,
    },
    { label: 'Fours (4s)', value: String(totals.totalFours) },
    { label: 'Sixes (6s)', value: String(totals.totalSixes) },
    { label: 'Wickets', value: String(totals.totalWickets) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/schedule"
          className="inline-flex items-center gap-1.5 font-display text-sm font-bold uppercase tracking-wider text-deep-green transition-colors hover:text-ball-red dark:text-straw dark:hover:text-chalk"
        >
          ← Back to Schedule
        </Link>
        <span className="rounded-full border border-deep-green/15 bg-white px-3 py-1 text-xs font-semibold text-deep-green/75 dark:border-straw/20 dark:bg-[#0B2D22] dark:text-straw">
          Stored in MongoDB • Match #{summary.matchNumber}
        </span>
      </div>

      {/* Match Result Hero */}
      <section className="stadium-hero-bg pitch-stripes overflow-hidden rounded-3xl border border-straw/40 p-5 text-chalk shadow-xl sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <StatusBadge status="completed" className="bg-straw text-deep-green" />
            <span className="text-xs font-semibold text-chalk/80">
              Match {summary.matchNumber} • {summary.stage}
            </span>
          </div>
          <span className="text-xs font-medium text-chalk/75">
            {formattedDate} • {summary.venue}
          </span>
        </div>

        <h1 className="mt-3 font-display text-3xl font-extrabold uppercase tracking-wide text-straw sm:text-5xl">
          {summary.result ?? `${summary.teamAShort} vs ${summary.teamBShort}`}
        </h1>

        {summary.tossWinner && (
          <p className="mt-1 text-xs font-medium text-chalk/80">
            Toss: {summary.tossWinner} elected to {summary.tossDecision ?? 'bat'}
          </p>
        )}

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {summary.innings.map((inn) => {
            const isWinner = summary.winnerTeamId === inn.battingTeamId;
            return (
              <div
                key={inn.inningsNumber}
                className={`flex items-center justify-between rounded-2xl border px-4 py-3.5 ${
                  isWinner
                    ? 'border-straw/55 bg-straw/15'
                    : 'border-chalk/15 bg-black/25'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <TeamBadge
                    shortName={inn.battingTeamShort}
                    name={inn.battingTeamName}
                    size="sm"
                    tone={isWinner ? 'gold' : 'ghost'}
                  />
                  <div className="min-w-0">
                    <Link
                      to={`/teams/${inn.battingTeamId}`}
                      className="block truncate font-display text-xl font-extrabold uppercase tracking-wide text-chalk hover:text-straw"
                    >
                      {inn.battingTeamName}
                    </Link>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-chalk/70">
                      {inn.inningsNumber === 1 ? '1st Innings' : '2nd Innings'} • RR{' '}
                      {inn.runRate.toFixed(2)}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-scoreboard text-3xl font-extrabold leading-none text-chalk">
                    {inn.runs}/{inn.wickets}
                  </p>
                  <p className="mt-0.5 font-scoreboard text-xs font-semibold text-straw">
                    ({inn.overs} ov)
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <AwardsSpotlight
          title="Match Honours"
          subtitle="Official Match Awards"
          mvpLabel="Man of the Match"
          mvp={awards.manOfTheMatch}
          bestBatter={awards.bestBatter}
          bestBowler={awards.bestBowler}
          variant="hero"
        />
      </section>

      {/* Overall Match Totals */}
      <section className="rounded-2xl border border-deep-green/15 bg-white p-4 shadow-sm dark:border-straw/20 dark:bg-[#0B2D22] sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
            Overall Match Data
          </h2>
          {summary.ballByBallCount > 0 && (
            <span className="font-scoreboard text-xs font-bold uppercase tracking-wider text-deep-green/65 dark:text-straw">
              {summary.ballByBallCount} deliveries logged
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {matchStatsCards.map((c) => (
            <div
              key={c.label}
              className="rounded-xl border border-deep-green/10 bg-chalk p-3 dark:border-straw/15 dark:bg-[#071F17]"
            >
              <p className="text-[10px] font-bold uppercase tracking-widest text-deep-green/60 dark:text-straw/75">
                {c.label}
              </p>
              <p className="mt-1 font-scoreboard text-3xl font-extrabold leading-none text-deep-green dark:text-chalk">
                {c.value}
              </p>
              {c.sub && (
                <p className="mt-1 text-[10px] font-medium text-deep-green/65 dark:text-chalk/65">
                  {c.sub}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Full Innings Scorecards */}
      {summary.innings.map((inn) => (
        <section
          key={inn.inningsNumber}
          className="overflow-hidden rounded-2xl border border-deep-green/15 bg-white shadow-sm dark:border-straw/20 dark:bg-[#0B2D22]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-deep-green/10 bg-deep-green/5 px-4 py-3.5 dark:border-straw/15 dark:bg-black/20">
            <div className="flex items-center gap-2.5">
              <TeamBadge shortName={inn.battingTeamShort} size="xs" />
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                {inn.battingTeamName} — {inn.inningsNumber === 1 ? '1st' : '2nd'}{' '}
                Innings
              </h2>
            </div>
            <div className="font-scoreboard text-xl font-extrabold text-deep-green dark:text-straw">
              {inn.runs}/{inn.wickets}{' '}
              <span className="text-sm font-semibold opacity-75">
                ({inn.overs} ov • RR {inn.runRate.toFixed(2)})
              </span>
            </div>
          </div>

          <div className="grid gap-0 lg:grid-cols-12">
            {/* Batting Scorecard */}
            <div className="overflow-x-auto border-b border-deep-green/10 dark:border-straw/15 lg:col-span-7 lg:border-b-0 lg:border-r">
              <table className="w-full text-left text-sm">
                <thead className="bg-deep-green/5 text-[11px] uppercase tracking-wider text-deep-green/70 dark:bg-black/25 dark:text-straw/80">
                  <tr>
                    <th className="px-4 py-2.5 font-bold">Batter</th>
                    <th className="px-2 py-2.5 text-right font-bold">R</th>
                    <th className="px-2 py-2.5 text-right font-bold">B</th>
                    <th className="px-2 py-2.5 text-right font-bold">4s</th>
                    <th className="px-2 py-2.5 text-right font-bold">6s</th>
                    <th className="px-4 py-2.5 text-right font-bold">SR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-deep-green/10 dark:divide-straw/10">
                  {inn.batters.map((b) => {
                    const sr =
                      b.balls > 0 ? ((b.runs / b.balls) * 100).toFixed(1) : '0.0';
                    return (
                      <tr key={b.playerId}>
                        <td className="px-4 py-2.5">
                          <Link
                            to={`/players/${b.playerId}`}
                            className="font-semibold text-deep-green hover:text-ball-red dark:text-chalk dark:hover:text-straw"
                          >
                            {b.name}
                          </Link>
                          <p className="text-xs text-deep-green/65 dark:text-chalk/65">
                            {b.isOut ? b.dismissal ?? 'out' : 'not out'}
                          </p>
                        </td>
                        <td className="px-2 py-2.5 text-right font-scoreboard text-lg font-extrabold text-deep-green dark:text-chalk">
                          {b.runs}
                        </td>
                        <td className="px-2 py-2.5 text-right font-scoreboard text-base text-deep-green/80 dark:text-chalk/80">
                          {b.balls}
                        </td>
                        <td className="px-2 py-2.5 text-right font-scoreboard text-base text-deep-green/80 dark:text-chalk/80">
                          {b.fours}
                        </td>
                        <td className="px-2 py-2.5 text-right font-scoreboard text-base text-deep-green/80 dark:text-chalk/80">
                          {b.sixes}
                        </td>
                        <td className="px-4 py-2.5 text-right font-scoreboard text-base text-deep-green/80 dark:text-chalk/80">
                          {sr}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="border-t border-deep-green/10 bg-chalk/60 px-4 py-2 text-xs font-semibold text-deep-green/75 dark:border-straw/10 dark:bg-black/20 dark:text-chalk/75">
                Extras: <strong>{inn.extras.total}</strong> (wd {inn.extras.wides},
                nb {inn.extras.noBalls}, b {inn.extras.byes}, lb {inn.extras.legByes})
              </div>
            </div>

            {/* Bowling Scorecard & Fall of Wickets */}
            <div className="flex flex-col justify-between lg:col-span-5">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-deep-green/5 text-[11px] uppercase tracking-wider text-deep-green/70 dark:bg-black/25 dark:text-straw/80">
                    <tr>
                      <th className="px-4 py-2.5 font-bold">Bowler</th>
                      <th className="px-2 py-2.5 text-right font-bold">O</th>
                      <th className="px-2 py-2.5 text-right font-bold">M</th>
                      <th className="px-2 py-2.5 text-right font-bold">R</th>
                      <th className="px-2 py-2.5 text-right font-bold">W</th>
                      <th className="px-4 py-2.5 text-right font-bold">Econ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-deep-green/10 dark:divide-straw/10">
                    {inn.bowlers.map((bw) => (
                      <tr key={bw.playerId}>
                        <td className="px-4 py-2.5 font-semibold text-deep-green dark:text-chalk">
                          <Link
                            to={`/players/${bw.playerId}`}
                            className="hover:text-ball-red dark:hover:text-straw"
                          >
                            {bw.name}
                          </Link>
                        </td>
                        <td className="px-2 py-2.5 text-right font-scoreboard text-base font-bold text-deep-green/80 dark:text-chalk/80">
                          {formatOvers(bw.balls)}
                        </td>
                        <td className="px-2 py-2.5 text-right font-scoreboard text-base text-deep-green/80 dark:text-chalk/80">
                          {bw.maidens}
                        </td>
                        <td className="px-2 py-2.5 text-right font-scoreboard text-base text-deep-green/80 dark:text-chalk/80">
                          {bw.runsConceded}
                        </td>
                        <td className="px-2 py-2.5 text-right font-scoreboard text-lg font-extrabold text-ball-red dark:text-straw">
                          {bw.wickets}
                        </td>
                        <td className="px-4 py-2.5 text-right font-scoreboard text-base text-deep-green/80 dark:text-chalk/80">
                          {formatRunRate(bw.runsConceded, bw.balls)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {inn.fallOfWickets.length > 0 && (
                <div className="border-t border-deep-green/10 bg-chalk/60 px-4 py-3 dark:border-straw/10 dark:bg-black/20">
                  <p className="mb-1.5 text-[10px] font-bold uppercase tracking-widest text-deep-green/60 dark:text-straw/75">
                    Fall of Wickets
                  </p>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {inn.fallOfWickets.map((f) => (
                      <span
                        key={`${f.wicketNumber}-${f.batterId}`}
                        className="rounded-lg border border-deep-green/15 bg-white px-2 py-1 font-medium text-deep-green dark:border-straw/20 dark:bg-[#0B2D22] dark:text-chalk"
                      >
                        <strong className="font-scoreboard">
                          {f.score}-{f.wicketNumber}
                        </strong>{' '}
                        ({f.batterName}, {f.overLabel})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}
