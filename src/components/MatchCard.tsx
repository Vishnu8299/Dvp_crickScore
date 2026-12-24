import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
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
  const isLive = match.status === 'live';
  const isCompleted = match.status === 'completed';

  const scoreA = getTeamInningsScore(match, match.teamAId);
  const scoreB = getTeamInningsScore(match, match.teamBId);
  const awards = isCompleted ? computeMatchAwards(match) : null;

  const cardInner = (
    <motion.article
      whileHover={{ y: -3 }}
      transition={{ type: 'spring', stiffness: 380, damping: 26 }}
      className={`group relative overflow-hidden rounded-2xl bg-white p-4 shadow-sm transition-shadow dark:bg-[#0B2D22] sm:p-5 ${
        isLive
          ? 'ring-2 ring-ball-red/75 hover:shadow-lg hover:shadow-ball-red/10 dark:ring-ball-red/85'
          : 'border border-deep-green/15 hover:border-deep-green/35 hover:shadow-lg hover:shadow-deep-green/10 dark:border-straw/20 dark:hover:border-straw/45 dark:hover:shadow-black/40'
      }`}
    >
      {isLive && (
        <span
          className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-ball-red/70 animate-pulse"
          aria-hidden="true"
        />
      )}

      {/* Meta Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-deep-green/10 pb-3 dark:border-straw/15">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-deep-green/70 dark:text-chalk/70">
          <span className="rounded-md bg-deep-green/10 px-2 py-0.5 font-scoreboard text-sm font-bold text-deep-green dark:bg-black/30 dark:text-straw">
            {formatTime(match.startTime)}
          </span>
          {seasonLabel && (
            <span className="rounded-md bg-straw/25 px-2 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-deep-green dark:bg-straw/15 dark:text-straw">
              {seasonLabel}
            </span>
          )}
          <span className="uppercase tracking-wider">
            Match {match.matchNumber}
          </span>
          <span aria-hidden="true" className="opacity-40">
            •
          </span>
          <span>{match.stage}</span>
        </div>
        <StatusBadge status={match.status} />
      </div>

      {/* Matchup Rows */}
      <div className="mt-3.5 space-y-2.5">
        {/* Team A */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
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
              className={`truncate font-display text-xl font-extrabold uppercase tracking-wide ${
                isCompleted && match.winnerTeamId === match.teamAId
                  ? 'text-deep-green dark:text-straw'
                  : 'text-deep-green dark:text-chalk'
              }`}
            >
              {match.teamAName}
            </span>
          </div>

          {scoreA ? (
            <div className="shrink-0 text-right">
              <span className="font-scoreboard text-xl font-extrabold text-deep-green dark:text-chalk">
                {scoreA.score}
              </span>
              <span className="ml-1.5 font-scoreboard text-xs font-semibold text-deep-green/65 dark:text-straw/80">
                ({scoreA.overs})
              </span>
            </div>
          ) : (
            <span className="text-xs font-semibold uppercase tracking-wider text-deep-green/45 dark:text-chalk/45">
              —
            </span>
          )}
        </div>

        {/* Team B */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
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
              className={`truncate font-display text-xl font-extrabold uppercase tracking-wide ${
                isCompleted && match.winnerTeamId === match.teamBId
                  ? 'text-deep-green dark:text-straw'
                  : 'text-deep-green dark:text-chalk'
              }`}
            >
              {match.teamBName}
            </span>
          </div>

          {scoreB ? (
            <div className="shrink-0 text-right">
              <span className="font-scoreboard text-xl font-extrabold text-deep-green dark:text-chalk">
                {scoreB.score}
              </span>
              <span className="ml-1.5 font-scoreboard text-xs font-semibold text-deep-green/65 dark:text-straw/80">
                ({scoreB.overs})
              </span>
            </div>
          ) : (
            <span className="text-xs font-semibold uppercase tracking-wider text-deep-green/45 dark:text-chalk/45">
              —
            </span>
          )}
        </div>
      </div>

      {/* Footer / Result / CTA */}
      {isCompleted && match.result && (
        <div className="mt-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2 rounded-xl bg-deep-green/5 px-3 py-2 text-xs font-bold text-deep-green dark:bg-black/25 dark:text-straw">
            <span>{match.result}</span>
            <span className="text-[10px] uppercase tracking-wider text-ball-red dark:text-straw">
              Scorecard →
            </span>
          </div>
          {awards?.manOfTheMatch && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-straw/40 bg-straw/15 px-3 py-1.5 text-[11px] font-semibold text-deep-green dark:border-straw/25 dark:bg-straw/10 dark:text-straw">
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
        <div className="mt-3.5 flex items-center justify-between gap-2 rounded-xl bg-ball-red/10 px-3 py-2 text-xs font-extrabold uppercase tracking-wider text-ball-red dark:bg-ball-red/20 dark:text-straw">
          <span>Match in progress</span>
          <span className="transition-transform group-hover:translate-x-0.5">
            Watch Live →
          </span>
        </div>
      )}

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

  if (isCompleted) {
    return (
      <Link
        to={`/matches/${match.id}`}
        className="block rounded-2xl focus:outline-none focus:ring-2 focus:ring-deep-green dark:focus:ring-straw"
      >
        {cardInner}
      </Link>
    );
  }

  return cardInner;
}
