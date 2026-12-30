import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { computeMatchAwards, formatOvers, type Match } from '../data/api';
import { StatusBadge } from './StatusBadge';
import { TeamBadge } from './TeamBadge';

interface MatchCardProps {
  match: Match;
  seasonLabel?: string;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getTeamInningsScore(match: Match, teamId: string) {
  const inn = match.innings.find((i) => i.battingTeamId === teamId);
  if (!inn) return null;
  return {
    score: `${inn.runs}/${inn.wickets}`,
    overs: `${formatOvers(inn.balls)} ov`,
  };
}

export function MatchCard({ match, seasonLabel }: MatchCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const isLive = match.status === 'live';
  const isCompleted = match.status === 'completed';
  const currentBattingTeamId =
    isLive ? match.innings[match.currentInningsIndex]?.battingTeamId : undefined;

  const scoreA = getTeamInningsScore(match, match.teamAId);
  const scoreB = getTeamInningsScore(match, match.teamBId);
  const awards = isCompleted ? computeMatchAwards(match) : null;

  const teamAWon = isCompleted && match.winnerTeamId === match.teamAId;
  const teamBWon = isCompleted && match.winnerTeamId === match.teamBId;

  const cardInner = (
    <motion.article
      whileHover={prefersReducedMotion ? undefined : { y: -3 }}
      whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
      className={`group relative overflow-hidden rounded-2xl bg-white/95 shadow-sm backdrop-blur-md transition-shadow dark:bg-[#072017]/95 ${
        isLive
          ? 'ring-2 ring-ball-red/85 shadow-lg shadow-ball-red/15'
          : 'border border-deep-green/15 hover:border-deep-green/35 hover:shadow-lg hover:shadow-deep-green/10 dark:border-straw/25 dark:hover:border-straw/50 dark:hover:shadow-black/45'
      }`}
    >
      {/* Top Broadcast Status Strip */}
      <div
        aria-hidden="true"
        className={`h-1 w-full ${
          isLive
            ? 'bg-gradient-to-r from-ball-red via-straw to-ball-red'
            : isCompleted
              ? 'bg-gradient-to-r from-deep-green via-straw/70 to-deep-green/30 dark:from-straw/80 dark:via-straw/35 dark:to-transparent'
              : 'bg-gradient-to-r from-straw via-straw/40 to-transparent'
        }`}
      />

      <div className="p-3.5 sm:p-5">
        {/* Meta Header */}
        <div className="flex items-start justify-between gap-2 pb-3">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs font-semibold text-deep-green/75 dark:text-chalk/75">
            <span className="inline-flex items-center rounded-lg bg-deep-green px-2 py-0.5 font-display text-xs font-extrabold uppercase tracking-wider text-straw shadow-sm dark:bg-straw dark:text-deep-green">
              Match {match.matchNumber}
            </span>
            {match.group && (
              <span className="rounded-lg border border-straw/50 bg-straw/25 px-2 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-deep-green dark:border-straw/35 dark:bg-straw/15 dark:text-straw">
                Group {match.group}
              </span>
            )}
            {seasonLabel && (
              <span className="rounded-lg border border-straw/40 bg-straw/20 px-2 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-deep-green dark:border-straw/30 dark:bg-straw/10 dark:text-straw">
                {seasonLabel}
              </span>
            )}
            <span className="rounded-lg bg-deep-green/[0.06] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-deep-green/80 dark:bg-white/10 dark:text-chalk/85">
              {match.stage}
            </span>
          </div>
          <StatusBadge status={match.status} className="shrink-0" />
        </div>

        {/* Team Matchup Arena */}
        <div className="rounded-xl border border-deep-green/10 bg-deep-green/[0.03] p-3 dark:border-straw/15 dark:bg-black/25">
          {/* Team A */}
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
              <TeamBadge
                shortName={match.teamAShort}
                name={match.teamAName}
                size="sm"
                tone={
                  teamAWon
                    ? 'gold'
                    : isLive && currentBattingTeamId === match.teamAId
                      ? 'red'
                      : 'green'
                }
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`font-display text-lg font-extrabold uppercase leading-tight tracking-wide break-words sm:text-xl ${
                      teamAWon
                        ? 'text-deep-green dark:text-straw'
                        : 'text-deep-green dark:text-chalk'
                    }`}
                  >
                    {match.teamAName}
                  </span>
                  {isLive && currentBattingTeamId === match.teamAId && (
                    <span
                      className="h-2 w-2 shrink-0 rounded-full bg-ball-red animate-pulse"
                      title="Batting now"
                    />
                  )}
                </div>
              </div>
            </div>

            {scoreA && (
              <div className="shrink-0 text-right">
                <span className="block font-scoreboard text-2xl font-extrabold leading-none text-deep-green dark:text-chalk">
                  {scoreA.score}
                </span>
                <span className="mt-0.5 block font-scoreboard text-[11px] font-bold text-deep-green/65 dark:text-straw/80">
                  ({scoreA.overs})
                </span>
              </div>
            )}
          </div>

          {/* Sleek VS Hairline Divider */}
          <div className="my-2 flex items-center gap-2">
            <span className="h-px flex-1 bg-deep-green/10 dark:bg-straw/15" />
            <span className="rounded-full border border-deep-green/10 bg-white px-2 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-[0.2em] text-deep-green/60 dark:border-straw/20 dark:bg-[#0B2D22] dark:text-straw/85">
              vs
            </span>
            <span className="h-px flex-1 bg-deep-green/10 dark:bg-straw/15" />
          </div>

          {/* Team B */}
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
              <TeamBadge
                shortName={match.teamBShort}
                name={match.teamBName}
                size="sm"
                tone={
                  teamBWon
                    ? 'gold'
                    : isLive && currentBattingTeamId === match.teamBId
                      ? 'red'
                      : 'green'
                }
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`font-display text-lg font-extrabold uppercase leading-tight tracking-wide break-words sm:text-xl ${
                      teamBWon
                        ? 'text-deep-green dark:text-straw'
                        : 'text-deep-green dark:text-chalk'
                    }`}
                  >
                    {match.teamBName}
                  </span>
                  {isLive && currentBattingTeamId === match.teamBId && (
                    <span
                      className="h-2 w-2 shrink-0 rounded-full bg-ball-red animate-pulse"
                      title="Batting now"
                    />
                  )}
                </div>
              </div>
            </div>

