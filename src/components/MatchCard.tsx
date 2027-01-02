import { Link } from 'react-router-dom';
import { computeMatchAwards, formatOvers, type Match } from '../data/api';
import { StatusBadge } from './StatusBadge';
import { TeamBadge } from './TeamBadge';

function formatMatchDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getTeamInningsScore(match: Match, teamId: string) {
  const inn = match.innings.find((i) => i.battingTeamId === teamId);
  if (!inn) return null;
  return `${inn.runs}/${inn.wickets} (${formatOvers(inn.balls)})`;
}

export function MatchCard({
  match,
  seasonLabel,
}: {
  match: Match;
  seasonLabel?: string;
}) {
  const isLive = match.status === 'live';
  const isCompleted = match.status === 'completed';

  const scoreA = getTeamInningsScore(match, match.teamAId);
  const scoreB = getTeamInningsScore(match, match.teamBId);

  const linkTarget = isLive ? '/' : `/matches/${match.id}`;
  const currentInnings = isLive
    ? match.innings[match.currentInningsIndex]
    : undefined;
  const manOfTheMatch = isCompleted
    ? computeMatchAwards(match).manOfTheMatch
    : null;

  return (
    <Link
      to={linkTarget}
      aria-label={`Match ${match.matchNumber}: ${match.teamAName} vs ${match.teamBName}, ${match.status}`}
      className={`group block min-w-0 rounded-2xl border p-4 shadow-md transition-all hover:border-[#FFC233]/55 active:scale-[0.99] ${
        isLive
          ? 'border-[#E5332A]/60 bg-gradient-to-br from-[#132A55] to-[#0B1B3A] ring-1 ring-[#E5332A]/35'
          : 'border-white/12 bg-[#132A55]/90 hover:bg-[#132A55]'
      }`}
    >
      {/* Top Row: Match #, Group, Stage & Status */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F7F9FF]/75">
          <span className="rounded-md bg-[#0B1B3A] px-2 py-0.5 font-display text-[#FFC233] ring-1 ring-white/10">
            M{match.matchNumber}
          </span>
          {match.group && (
            <span className="rounded-md border border-[#FFC233]/35 bg-[#FFC233]/15 px-1.5 py-0.5 font-display text-[#FFC233]">
              Grp {match.group}
            </span>
          )}
          {seasonLabel && (
            <span className="hidden rounded-md bg-white/10 px-1.5 py-0.5 font-display text-[10px] text-[#F7F9FF]/80 sm:inline-block">
              {seasonLabel}
            </span>
          )}
          <span className="truncate font-semibold text-[#F7F9FF]/80">
            {match.stage}
          </span>
        </div>
        <StatusBadge status={match.status} className="shrink-0" />
      </div>

      {/* Matchup Rows */}
      <div className="mt-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <TeamBadge
              shortName={match.teamAShort}
              name={match.teamAName}
              size="sm"
              tone={
                isCompleted && match.winnerTeamId === match.teamAId
                  ? 'gold'
                  : 'green'
              }
            />
            <span
              className={`truncate font-display text-base font-extrabold uppercase tracking-wide sm:text-lg ${
                isCompleted && match.winnerTeamId === match.teamAId
                  ? 'text-[#FFC233]'
                  : 'text-[#F7F9FF]'
              }`}
              title={match.teamAName}
            >
              {match.teamAName}
            </span>
          </div>
          <span className="shrink-0 font-scoreboard text-sm font-extrabold tabular-nums text-[#F7F9FF] sm:text-base">
            {scoreA ?? (
              <span className="text-xs font-semibold text-[#F7F9FF]/45">—</span>
            )}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <TeamBadge
              shortName={match.teamBShort}
              name={match.teamBName}
              size="sm"
              tone={
                isCompleted && match.winnerTeamId === match.teamBId
                  ? 'gold'
                  : 'green'
              }
            />
            <span
              className={`truncate font-display text-base font-extrabold uppercase tracking-wide sm:text-lg ${
                isCompleted && match.winnerTeamId === match.teamBId
                  ? 'text-[#FFC233]'
                  : 'text-[#F7F9FF]'
              }`}
              title={match.teamBName}
            >
              {match.teamBName}
            </span>
          </div>
          <span className="shrink-0 font-scoreboard text-sm font-extrabold tabular-nums text-[#F7F9FF] sm:text-base">
            {scoreB ?? (
              <span className="text-xs font-semibold text-[#F7F9FF]/45">—</span>
            )}
          </span>
        </div>
      </div>

      {/* Footer Info */}
      <div className="mt-3.5 border-t border-white/10 pt-2.5 text-xs">
        {isLive && (
          <div className="flex items-center justify-between gap-2">
            <span className="min-w-0 truncate font-semibold text-[#F7F9FF]/90">
              {currentInnings
                ? `${currentInnings.battingTeamShort} batting • Inn ${currentInnings.inningsNumber}`
                : 'In progress'}
            </span>
            <span className="shrink-0 font-display text-xs font-extrabold uppercase tracking-wider text-[#FFC233] group-hover:underline">
              Watch Live →
            </span>
          </div>
        )}

        {isCompleted && (
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 truncate font-bold text-[#6EE7B7]">
                {match.result ?? 'Completed'}
              </span>
              <span className="shrink-0 font-display text-xs font-extrabold uppercase tracking-wider text-[#FFC233] group-hover:underline">
                Scorecard →
              </span>
            </div>
            {manOfTheMatch && (
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#FFC233]">
                <span aria-hidden="true">★</span>
                <span className="truncate">
                  MoM: {manOfTheMatch.name}
                  {manOfTheMatch.runs > 0 || manOfTheMatch.balls > 0
                    ? ` (${manOfTheMatch.runs}(${manOfTheMatch.balls})`
                    : ''}
                  {manOfTheMatch.wickets > 0 || manOfTheMatch.bowlingBalls > 0
                    ? `${manOfTheMatch.runs > 0 || manOfTheMatch.balls > 0 ? ', ' : ' ('}${manOfTheMatch.wickets}/${manOfTheMatch.runsConceded}`
                    : ''}
                  {manOfTheMatch.runs > 0 ||
                  manOfTheMatch.balls > 0 ||
                  manOfTheMatch.wickets > 0 ||
                  manOfTheMatch.bowlingBalls > 0
                    ? ')'
                    : ''}
                </span>
              </div>
            )}
          </div>
        )}

        {!isLive && !isCompleted && (
          <div className="flex items-center justify-between gap-2 text-[#F7F9FF]/75">
            <span className="truncate font-scoreboard text-[11px] font-medium tabular-nums">
              {formatMatchDate(match.startTime)}
            </span>
            <span className="shrink-0 font-display text-[11px] font-extrabold uppercase tracking-wider text-[#FFC233] group-hover:underline">
              Info &amp; Squads →
            </span>
          </div>
        )}
      </div>
    </Link>
  );
}
