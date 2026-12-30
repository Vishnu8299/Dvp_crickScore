import { Link } from 'react-router-dom';
import { formatNrr, type TeamStanding } from '../data/api';
import { TeamBadge } from './TeamBadge';

interface PointsTableProps {
  standings: TeamStanding[];
}

export function PointsTable({ standings }: PointsTableProps) {
  return (
    <section className="overflow-hidden rounded-2xl border border-deep-green/15 bg-white/95 shadow-sm backdrop-blur-md dark:border-straw/25 dark:bg-[#072017]/95">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[320px] border-collapse text-left text-sm">
          <thead className="bg-deep-green text-[11px] uppercase tracking-wider text-chalk dark:bg-[#051812] sm:text-xs">
            <tr>
              <th className="w-9 px-1.5 py-3 text-center font-bold sm:w-16 sm:px-3 sm:py-3.5">
                Pos
              </th>
              <th className="sticky left-0 z-10 bg-deep-green px-2 py-3 font-bold dark:bg-[#051812] sm:px-4 sm:py-3.5">
                Team
              </th>
              <th className="px-1.5 py-3 text-right font-bold sm:px-3 sm:py-3.5">
                P
              </th>
              <th className="px-1.5 py-3 text-right font-bold sm:px-3 sm:py-3.5">
                W
              </th>
              <th className="px-1.5 py-3 text-right font-bold sm:px-3 sm:py-3.5">
                L
              </th>
              <th className="px-1.5 py-3 text-right font-bold sm:px-3 sm:py-3.5">
                NRR
              </th>
              <th className="px-2 py-3 text-right font-bold sm:px-4 sm:py-3.5">
                Pts
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-deep-green/10 dark:divide-straw/15">
            {standings.map((row) => {
              const isQualifyingTopTwo = row.rank <= 2;
              const nrrFormatted = formatNrr(row.nrr);
              const rowBg = isQualifyingTopTwo
                ? 'bg-straw/15 dark:bg-straw/[0.06]'
                : 'bg-transparent';
              const stickyBg = isQualifyingTopTwo
                ? 'bg-[#FCF6E3] dark:bg-[#103628]'
                : 'bg-white dark:bg-[#072017]';

              return (
                <tr
                  key={row.teamId}
                  className={`transition-colors hover:bg-deep-green/[0.03] dark:hover:bg-white/[0.04] ${rowBg}`}
                >
                  <td className="relative px-1.5 py-3 text-center sm:px-3 sm:py-3.5">
                    {isQualifyingTopTwo && (
                      <span
                        className="absolute inset-y-1.5 left-0 w-1 rounded-r bg-straw"
                        aria-hidden="true"
                      />
                    )}
                    <div className="inline-flex items-center gap-1">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-lg font-scoreboard text-sm font-extrabold sm:h-7 sm:w-7 sm:text-base ${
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
                    className={`sticky left-0 z-10 max-w-[138px] px-2 py-3 shadow-[2px_0_8px_-2px_rgba(0,0,0,0.08)] dark:shadow-[2px_0_8px_-2px_rgba(0,0,0,0.35)] sm:max-w-none sm:px-4 sm:py-3.5 ${stickyBg}`}
                  >
                    <Link
                      to={`/teams/${row.teamId}`}
                      className="group flex items-center gap-2 sm:gap-2.5"
                    >
                      <TeamBadge
                        shortName={row.teamShort}
                        name={row.teamName}
                        size="xs"
                        tone={isQualifyingTopTwo ? 'gold' : 'green'}
                        className="hidden sm:inline-flex"
                      />
                      <div className="min-w-0">
                        <span className="block font-display text-base font-extrabold uppercase leading-tight tracking-wide text-deep-green break-words transition-colors group-hover:text-ball-red dark:text-chalk dark:group-hover:text-straw sm:text-lg">
                          {row.teamName}
                        </span>
                        {isQualifyingTopTwo && (
                          <span className="block text-[9px] font-bold uppercase tracking-wider text-deep-green/65 dark:text-straw/80 sm:text-[10px]">
                            Top 2 Qualifier
                          </span>
                        )}
                      </div>
                    </Link>
                  </td>

                  <td className="px-1.5 py-3 text-right font-scoreboard text-sm font-medium text-deep-green/85 dark:text-chalk/85 sm:px-3 sm:py-3.5 sm:text-base">
                    {row.played}
                  </td>
                  <td className="px-1.5 py-3 text-right font-scoreboard text-sm font-bold text-deep-green dark:text-chalk sm:px-3 sm:py-3.5 sm:text-base">
                    {row.won}
                  </td>
                  <td className="px-1.5 py-3 text-right font-scoreboard text-sm font-medium text-deep-green/85 dark:text-chalk/85 sm:px-3 sm:py-3.5 sm:text-base">
                    {row.lost}
                  </td>
                  <td
                    className={`whitespace-nowrap px-1.5 py-3 text-right font-scoreboard text-xs font-bold sm:px-3 sm:py-3.5 sm:text-base ${
                      row.nrr > 0
                        ? 'text-deep-green dark:text-straw'
                        : row.nrr < 0
                          ? 'text-ball-red'
                          : 'text-deep-green/70 dark:text-chalk/70'
                    }`}
                  >
                    {nrrFormatted}
                  </td>
                  <td className="px-2 py-3 text-right sm:px-4 sm:py-3.5">
                    <span className="inline-flex min-w-[1.85rem] justify-center rounded-lg bg-deep-green/10 px-1.5 py-0.5 font-scoreboard text-base font-extrabold text-deep-green dark:bg-straw/15 dark:text-straw sm:min-w-[2.25rem] sm:px-2 sm:text-lg">
                      {row.points}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-deep-green/10 bg-deep-green/[0.04] px-3.5 py-3 text-[11px] font-medium text-deep-green/75 dark:border-straw/15 dark:bg-black/25 dark:text-chalk/75 sm:px-4 sm:text-xs">
        <span>Win = 2 points. Ties broken by net run rate.</span>
        <span className="inline-flex items-center gap-1.5 font-semibold text-deep-green dark:text-straw">
          <span className="h-2.5 w-2.5 rounded-sm bg-straw" aria-hidden="true" />
          Top 2 Qualification Spots
        </span>
      </div>
    </section>
  );
}
