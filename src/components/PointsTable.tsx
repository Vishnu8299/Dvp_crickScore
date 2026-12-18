import { Link } from 'react-router-dom';
import { formatNrr, type TeamStanding } from '../data/api';
import { TeamBadge } from './TeamBadge';

interface PointsTableProps {
  standings: TeamStanding[];
}

export function PointsTable({ standings }: PointsTableProps) {
  return (
    <section className="overflow-hidden rounded-2xl border border-deep-green/15 bg-white shadow-sm dark:border-straw/20 dark:bg-[#0B2D22]">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[580px] border-collapse text-left text-sm">
          <thead className="bg-deep-green text-xs uppercase tracking-wider text-chalk dark:bg-[#051812]">
            <tr>
              <th className="w-16 px-3 py-3.5 text-center font-bold">Pos</th>
              <th className="sticky left-0 z-10 bg-deep-green px-4 py-3.5 font-bold dark:bg-[#051812]">
                Team
              </th>
              <th className="px-3 py-3.5 text-right font-bold">P</th>
              <th className="px-3 py-3.5 text-right font-bold">W</th>
              <th className="px-3 py-3.5 text-right font-bold">L</th>
              <th className="px-3 py-3.5 text-right font-bold">NRR</th>
              <th className="px-4 py-3.5 text-right font-bold">Pts</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-deep-green/10 dark:divide-straw/15">
            {standings.map((row) => {
              const isQualifyingTopTwo = row.rank <= 2;
              const nrrFormatted = formatNrr(row.nrr);
              const rowBg = isQualifyingTopTwo
                ? 'bg-straw/15 dark:bg-straw/[0.06]'
                : 'bg-white dark:bg-[#0B2D22]';
              const stickyBg = isQualifyingTopTwo
                ? 'bg-[#FCF6E3] dark:bg-[#103628]'
                : 'bg-white dark:bg-[#0B2D22]';

              return (
                <tr
                  key={row.teamId}
                  className={`transition-colors hover:bg-deep-green/[0.03] dark:hover:bg-white/[0.04] ${rowBg}`}
                >
                  <td className="relative px-3 py-3.5 text-center">
                    {isQualifyingTopTwo && (
                      <span
                        className="absolute inset-y-1.5 left-0 w-1 rounded-r bg-straw"
                        aria-hidden="true"
                      />
                    )}
                    <div className="inline-flex items-center gap-1">
                      <span
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-lg font-scoreboard text-base font-extrabold ${
                          isQualifyingTopTwo
                            ? 'bg-straw text-deep-green shadow-sm'
                            : 'bg-deep-green/10 text-deep-green/75 dark:bg-white/10 dark:text-chalk/80'
                        }`}
                      >
                        {row.rank}
                      </span>
                    </div>
                  </td>

                  <td
                    className={`sticky left-0 z-10 max-w-[165px] px-3 py-3.5 shadow-[2px_0_8px_-2px_rgba(0,0,0,0.08)] dark:shadow-[2px_0_8px_-2px_rgba(0,0,0,0.35)] sm:max-w-none sm:px-4 ${stickyBg}`}
                  >
                    <Link
                      to={`/teams/${row.teamId}`}
                      className="group flex items-center gap-2.5"
                    >
                      <TeamBadge
                        shortName={row.teamShort}
                        name={row.teamName}
                        size="xs"
                        tone={isQualifyingTopTwo ? 'gold' : 'green'}
                      />
                      <div className="min-w-0">
                        <span className="block truncate font-display text-lg font-extrabold uppercase tracking-wide text-deep-green transition-colors group-hover:text-ball-red dark:text-chalk dark:group-hover:text-straw">
                          {row.teamName}
                        </span>
                        {isQualifyingTopTwo && (
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-deep-green/65 dark:text-straw/80">
                            Top 2 Qualifier Zone
                          </span>
                        )}
                      </div>
                    </Link>
                  </td>

                  <td className="px-3 py-3.5 text-right font-scoreboard text-base font-medium text-deep-green/85 dark:text-chalk/85">
                    {row.played}
                  </td>
                  <td className="px-3 py-3.5 text-right font-scoreboard text-base font-bold text-deep-green dark:text-chalk">
                    {row.won}
                  </td>
                  <td className="px-3 py-3.5 text-right font-scoreboard text-base font-medium text-deep-green/85 dark:text-chalk/85">
                    {row.lost}
                  </td>
                  <td
                    className={`px-3 py-3.5 text-right font-scoreboard text-base font-bold ${
                      row.nrr > 0
                        ? 'text-deep-green dark:text-straw'
                        : row.nrr < 0
                          ? 'text-ball-red'
                          : 'text-deep-green/70 dark:text-chalk/70'
                    }`}
                  >
                    {nrrFormatted}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <span className="inline-flex min-w-[2.25rem] justify-center rounded-lg bg-deep-green/10 px-2 py-0.5 font-scoreboard text-lg font-extrabold text-deep-green dark:bg-straw/15 dark:text-straw">
                      {row.points}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-deep-green/10 bg-deep-green/[0.04] px-4 py-3 text-xs font-medium text-deep-green/75 dark:border-straw/15 dark:bg-black/20 dark:text-chalk/75">
        <span>Win = 2 points. Ties broken by net run rate.</span>
        <span className="inline-flex items-center gap-1.5 font-semibold text-deep-green dark:text-straw">
          <span className="h-2.5 w-2.5 rounded-sm bg-straw" aria-hidden="true" />
          Top 2 Qualification Spots
        </span>
      </div>
    </section>
  );
}
