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
      accent: 'text-[#F7F9FF]',
    },
    {
      label: 'Total Extras',
      value: totalExtras.toLocaleString(),
      sub: `WD ${extrasBreakdown.wides} • NB ${extrasBreakdown.noBalls} • B ${extrasBreakdown.byes} • LB ${extrasBreakdown.legByes}`,
      accent: 'text-[#FFC233]',
    },
    {
      label: 'Total Fours (4s)',
      value: totalFours.toLocaleString(),
      sub: 'Batter boundary 4s',
      accent: 'text-[#FFC233]',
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
      accent: 'text-[#F7F9FF]',
    },
    {
      label: 'Matches Played',
      value: matchesPlayed.toLocaleString(),
      sub: `${completedMatches} completed${liveMatches > 0 ? ` • ${liveMatches} live` : ''}`,
      accent: 'text-[#FFC233]',
    },
  ];

  const activeTeams = teamBatting.filter((t) => t.inningsPlayed > 0);

  return (
    <section
      aria-labelledby="tournament-stats-heading"
      className="space-y-4 rounded-2xl border border-white/15 bg-[#132A55]/95 p-4 shadow-lg sm:p-5"
    >
      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-white/10 pb-3">
        <div>
          <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-[#FFC233]">
            Cricket Analytics
          </p>
          <h2
            id="tournament-stats-heading"
            className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF] sm:text-3xl"
          >
            Tournament Statistics
          </h2>
        </div>
        <span className="rounded-full border border-[#FFC233]/30 bg-[#0B1B3A] px-3 py-1 text-xs font-semibold tabular-nums text-[#FFC233]">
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
            className="min-w-0 rounded-xl border border-white/12 bg-[#0B1B3A]/85 p-3 shadow-sm transition-colors hover:border-[#FFC233]/40"
          >
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#FFC233]/85">
              {card.label}
            </p>
            <p
              className={`mt-1 font-scoreboard text-3xl font-extrabold leading-none tabular-nums ${card.accent}`}
            >
              {card.value}
            </p>
            <p className="mt-1.5 text-[11px] font-medium leading-tight text-[#F7F9FF]/65">
              {card.sub}
            </p>
          </motion.div>
        ))}
      </div>

      {/* Extras Breakdown Bar */}
      <div className="rounded-xl border border-white/12 bg-[#0B1B3A]/85 p-3.5">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#FFC233]">
            Extras Breakdown
          </h3>
          <span className="font-scoreboard text-sm font-bold tabular-nums text-[#F7F9FF]">
            Total: {extrasBreakdown.total.toLocaleString()}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-lg border border-white/10 bg-[#132A55]/90 px-3 py-2">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#F7F9FF]/60">
              Wides (WD)
            </p>
            <p className="font-scoreboard text-2xl font-extrabold text-[#F7F9FF] tabular-nums">
              {extrasBreakdown.wides}
            </p>
          </div>
          <div className="rounded-lg border border-white/10 bg-[#132A55]/90 px-3 py-2">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#F7F9FF]/60">
              No Balls (NB)
            </p>
            <p className="font-scoreboard text-2xl font-extrabold text-[#F7F9FF] tabular-nums">
              {extrasBreakdown.noBalls}
            </p>
          </div>
          <div className="rounded-lg border border-white/10 bg-[#132A55]/90 px-3 py-2">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#F7F9FF]/60">
              Byes (B)
            </p>
            <p className="font-scoreboard text-2xl font-extrabold text-[#F7F9FF] tabular-nums">
              {extrasBreakdown.byes}
            </p>
          </div>
          <div className="rounded-lg border border-white/10 bg-[#132A55]/90 px-3 py-2">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#F7F9FF]/60">
              Leg Byes (LB)
            </p>
            <p className="font-scoreboard text-2xl font-extrabold text-[#F7F9FF] tabular-nums">
              {extrasBreakdown.legByes}
            </p>
          </div>
        </div>
        {extrasBreakdown.other > 0 && (
          <p className="mt-2 text-xs font-medium text-[#F7F9FF]/70">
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
              <div className="rounded-xl border border-white/12 bg-[#0B1B3A]/85 p-3.5">
                <h3 className="mb-2 font-display text-sm font-extrabold uppercase tracking-wider text-[#FFC233]">
                  Top Run Scorers
                </h3>
                <ul className="divide-y divide-white/10 text-xs">
                  {awards.topBatters.map((b, idx) => (
                    <li
                      key={b.playerId}
                      className="flex items-center justify-between gap-2 py-2"
                    >
                      <Link
                        to={`/players/${b.playerId}`}
                        className="truncate font-semibold text-[#F7F9FF] transition-colors hover:text-[#FFC233]"
                      >
                        {idx + 1}. {b.name}{' '}
                        <span className="text-[10px] font-bold uppercase text-[#FFC233]/80">
                          ({b.teamShort})
                        </span>
                      </Link>
                      <span className="shrink-0 font-scoreboard text-sm font-extrabold tabular-nums text-[#FFC233]">
                        {b.runs}{' '}
                        <span className="text-[11px] font-normal text-[#F7F9FF]/70">
                          ({b.balls}b • SR {b.strikeRate.toFixed(0)})
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {awards.topBowlers.length > 0 && (
              <div className="rounded-xl border border-white/12 bg-[#0B1B3A]/85 p-3.5">
                <h3 className="mb-2 font-display text-sm font-extrabold uppercase tracking-wider text-[#FFC233]">
                  Top Wicket Takers
                </h3>
                <ul className="divide-y divide-white/10 text-xs">
                  {awards.topBowlers.map((bw, idx) => (
                    <li
                      key={bw.playerId}
                      className="flex items-center justify-between gap-2 py-2"
                    >
                      <Link
                        to={`/players/${bw.playerId}`}
                        className="truncate font-semibold text-[#F7F9FF] transition-colors hover:text-[#FFC233]"
                      >
                        {idx + 1}. {bw.name}{' '}
                        <span className="text-[10px] font-bold uppercase text-[#FFC233]/80">
                          ({bw.teamShort})
                        </span>
                      </Link>
                      <span className="shrink-0 font-scoreboard text-sm font-extrabold tabular-nums text-[#FCA5A5]">
                        {bw.wickets}w{' '}
                        <span className="text-[11px] font-normal text-[#F7F9FF]/70">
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
          <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#FFC233]">
            Team Batting Comparison
          </h3>
          <div className="overflow-x-auto rounded-xl border border-white/12">
            <table className="min-w-full border-collapse text-left text-sm">
              <thead className="bg-[#0B1B3A] font-display text-xs font-bold uppercase tracking-wider text-[#FFC233]">
                <tr>
                  <th className="sticky left-0 z-10 bg-[#0B1B3A] px-3 py-2.5">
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
              <tbody className="divide-y divide-white/10 bg-[#132A55]">
                {activeTeams.map((row) => (
                  <tr
                    key={row.teamId}
                    className="transition-colors hover:bg-white/[0.04]"
                  >
                    <td className="sticky left-0 z-10 max-w-[140px] bg-[#132A55] px-3 py-2 font-semibold text-[#F7F9FF]">
                      <Link
                        to={`/teams/${row.teamId}`}
                        className="inline-flex min-w-0 max-w-full items-center gap-2 hover:text-[#FFC233]"
                      >
                        <span className="shrink-0 rounded bg-[#0B1B3A] px-1.5 py-0.5 font-display text-xs font-extrabold text-[#FFC233]">
                          {row.teamShort}
                        </span>
                        <span className="truncate">{row.teamName}</span>
                      </Link>
                    </td>
                    <td className="px-3 py-2 text-right font-scoreboard font-bold tabular-nums text-[#F7F9FF]/80">
                      {row.inningsPlayed}
                    </td>
                    <td className="px-3 py-2 text-right font-scoreboard text-base font-extrabold tabular-nums text-[#F7F9FF]">
                      {row.runsScored}
                    </td>
                    <td className="px-3 py-2 text-right font-scoreboard font-bold tabular-nums text-[#F7F9FF]/75">
                      {formatOvers(row.ballsFaced)}
                    </td>
                    <td className="px-3 py-2 text-right font-scoreboard font-bold tabular-nums text-[#FFC233]">
                      {row.runRate.toFixed(2)}
                    </td>
                    <td className="px-3 py-2 text-right font-scoreboard font-bold tabular-nums text-[#F7F9FF]">
                      {row.fours}
                    </td>
                    <td className="px-3 py-2 text-right font-scoreboard font-bold tabular-nums text-ball-red">
                      {row.sixes}
                    </td>
                    <td className="px-3 py-2 text-right font-scoreboard font-bold tabular-nums text-[#F7F9FF]/80">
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
