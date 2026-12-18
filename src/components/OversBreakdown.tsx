import type { BallEvent, Innings, MatchSummaryInnings } from '../types';

export interface OverSummary {
  over: number;
  balls: BallEvent[];
  runs: number;
  wickets: number;
  bowlerNames: string[];
}

export function groupBallsByOver(recentBalls: BallEvent[]): OverSummary[] {
  const byOver = new Map<number, BallEvent[]>();
  for (const ball of recentBalls) {
    const list = byOver.get(ball.over);
    if (list) {
      list.push(ball);
    } else {
      byOver.set(ball.over, [ball]);
    }
  }

  return Array.from(byOver.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([over, balls]) => {
      const runs = balls.reduce((sum, b) => sum + b.totalRuns, 0);
      const wickets = balls.reduce((sum, b) => sum + (b.isWicket ? 1 : 0), 0);
      const bowlerNames = Array.from(
        new Set(balls.map((b) => b.bowlerName).filter(Boolean)),
      );
      return { over, balls, runs, wickets, bowlerNames };
    });
}

function getLightDarkChipClasses(ball: BallEvent): string {
  if (ball.isWicket) {
    return 'bg-ball-red text-chalk font-extrabold shadow-sm';
  }
  if (
    ball.extraType === 'wide' ||
    ball.extraType === 'noball' ||
    ball.extraType === 'bye' ||
    ball.extraType === 'legbye'
  ) {
    return 'border border-dashed border-deep-green/50 bg-straw/20 text-deep-green font-bold dark:border-straw dark:bg-straw/15 dark:text-straw';
  }
  if (ball.runsOffBat === 6 && !ball.overthrowRuns) {
    return 'bg-ball-red text-chalk font-extrabold shadow-sm';
  }
  if (ball.runsOffBat === 4 && !ball.overthrowRuns) {
    return 'bg-straw text-deep-green font-extrabold shadow-sm';
  }
  if (ball.runsOffBat >= 1) {
    return 'bg-deep-green/10 text-deep-green font-bold dark:bg-white/15 dark:text-chalk';
  }
  return 'border border-deep-green/20 text-deep-green/70 font-medium dark:border-white/20 dark:text-chalk/70';
}

export function OversBreakdown({
  inningsList,
}: {
  inningsList: Array<Pick<Innings | MatchSummaryInnings, 'inningsNumber' | 'battingTeamShort' | 'battingTeamName' | 'recentBalls'>>;
}) {
  const populated = inningsList.filter((inn) => inn.recentBalls.length > 0);
  if (populated.length === 0) {
    return (
      <div className="rounded-2xl border border-deep-green/15 bg-white p-6 text-center text-sm text-deep-green/70 dark:border-straw/20 dark:bg-[#0B2D22] dark:text-chalk/70">
        Over-by-over breakdown will appear once deliveries are recorded.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {[...populated].reverse().map((inn) => {
        const overs = groupBallsByOver(inn.recentBalls);
        return (
          <section
            key={inn.inningsNumber}
            className="overflow-hidden rounded-2xl border border-deep-green/15 bg-white shadow-sm dark:border-straw/20 dark:bg-[#0B2D22]"
          >
            <div className="flex items-center justify-between border-b border-deep-green/10 bg-deep-green/5 px-4 py-3 dark:border-straw/15 dark:bg-black/20">
              <h3 className="font-display text-lg font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
                {inn.battingTeamName} —{' '}
                {inn.inningsNumber === 1 ? '1st Innings' : '2nd Innings'} Overs
              </h3>
              <span className="font-scoreboard text-xs font-bold uppercase tracking-wider text-deep-green/70 dark:text-straw">
                {overs.length} over{overs.length === 1 ? '' : 's'}
              </span>
            </div>

            <ul className="divide-y divide-deep-green/10 dark:divide-straw/10">
              {overs.map((ov) => (
                <li
                  key={`ov-row-${inn.inningsNumber}-${ov.over}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-deep-green px-2 py-0.5 font-display text-xs font-extrabold uppercase tracking-wider text-straw dark:bg-straw dark:text-deep-green">
                        Over {ov.over}
                      </span>
                      {ov.bowlerNames.length > 0 && (
                        <span className="text-xs font-semibold text-deep-green/75 dark:text-chalk/75">
                          {ov.bowlerNames.join(', ')}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {ov.balls.map((ball) => (
                        <span
                          key={ball.id}
                          title={ball.commentary}
                          className={`inline-flex h-7 min-w-[1.85rem] items-center justify-center rounded-full px-1.5 font-scoreboard text-xs ${getLightDarkChipClasses(ball)}`}
                        >
                          {ball.chipLabel}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="font-scoreboard text-xl font-extrabold text-deep-green dark:text-straw">
                      {ov.runs} {ov.runs === 1 ? 'run' : 'runs'}
                    </p>
                    {ov.wickets > 0 && (
                      <p className="text-[11px] font-bold uppercase tracking-wider text-ball-red dark:text-chalk/80">
                        {ov.wickets} wkt{ov.wickets === 1 ? '' : 's'}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