            {scoreB && (
              <div className="shrink-0 text-right">
                <span className="block font-scoreboard text-2xl font-extrabold leading-none text-deep-green dark:text-chalk">
                  {scoreB.score}
                </span>
                <span className="mt-0.5 block font-scoreboard text-[11px] font-bold text-deep-green/65 dark:text-straw/80">
                  ({scoreB.overs})
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Footer Strip: Upcoming Time, Venue & CTA / Live CTA / Completed Result + Awards */}
        {!isCompleted && !isLive && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-deep-green/10 bg-deep-green/[0.04] px-3 py-2 text-xs dark:border-straw/20 dark:bg-black/25">
            <div className="flex min-w-0 items-center gap-2">
              <div className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-deep-green/10 px-2 py-0.5 font-scoreboard text-sm font-extrabold text-deep-green dark:bg-straw/15 dark:text-straw">
                <svg
                  className="h-3.5 w-3.5 shrink-0 opacity-85"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
                <span>{formatTime(match.startTime)}</span>
              </div>
              <span className="min-w-0 truncate text-[11px] font-semibold text-deep-green/70 dark:text-chalk/75">
                {match.venue}
              </span>
            </div>
            <span className="shrink-0 rounded-lg bg-deep-green/10 px-2.5 py-1 font-display text-[11px] font-extrabold uppercase tracking-wider text-deep-green transition-transform group-hover:translate-x-0.5 dark:bg-straw/15 dark:text-straw">
              Info &amp; Squads →
            </span>
          </div>
        )}

        {isCompleted && match.result && (
          <div className="mt-3 space-y-2">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-deep-green/10 bg-deep-green/[0.05] px-3 py-2.5 text-xs font-bold text-deep-green dark:border-straw/20 dark:bg-black/25 dark:text-straw">
              <span className="leading-snug">{match.result}</span>
              <span className="shrink-0 rounded-lg bg-deep-green px-2.5 py-1 font-display text-[11px] font-extrabold uppercase tracking-wider text-straw transition-transform group-hover:translate-x-0.5 dark:bg-straw dark:text-deep-green">
                Scorecard →
              </span>
            </div>
            {awards?.manOfTheMatch && (
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border border-straw/40 bg-straw/15 px-3 py-1.5 text-[11px] font-semibold text-deep-green dark:border-straw/25 dark:bg-straw/10 dark:text-straw">
                <span>
                  ★ MoM: <strong>{awards.manOfTheMatch.name}</strong>
                </span>
                <span className="opacity-85">
                  {awards.bestBatter
                    ? `Bat: ${awards.bestBatter.name} ${awards.bestBatter.runs}`
                    : ''}
                  {awards.bestBatter && awards.bestBowler ? ' • ' : ''}
                  {awards.bestBowler
                    ? `Bowl: ${awards.bestBowler.name} ${awards.bestBowler.wickets}-${awards.bestBowler.runsConceded}`
                    : ''}
                </span>
              </div>
            )}
          </div>
        )}

        {isLive && (
          <div className="mt-3 flex min-h-[42px] items-center justify-between gap-2 rounded-xl border border-ball-red/30 bg-ball-red/10 px-3 py-2 text-xs font-extrabold uppercase tracking-wider text-ball-red dark:border-ball-red/40 dark:bg-ball-red/20 dark:text-straw">
            <span className="flex min-w-0 items-center gap-1.5 truncate">
              <span className="h-2 w-2 shrink-0 rounded-full bg-ball-red animate-pulse" />
              <span className="truncate">Live • {formatTime(match.startTime)}</span>
            </span>
            <span className="shrink-0 rounded-lg bg-ball-red px-2.5 py-1 font-display text-[11px] font-extrabold uppercase tracking-wider text-chalk shadow-sm transition-transform group-hover:translate-x-0.5">
              Watch Live →
            </span>
          </div>
        )}
      </div>
    </motion.article>
  );

  if (isLive) {
    return (
      <Link
        to="/"
        className="block rounded-2xl focus:outline-none focus:ring-2 focus:ring-ball-red"
      >
        {cardInner}
      </Link>
    );
  }

  return (
    <Link
      to={`/matches/${match.id}`}
      className="block rounded-2xl focus:outline-none focus:ring-2 focus:ring-deep-green dark:focus:ring-straw"
    >
      {cardInner}
    </Link>
  );
}
