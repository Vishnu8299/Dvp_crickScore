import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  formatOvers,
  formatPlayerDisplayName,
  formatRunRate,
  useTeams,
} from '../data/api';
import type {
  Batter,
  Bowler,
  FallOfWicket,
  Innings,
  Match,
  MatchSummary,
  MatchSummaryInnings,
} from '../types';
import { TeamBadge } from './TeamBadge';

interface NormalizedScorecardInnings {
  inningsNumber: 1 | 2;
  battingTeamName: string;
  battingTeamShort: string;
  runs: number;
  wickets: number;
  balls: number;
  overs: string;
  runRate: string;
  extras: {
    wides: number;
    noBalls: number;
    byes: number;
    legByes: number;
    total: number;
  };
  batters: Batter[];
  strikerId?: string;
  nonStrikerId?: string;
  bowlers: Bowler[];
  currentBowlerId?: string;
  didNotBat: { playerId: string; name: string }[];
  fallOfWickets: FallOfWicket[];
  isLiveInnings: boolean;
}

function deriveFallOfWicketsFromInnings(innings: Innings): FallOfWicket[] {
  const fows: FallOfWicket[] = [];
  if (!innings.recentBalls.some((b) => b.isWicket)) return fows;

  // Approximate running score only when full sequence is present; otherwise list batter & over
  let wicketCount = 0;
  for (const ball of innings.recentBalls) {
    if (!ball.isWicket) continue;
    wicketCount += 1;
    const batter = innings.batters.find(
      (b) => b.playerId === (ball.dismissedBatterId ?? ball.batterId),
    );
    fows.push({
      wicketNumber: wicketCount,
      score: innings.runs,
      overLabel: ball.overLabel,
      batterId: ball.dismissedBatterId ?? ball.batterId,
      batterName: batter?.name ?? ball.batterName,
      wicketType: ball.wicketType ?? 'out',
    });
  }
  return fows;
}

function normalizeFromMatch(match: Match): NormalizedScorecardInnings[] {
  return match.innings.map((inn, idx) => {
    const battedIds = new Set(inn.batters.map((b) => b.playerId));
    const didNotBat = (inn.battingOrder ?? []).filter(
      (p) => !battedIds.has(p.playerId),
    );
    const isLiveInnings =
      match.status === 'live' &&
      idx === match.currentInningsIndex &&
      !inn.isComplete;

    return {
      inningsNumber: inn.inningsNumber,
      battingTeamName: inn.battingTeamName,
      battingTeamShort: inn.battingTeamShort,
      runs: inn.runs,
      wickets: inn.wickets,
      balls: inn.balls,
      overs: formatOvers(inn.balls),
      runRate: formatRunRate(inn.runs, inn.balls),
      extras: {
        wides: inn.extras.wides,
        noBalls: inn.extras.noBalls,
        byes: inn.extras.byes,
        legByes: inn.extras.legByes ?? 0,
        total: inn.extras.total,
      },
      batters: inn.batters,
      strikerId: isLiveInnings ? inn.strikerId : undefined,
      nonStrikerId: isLiveInnings ? inn.nonStrikerId : undefined,
      bowlers: inn.bowlers,
      currentBowlerId: isLiveInnings ? inn.currentBowlerId : undefined,
      didNotBat,
      fallOfWickets: deriveFallOfWicketsFromInnings(inn),
      isLiveInnings,
    };
  });
}

function normalizeFromSummary(
  summary: MatchSummary,
): NormalizedScorecardInnings[] {
  return summary.innings.map((inn: MatchSummaryInnings) => ({
    inningsNumber: inn.inningsNumber,
    battingTeamName: inn.battingTeamName,
    battingTeamShort: inn.battingTeamShort,
    runs: inn.runs,
    wickets: inn.wickets,
    balls: inn.balls,
    overs: inn.overs,
    runRate: inn.runRate.toFixed(2),
    extras: {
      wides: inn.extras.wides,
      noBalls: inn.extras.noBalls,
      byes: inn.extras.byes,
      legByes: inn.extras.legByes,
      total: inn.extras.total,
    },
    batters: inn.batters,
    bowlers: inn.bowlers,
    didNotBat: [],
    fallOfWickets: inn.fallOfWickets,
    isLiveInnings: false,
  }));
}

