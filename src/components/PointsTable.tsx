import { Link } from 'react-router-dom';
import { formatNrr, type TeamStanding } from '../data/api';

interface PointsTableProps {
  standings: TeamStanding[];
  title?: string;
}

export function PointsTable({ standings, title }: PointsTableProps) {
  return (
    <section className="overflow-hidden rounded-2xl border border-white/15 bg-[#132A55]/95 shadow-lg">
      {title && (
        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#0B1B3A]/70 px-3.5 py-2.5">
          <h3 className="truncate font-display text-base font-extrabold uppercase tracking-wider text-[#F7F9FF]">
            {title}
          </h3>
          <span className="shrink-0 font-scoreboard text-[11px] font-bold uppercase tracking-wider text-[#FFC233]">
            Top 2 Qualify
          </span>
        </div>
      )}

      <table className="w-full table-fixed border-collapse text-left text-xs sm:text-sm">
        <thead className="bg-[#0B1B3A] font-display text-[11px] uppercase tracking-wider text-[#F7F9FF]/80 sm:text-xs">
          <tr>
            <th className="w-7 px-1 py-2.5 text-center font-bold sm:w-12 sm:px-3">
              #
            </th>
            <th className="w-auto px-1.5 py-2.5 font-bold sm:px-3">
              Team
            </th>
            <th
              className="w-[22px] px-0.5 py-2.5 text-center font-bold sm:w-11 sm:px-2"
              title="Played"
            >
              P
            </th>
            <th
              className="w-[22px] px-0.5 py-2.5 text-center font-bold sm:w-11 sm:px-2"
              title="Won"
            >
              W
            </th>
            <th
              className="w-[22px] px-0.5 py-2.5 text-center font-bold sm:w-11 sm:px-2"
              title="Lost"
            >
              L
            </th>
            <th
              className="w-[50px] px-1 py-2.5 text-right font-bold sm:w-20 sm:px-3"
              title="Net Run Rate"
            >
              NRR
            </th>
            <th
              className="w-[34px] px-1.5 py-2.5 text-right font-bold text-[#FFC233] sm:w-14 sm:px-3"
              title="Points"
            >
              Pts
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10">
          {standings.map((row) => {
            const topTwo = row.rank <= 2 && row.played > 0;
            const nrrPositive = row.nrr > 0;
            const nrrNegative = row.nrr < 0;
            return (
              <tr
                key={row.teamId}
                className={`transition-colors hover:bg-white/[0.04] ${
                  topTwo ? 'bg-[#1FA66A]/[0.08]' : ''
                }`}
              >
                <td className="px-1 py-2.5 text-center sm:px-3">
                  <span
                    className={`inline-flex h-5 w-5 items-center justify-center rounded-md font-scoreboard text-[11px] font-extrabold tabular-nums sm:h-6 sm:w-6 sm:text-xs ${
                      topTwo
                        ? 'bg-[#FFC233] text-[#0B1B3A]'
                        : 'bg-[#0B1B3A] text-[#F7F9FF]/75 ring-1 ring-white/10'
                    }`}
                  >
                    {row.rank}
                  </span>
                </td>

                <td className="min-w-0 px-1.5 py-2.5 sm:px-3">
                  <Link
                    to={`/teams/${row.teamId}`}
                    className="group flex min-h-[40px] min-w-0 items-center gap-1.5 py-0.5"
                    title={row.teamName}
                  >
                    <span className="min-w-0 flex-1 line-clamp-2 break-words font-display text-[13px] font-extrabold uppercase leading-tight tracking-wide text-[#F7F9FF] transition-colors group-hover:text-[#FFC233] sm:text-base">
                      {row.teamName}
                    </span>
                    {topTwo && (
                      <span className="shrink-0 rounded bg-[#1FA66A]/25 px-1 py-0.5 font-display text-[9px] font-extrabold uppercase leading-none tracking-wider text-[#6EE7B7] ring-1 ring-[#1FA66A]/45">
                        Q
                      </span>
                    )}
                  </Link>
                </td>

                <td className="px-0.5 py-2.5 text-center font-scoreboard text-xs font-semibold tabular-nums text-[#F7F9FF]/80 sm:px-2 sm:text-sm">
                  {row.played}
                </td>
                <td className="px-0.5 py-2.5 text-center font-scoreboard text-xs font-bold tabular-nums text-[#6EE7B7] sm:px-2 sm:text-sm">
                  {row.won}
                </td>
                <td className="px-0.5 py-2.5 text-center font-scoreboard text-xs font-semibold tabular-nums text-[#F7F9FF]/65 sm:px-2 sm:text-sm">
                  {row.lost}
                </td>
                <td
                  className={`px-1 py-2.5 text-right font-scoreboard text-[11px] font-bold tabular-nums sm:px-3 sm:text-sm ${
                    nrrPositive
                      ? 'text-[#6EE7B7]'
                      : nrrNegative
                      ? 'text-[#FCA5A5]'
                      : 'text-[#F7F9FF]/70'
                  }`}
                >
                  {formatNrr(row.nrr)}
                </td>
                <td className="px-1.5 py-2.5 text-right font-scoreboard text-sm font-extrabold tabular-nums text-[#FFC233] sm:px-3 sm:text-base">
                  {row.points}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0B1B3A]/75 px-3.5 py-2 text-[11px] text-[#F7F9FF]/70">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-[#1FA66A]/25 text-[9px] font-extrabold text-[#6EE7B7] ring-1 ring-[#1FA66A]/45">
            Q
          </span>
          Top 2 Qualify
        </span>
        <span className="font-scoreboard tabular-nums text-[#F7F9FF]/75">
          Win = 2 pts • Tie = 1 pt
        </span>
      </div>
    </section>
  );
}
