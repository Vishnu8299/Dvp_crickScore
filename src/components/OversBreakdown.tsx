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
    return 'bg-[#E5332A] text-[#F7F9FF] font-extrabold shadow-sm';
  }
  if (
    ball.extraType === 'wide' ||
    ball.extraType === 'noball' ||
    ball.extraType === 'bye' ||
    ball.extraType === 'legbye'
  ) {
    return 'border border-dashed border-[#FFC233]/70 bg-[#FFC233]/15 text-[#FFC233] font-bold';
  }
  if (ball.runsOffBat === 6 && !ball.overthrowRuns) {
    return 'bg-[#E5332A] text-[#F7F9FF] font-extrabold shadow-sm';
  }
  if (ball.runsOffBat === 4 && !ball.overthrowRuns) {
    return 'bg-[#FFC233] text-[#0B1B3A] font-extrabold shadow-sm';
  }
  if (ball.runsOffBat >= 1) {
    return 'bg-white/15 text-[#F7F9FF] font-bold';
  }
  return 'border border-white/20 text-[#F7F9FF]/70 font-medium';
}

export function OversBreakdown({
  inningsList,
}: {
  inningsList: Array<Pick<Innings | MatchSummaryInnings, 'inningsNumber' | 'battingTeamShort' | 'battingTeamName' | 'recentBalls'>>;
}) {
  const populated = inningsList.filter((inn) => inn.recentBalls.length > 0);
  if (populated.length === 0) {
    return (
      <div className="rounded-2xl border border-white/15 bg-[#132A55]/90 p-6 text-center text-sm text-[#F7F9FF]/70">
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
            className="overflow-hidden rounded-2xl border border-white/15 bg-[#132A55]/95 shadow-lg"
          >
            <div className="flex items-center justify-between border-b border-white/10 bg-[#0B1B3A] px-4 py-3">
              <h3 className="truncate font-display text-lg font-extrabold uppercase tracking-wide text-[#F7F9FF]">
                {inn.battingTeamName} —{' '}
                {inn.inningsNumber === 1 ? '1st Innings' : '2nd Innings'} Overs
              </h3>
              <span className="shrink-0 font-scoreboard text-xs font-bold uppercase tracking-wider tabular-nums text-[#FFC233]">
                {overs.length} over{overs.length === 1 ? '' : 's'}
              </span>
            </div>

            <ul className="divide-y divide-white/10">
              {overs.map((ov) => (
                <li
                  key={`ov-row-${inn.inningsNumber}-${ov.over}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-[#FFC233] px-2 py-0.5 font-display text-xs font-extrabold uppercase tracking-wider text-[#0B1B3A]">
                        Over {ov.over}
                      </span>
                      {ov.bowlerNames.length > 0 && (
                        <span className="truncate text-xs font-semibold text-[#F7F9FF]/75">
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
                    <p className="font-scoreboard text-xl font-extrabold tabular-nums text-[#FFC233]">
                      {ov.runs} {ov.runs === 1 ? 'run' : 'runs'}
                    </p>
                    {ov.wickets > 0 && (
                      <p className="text-[11px] font-bold uppercase tracking-wider tabular-nums text-[#FCA5A5]">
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
