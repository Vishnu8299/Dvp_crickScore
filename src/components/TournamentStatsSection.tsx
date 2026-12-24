import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import type { TournamentStats } from '../data/api';
import { formatOvers } from '../data/api';
import { AwardsSpotlight } from './MatchAwardsCard';

interface TournamentStatsSectionProps {
  stats: TournamentStats;
}

export function TournamentStatsSection({ stats }: TournamentStatsSectionProps) {
  const {
    totalRuns,
    totalBatterRuns,
    totalExtras,
    extrasBreakdown,
    totalFours,
    totalSixes,
    totalWickets,
    matchesPlayed,
    completedMatches,
    liveMatches,
    teamBatting,
    awards,
  } = stats;

  const summaryCards = [
    {
      label: 'Total Runs',
      value: totalRuns.toLocaleString(),
      sub: `${totalBatterRuns.toLocaleString()} bat + ${totalExtras.toLocaleString()} ext`,
      accent: 'text-deep-green dark:text-chalk',
    },
    {
      label: 'Total Extras',
      value: totalExtras.toLocaleString(),
      sub: `WD ${extrasBreakdown.wides} • NB ${extrasBreakdown.noBalls} • B ${extrasBreakdown.byes} • LB ${extrasBreakdown.legByes}`,
      accent: 'text-deep-green dark:text-straw',
    },
    {
      label: 'Total Fours (4s)',
      value: totalFours.toLocaleString(),
      sub: 'Batter boundary 4s',
      accent: 'text-deep-green dark:text-straw',
    },
    {
      label: 'Total Sixes (6s)',
      value: totalSixes.toLocaleString(),
      sub: 'Batter maximum 6s',
      accent: 'text-ball-red dark:text-ball-red',
    },
    {
      label: 'Total Wickets',
      value: totalWickets.toLocaleString(),
      sub: 'All dismissals recorded',
      accent: 'text-deep-green dark:text-chalk',
    },
    {
      label: 'Matches Played',
      value: matchesPlayed.toLocaleString(),
      sub: `${completedMatches} completed${liveMatches > 0 ? ` • ${liveMatches} live` : ''}`,
      accent: 'text-deep-green dark:text-straw',
    },
  ];

  const activeTeams = teamBatting.filter((t) => t.inningsPlayed > 0);

  return (
    <section
      aria-labelledby="tournament-stats-heading"
      className="space-y-4 rounded-2xl border border-deep-green/15 bg-white p-4 shadow-sm dark:border-straw/20 dark:bg-[#0B2D22] sm:p-5"
    >
      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-deep-green/10 pb-3 dark:border-straw/15">
        <div>
          <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-ball-red dark:text-straw">
            Cricket Analytics
          </p>
          <h2
            id="tournament-stats-heading"
            className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk sm:text-3xl"
          >
            Tournament Statistics
          </h2>
        </div>
        <span className="rounded-full border border-deep-green/15 bg-chalk px-3 py-1 text-xs font-semibold text-deep-green/80 dark:border-straw/20 dark:bg-[#071F17] dark:text-straw">
          Completed + Live Innings
        </span>
      </div>

      {/* 6 Primary KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {summaryCards.map((card, idx) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ y: -2 }}
            transition={{ duration: 0.22, delay: Math.min(idx * 0.04, 0.2) }}
            className="rounded-xl border border-deep-green/15 bg-chalk/80 p-3 shadow-sm transition-shadow hover:shadow-md dark:border-straw/20 dark:bg-[#071F17]"
          >
            <p className="text-[11px] font-bold uppercase tracking-wider text-deep-green/65 dark:text-straw/80">
              {card.label}
            </p>
            <p
              className={`mt-1 font-scoreboard text-3xl font-extrabold leading-none tabular-nums ${card.accent}`}
            >
              {card.value}
            </p>
            <p className="mt-1.5 text-[11px] font-medium leading-tight text-deep-green/65 dark:text-chalk/65">
              {card.sub}
            </p>
          </motion.div>
        ))}
      </div>

      {/* Extras Breakdown Bar */}
      <div className="rounded-xl border border-deep-green/15 bg-chalk/70 p-3.5 dark:border-straw/20 dark:bg-[#071F17]">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-deep-green dark:text-straw">
            Extras Breakdown
          </h3>
          <span className="font-scoreboard text-sm font-bold text-deep-green dark:text-chalk">
            Total: {extrasBreakdown.total.toLocaleString()}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-lg border border-deep-green/10 bg-white px-3 py-2 dark:border-straw/15 dark:bg-[#0B2D22]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-deep-green/60 dark:text-chalk/60">
              Wides (WD)
            </p>
            <p className="font-scoreboard text-2xl font-extrabold text-deep-green dark:text-chalk tabular-nums">
              {extrasBreakdown.wides}
            </p>
          </div>
          <div className="rounded-lg border border-deep-green/10 bg-white px-3 py-2 dark:border-straw/15 dark:bg-[#0B2D22]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-deep-green/60 dark:text-chalk/60">
              No Balls (NB)
            </p>
            <p className="font-scoreboard text-2xl font-extrabold text-deep-green dark:text-chalk tabular-nums">
              {extrasBreakdown.noBalls}
            </p>
          </div>
          <div className="rounded-lg border border-deep-green/10 bg-white px-3 py-2 dark:border-straw/15 dark:bg-[#0B2D22]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-deep-green/60 dark:text-chalk/60">
              Byes (B)
            </p>
            <p className="font-scoreboard text-2xl font-extrabold text-deep-green dark:text-chalk tabular-nums">
              {extrasBreakdown.byes}
            </p>
          </div>
          <div className="rounded-lg border border-deep-green/10 bg-white px-3 py-2 dark:border-straw/15 dark:bg-[#0B2D22]">
            <p className="text-[10px] font-bold uppercase tracking-widest text-deep-green/60 dark:text-chalk/60">
              Leg Byes (LB)
            </p>
            <p className="font-scoreboard text-2xl font-extrabold text-deep-green dark:text-chalk tabular-nums">
              {extrasBreakdown.legByes}
            </p>
          </div>
        </div>
        {extrasBreakdown.other > 0 && (
          <p className="mt-2 text-xs font-medium text-deep-green/70 dark:text-chalk/70">
            Other penalty/adjustments: {extrasBreakdown.other}
          </p>
        )}
      </div>

      {/* Tournament Awards */}
      {(awards.manOfTheTournament ||
        awards.bestBatter ||
        awards.bestBowler) && (
        <div className="space-y-4">
          <AwardsSpotlight
            title="Tournament Awards"
            subtitle="DVPPL Cricket Leaders"
            mvpLabel="Man of the Tournament"
            mvp={awards.manOfTheTournament}
            bestBatter={awards.bestBatter}
            bestBowler={awards.bestBowler}
          />

          <div className="grid gap-4 md:grid-cols-2">
            {awards.topBatters.length > 0 && (
              <div className="rounded-xl border border-deep-green/15 bg-chalk/70 p-3.5 dark:border-straw/20 dark:bg-[#071F17]">
                <h3 className="mb-2 font-display text-sm font-extrabold uppercase tracking-wider text-deep-green dark:text-straw">
                  Top Run Scorers
                </h3>
                <ul className="divide-y divide-deep-green/10 text-xs dark:divide-straw/15">
                  {awards.topBatters.map((b, idx) => (
                    <li
                      key={b.playerId}
                      className="flex items-center justify-between gap-2 py-2"
                    >
                      <Link
                        to={`/players/${b.playerId}`}
                        className="truncate font-semibold text-deep-green transition-colors hover:text-ball-red dark:text-chalk dark:hover:text-straw"
                      >
                        {idx + 1}. {b.name}{' '}
                        <span className="text-[10px] font-bold uppercase text-deep-green/60 dark:text-straw/75">
                          ({b.teamShort})
                        </span>
                      </Link>
                      <span className="shrink-0 font-scoreboard text-sm font-extrabold text-deep-green dark:text-straw">
                        {b.runs}{' '}
                        <span className="text-[11px] font-normal text-deep-green/70 dark:text-chalk/70">
                          ({b.balls}b • SR {b.strikeRate.toFixed(0)})
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {awards.topBowlers.length > 0 && (
              <div className="rounded-xl border border-deep-green/15 bg-chalk/70 p-3.5 dark:border-straw/20 dark:bg-[#071F17]">
                <h3 className="mb-2 font-display text-sm font-extrabold uppercase tracking-wider text-deep-green dark:text-straw">
                  Top Wicket Takers
                </h3>
                <ul className="divide-y divide-deep-green/10 text-xs dark:divide-straw/15">
                  {awards.topBowlers.map((bw, idx) => (
                    <li
                      key={bw.playerId}
                      className="flex items-center justify-between gap-2 py-2"
                    >
                      <Link
                        to={`/players/${bw.playerId}`}
                        className="truncate font-semibold text-deep-green transition-colors hover:text-ball-red dark:text-chalk dark:hover:text-straw"
                      >
                        {idx + 1}. {bw.name}{' '}
                        <span className="text-[10px] font-bold uppercase text-deep-green/60 dark:text-straw/75">
                          ({bw.teamShort})
                        </span>
                      </Link>
                      <span className="shrink-0 font-scoreboard text-sm font-extrabold text-ball-red dark:text-straw">
                        {bw.wickets}w{' '}
                        <span className="text-[11px] font-normal text-deep-green/70 dark:text-chalk/70">
                          ({bw.runsConceded}r • {formatOvers(bw.balls)} ov)
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Team-wise Batting Comparison */}
      {activeTeams.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-deep-green dark:text-straw">
            Team Batting Comparison
          </h3>
          <div className="overflow-x-auto rounded-xl border border-deep-green/15 dark:border-straw/20">
            <table className="min-w-full border-collapse text-left text-sm">
              <thead className="bg-deep-green text-xs font-bold uppercase tracking-wider text-chalk dark:bg-[#071F17] dark:text-straw">
                <tr>
                  <th className="sticky left-0 z-10 bg-deep-green px-3 py-2.5 dark:bg-[#071F17]">
                    Team
                  </th>
                  <th className="px-3 py-2.5 text-right">Inn</th>
                  <th className="px-3 py-2.5 text-right">Runs</th>
                  <th className="px-3 py-2.5 text-right">Ov</th>
                  <th className="px-3 py-2.5 text-right">RR</th>
                  <th className="px-3 py-2.5 text-right">4s</th>
                  <th className="px-3 py-2.5 text-right">6s</th>
                  <th className="px-3 py-2.5 text-right">Wkts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-deep-green/10 bg-white dark:divide-straw/15 dark:bg-[#0B2D22]">
                {activeTeams.map((row) => (
                  <tr
                    key={row.teamId}
                    className="transition-colors hover:bg-straw/10"
                  >
                    <td className="sticky left-0 z-10 bg-white px-3 py-2 font-semibold text-deep-green dark:bg-[#0B2D22] dark:text-chalk">
                      <Link
                        to={`/teams/${row.teamId}`}
                        className="inline-flex items-center gap-2 hover:text-ball-red dark:hover:text-straw"
                      >
                        <span className="rounded bg-deep-green/10 px-1.5 py-0.5 font-display text-xs font-extrabold text-deep-green dark:bg-straw/15 dark:text-straw">
                          {row.teamShort}
                        </span>
                        <span className="truncate">{row.teamName}</span>
                      </Link>
                    </td>
                    <td className="px-3 py-2 text-right font-scoreboard font-bold tabular-nums text-deep-green/80 dark:text-chalk/80">
                      {row.inningsPlayed}
                    </td>
                    <td className="px-3 py-2 text-right font-scoreboard text-base font-extrabold tabular-nums text-deep-green dark:text-chalk">
                      {row.runsScored}
                    </td>
                    <td className="px-3 py-2 text-right font-scoreboard font-bold tabular-nums text-deep-green/75 dark:text-chalk/75">
                      {formatOvers(row.ballsFaced)}
                    </td>
                    <td className="px-3 py-2 text-right font-scoreboard font-bold tabular-nums text-deep-green dark:text-straw">
                      {row.runRate.toFixed(2)}
                    </td>
                    <td className="px-3 py-2 text-right font-scoreboard font-bold tabular-nums text-deep-green dark:text-chalk">
                      {row.fours}
                    </td>
                    <td className="px-3 py-2 text-right font-scoreboard font-bold tabular-nums text-ball-red">
                      {row.sixes}
                    </td>
                    <td className="px-3 py-2 text-right font-scoreboard font-bold tabular-nums text-deep-green/80 dark:text-chalk/80">
                      {row.wicketsLost}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