interface MatchScorecardProps {
  match?: Match;
  summary?: MatchSummary;
  statusNote?: string;
}

export function MatchScorecard({
  match,
  summary,
  statusNote,
}: MatchScorecardProps) {
  const { teams } = useTeams();
  const inningsList = match
    ? normalizeFromMatch(match)
    : summary
      ? normalizeFromSummary(summary)
      : [];

  // Default all innings expanded so both 1st & 2nd innings are immediately readable; user can collapse any
  const [collapsedMap, setCollapsedMap] = useState<Record<number, boolean>>({});

  if (inningsList.length === 0) {
    return (
      <div className="rounded-2xl border border-deep-green/15 bg-white p-6 text-center text-sm text-deep-green/70 dark:border-straw/20 dark:bg-[#0B2D22] dark:text-chalk/70">
        Scorecard will appear once the first ball is bowled.
      </div>
    );
  }

  const toggleInnings = (innNum: number) => {
    setCollapsedMap((prev) => ({ ...prev, [innNum]: !prev[innNum] }));
  };

  return (
    <div className="space-y-4">
      {statusNote && (
        <div className="rounded-xl border border-ball-red/25 bg-ball-red/10 px-4 py-2.5 text-sm font-bold text-ball-red dark:border-straw/30 dark:bg-straw/10 dark:text-straw">
          {statusNote}
        </div>
      )}

      {inningsList.map((inn) => {
        const isCollapsed = Boolean(collapsedMap[inn.inningsNumber]);
        return (
          <section
            key={inn.inningsNumber}
            className="overflow-hidden rounded-2xl border border-deep-green/15 bg-white shadow-sm dark:border-straw/20 dark:bg-[#0B2D22]"
          >
            {/* Collapsible Cricbuzz-style Innings Header */}
            <button
              type="button"
              onClick={() => toggleInnings(inn.inningsNumber)}
              aria-expanded={!isCollapsed}
              className="flex w-full items-center justify-between gap-3 bg-deep-green px-4 py-3 text-left text-chalk transition-colors hover:bg-[#0e4d3a] dark:bg-[#062219] dark:hover:bg-[#093024]"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <TeamBadge
                  shortName={inn.battingTeamShort}
                  size="xs"
                  tone={inn.isLiveInnings ? 'red' : 'gold'}
                />
                <span className="truncate font-display text-lg font-extrabold uppercase tracking-wide sm:text-xl">
                  {inn.battingTeamName}{' '}
                  <span className="text-straw">
                    {inn.inningsNumber === 1 ? '1st inn' : '2nd inn'}
                  </span>
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-2.5">
                <span className="font-scoreboard text-xl font-extrabold text-chalk sm:text-2xl">
                  {inn.runs}-{inn.wickets}{' '}
                  <span className="text-sm font-semibold text-straw">
                    ({inn.overs})
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className="text-xs font-bold text-chalk/80"
                >
                  {isCollapsed ? '▼' : '▲'}
                </span>
              </div>
            </button>

            {!isCollapsed && (
              <div>
                {/* Batting Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-deep-green/10 bg-deep-green/5 text-[11px] uppercase tracking-wider text-deep-green/70 dark:border-straw/15 dark:bg-black/25 dark:text-straw/80">
                      <tr>
                        <th className="px-3 py-2.5 font-bold sm:px-4">Batter</th>
                        <th className="px-2 py-2.5 text-right font-bold">R</th>
                        <th className="px-2 py-2.5 text-right font-bold">B</th>
                        <th className="px-2 py-2.5 text-right font-bold">4s</th>
                        <th className="px-2 py-2.5 text-right font-bold">6s</th>
                        <th className="px-3 py-2.5 text-right font-bold sm:px-4">
                          SR
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-deep-green/10 dark:divide-straw/10">
                      {inn.batters.map((b) => {
                        const isStriker =
                          !b.isOut && inn.strikerId === b.playerId;
                        const isNonStriker =
                          !b.isOut && inn.nonStrikerId === b.playerId;
                        const sr =
                          b.balls > 0
                            ? ((b.runs / b.balls) * 100).toFixed(2)
                            : '0.00';

                        return (
                          <tr
                            key={b.playerId}
                            className={
                              isStriker
                                ? 'bg-straw/15 dark:bg-straw/10'
                                : ''
                            }
                          >
                            <td className="px-3 py-2.5 sm:px-4">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Link
                                  to={`/players/${b.playerId}`}
                                  className="font-semibold text-deep-green transition-colors hover:text-ball-red dark:text-sky-300 dark:hover:text-straw"
                                >
                                  {formatPlayerDisplayName(
                                    b.playerId,
                                    b.name,
                                    teams,
                                  )}
                                  {isStriker ? ' *' : ''}
                                </Link>
                                {isNonStriker && (
                                  <span className="rounded bg-deep-green/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-deep-green/70 dark:bg-white/10 dark:text-chalk/70">
                                    Crease
                                  </span>
                                )}
                              </div>
                              <p
                                className={`mt-0.5 text-xs ${
                                  b.isOut
                                    ? 'text-deep-green/65 dark:text-chalk/65'
                                    : 'font-semibold text-deep-green dark:text-straw'
                                }`}
                              >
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
                            <td className="px-3 py-2.5 text-right font-scoreboard text-base text-deep-green/80 dark:text-chalk/80 sm:px-4">
                              {sr}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Extras & Total Summary Strips (matching Cricbuzz reference) */}
                <div className="divide-y divide-deep-green/10 border-t border-deep-green/15 bg-chalk/65 text-xs dark:divide-straw/10 dark:border-straw/15 dark:bg-black/25">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
                    <span className="font-bold uppercase tracking-wider text-deep-green/80 dark:text-chalk/80">
                      Extras
                    </span>
                    <div className="text-right font-medium text-deep-green dark:text-chalk">
                      <strong className="font-scoreboard text-base">
                        {inn.extras.total}
                      </strong>{' '}
                      <span className="text-deep-green/70 dark:text-chalk/70">
                        (b {inn.extras.byes}, lb {inn.extras.legByes}, wd{' '}
                        {inn.extras.wides}, nb {inn.extras.noBalls})
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
                    <span className="font-bold uppercase tracking-wider text-deep-green dark:text-straw">
                      Total
                    </span>
                    <div className="flex flex-wrap items-baseline gap-3 text-right">
                      <span className="font-scoreboard text-lg font-extrabold text-deep-green dark:text-chalk">
                        {inn.runs}-{inn.wickets}{' '}
                        <span className="text-sm font-semibold text-deep-green/75 dark:text-chalk/75">
                          ({inn.overs} ov)
                        </span>
                      </span>
                      <span className="font-scoreboard text-sm font-bold text-deep-green/75 dark:text-straw">
                        CRR {inn.runRate}
                      </span>
                    </div>
                  </div>

                  {inn.didNotBat.length > 0 && (
                    <div className="px-3 py-2.5 sm:px-4">
                      <span className="mr-2 font-bold uppercase tracking-wider text-deep-green/70 dark:text-straw/80">
                        Did not bat:
                      </span>
                      <span className="text-deep-green/85 dark:text-chalk/85">
                        {inn.didNotBat.map((p, idx) => (
                          <span key={p.playerId}>
                            <Link
                              to={`/players/${p.playerId}`}
                              className="hover:text-ball-red dark:hover:text-straw"
                            >
                              {formatPlayerDisplayName(
                                p.playerId,
                                p.name,
                                teams,
                              )}
                            </Link>
                            {idx < inn.didNotBat.length - 1 ? ', ' : ''}
                          </span>
                        ))}
                      </span>
                    </div>
                  )}
                </div>

                {/* Bowling Table */}
                {inn.bowlers.length > 0 && (
                  <div className="overflow-x-auto border-t border-deep-green/15 dark:border-straw/20">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-deep-green/10 bg-deep-green/5 text-[11px] uppercase tracking-wider text-deep-green/70 dark:border-straw/15 dark:bg-black/30 dark:text-straw/80">
                        <tr>
                          <th className="px-3 py-2.5 font-bold sm:px-4">
                            Bowler
                          </th>
                          <th className="px-2 py-2.5 text-right font-bold">
                            O
                          </th>
                          <th className="px-2 py-2.5 text-right font-bold">
                            M
                          </th>
                          <th className="px-2 py-2.5 text-right font-bold">
                            R
                          </th>
                          <th className="px-2 py-2.5 text-right font-bold">
                            W
                          </th>
                          <th className="px-3 py-2.5 text-right font-bold sm:px-4">
                            ER
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-deep-green/10 dark:divide-straw/10">
                        {inn.bowlers.map((bw) => {
                          const isCurrent = inn.currentBowlerId === bw.playerId;
                          return (
                            <tr
                              key={bw.playerId}
                              className={
                                isCurrent ? 'bg-straw/15 dark:bg-straw/10' : ''
                              }
                            >
                              <td className="px-3 py-2.5 sm:px-4">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {isCurrent && (
                                    <span
                                      className="inline-block h-2 w-2 shrink-0 rounded-full bg-ball-red"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <Link
                                    to={`/players/${bw.playerId}`}
                                    className="font-semibold text-deep-green transition-colors hover:text-ball-red dark:text-sky-300 dark:hover:text-straw"
                                  >
                                    {formatPlayerDisplayName(
                                      bw.playerId,
                                      bw.name,
                                      teams,
                                    )}
                                  </Link>
                                  {isCurrent && (
                                    <span className="rounded bg-ball-red/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ball-red dark:bg-ball-red/25 dark:text-straw">
                                      Bowling
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-2 py-2.5 text-right font-scoreboard text-base font-bold text-deep-green/85 dark:text-chalk/85">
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
                              <td className="px-3 py-2.5 text-right font-scoreboard text-base text-deep-green/80 dark:text-chalk/80 sm:px-4">
                                {formatRunRate(bw.runsConceded, bw.balls)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Fall of Wickets */}
                {inn.fallOfWickets.length > 0 && (
                  <div className="border-t border-deep-green/10 bg-chalk/60 px-3 py-3 dark:border-straw/15 dark:bg-black/20 sm:px-4">
                    <p className="mb-1.5 text-[10px] font-bold uppercase tracking-widest text-deep-green/60 dark:text-straw/75">
                      Fall of Wickets
                    </p>
                    <div className="flex flex-wrap gap-2 text-xs">
                      {inn.fallOfWickets.map((f) => (
                        <span
                          key={`${f.wicketNumber}-${f.batterId}-${f.overLabel}`}
                          className="rounded-lg border border-deep-green/15 bg-white px-2 py-1 font-medium text-deep-green dark:border-straw/20 dark:bg-[#0B2D22] dark:text-chalk"
                        >
                          {summary ? (
                            <>
                              <strong className="font-scoreboard">
                                {f.score}-{f.wicketNumber}
                              </strong>{' '}
                              ({f.batterName}, {f.overLabel})
                            </>
                          ) : (
                            <>
                              <strong className="font-scoreboard">
                                W{f.wicketNumber}
                              </strong>{' '}
                              ({f.batterName}, {f.overLabel})
                            </>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
