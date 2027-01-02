import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { formatOvers, type Match, type Team } from '../data/api';
import { collectTeamSquad } from '../engine/squads';
import { StatusBadge } from './StatusBadge';
import { TeamBadge } from './TeamBadge';

interface FlippableMatchCardProps {
  match: Match;
  teams: Team[];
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

/**
 * 3D flippable match card for LivePage:
 * Front shows match summary & score; tapping flips in 3D (rotateY) to reveal both squads.
 */
export function FlippableMatchCard({
  match,
  teams,
  seasonLabel,
}: FlippableMatchCardProps) {
  const [isFlipped, setIsFlipped] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  const isLive = match.status === 'live';
  const isCompleted = match.status === 'completed';

  const scoreA = getTeamInningsScore(match, match.teamAId);
  const scoreB = getTeamInningsScore(match, match.teamBId);
  const teamAWon = isCompleted && match.winnerTeamId === match.teamAId;
  const teamBWon = isCompleted && match.winnerTeamId === match.teamBId;

  const teamAObj = useMemo(
    () => teams.find((t) => t.id === match.teamAId),
    [teams, match.teamAId],
  );
  const teamBObj = useMemo(
    () => teams.find((t) => t.id === match.teamBId),
    [teams, match.teamBId],
  );
  const squadA = useMemo(
    () => collectTeamSquad(match.teamAId, teamAObj, match, null),
    [match, teamAObj],
  );
  const squadB = useMemo(
    () => collectTeamSquad(match.teamBId, teamBObj, match, null),
    [match, teamBObj],
  );

  return (
    <div className="perspective-card w-full">
      <motion.div
        animate={{ rotateY: isFlipped ? 180 : 0 }}
        transition={
          prefersReducedMotion
            ? { duration: 0.05 }
            : { duration: 0.42, ease: [0.22, 1, 0.36, 1] }
        }
        className="preserve-3d relative grid w-full"
        style={{ willChange: 'transform' }}
      >
        {/* FRONT FACE: Fixture & Score Summary */}
        <article
          onClick={() => setIsFlipped(true)}
          role="button"
          tabIndex={isFlipped ? -1 : 0}
          aria-label={`Match ${match.matchNumber}: ${match.teamAName} vs ${match.teamBName}. Tap to flip for squads.`}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setIsFlipped(true);
            }
          }}
          className={`backface-hidden col-start-1 row-start-1 flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border bg-[#132A55]/95 p-3.5 text-flood-white shadow-lg transition-colors sm:p-4 ${
            isLive
              ? 'border-ball-red/80 ring-1 ring-ball-red/50'
              : 'border-white/15 hover:border-boundary-gold/50'
          } ${isFlipped ? 'pointer-events-none' : ''}`}
        >
          <div>
            {/* Accent bar */}
            <div
              className={`-mx-3.5 -mt-3.5 mb-3 h-1 sm:-mx-4 sm:-mt-4 ${
                isLive
                  ? 'bg-gradient-to-r from-ball-red via-boundary-gold to-ball-red'
                  : isCompleted
                    ? 'bg-gradient-to-r from-pitch-green via-boundary-gold/70 to-transparent'
                    : 'bg-gradient-to-r from-boundary-gold via-pitch-green/60 to-transparent'
              }`}
            />

            {/* Header badges */}
            <div className="flex items-start justify-between gap-2 pb-2.5">
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                <span className="rounded-lg bg-boundary-gold px-2 py-0.5 font-display text-xs font-extrabold uppercase tracking-wider text-[#0B1B3A]">
                  Match {match.matchNumber}
                </span>
                {match.group && (
                  <span className="rounded-lg border border-boundary-gold/40 bg-[#0B1B3A]/70 px-2 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-boundary-gold">
                    Grp {match.group}
                  </span>
                )}
                {seasonLabel && (
                  <span className="rounded-lg border border-white/15 bg-white/5 px-2 py-0.5 font-display text-[11px] font-bold uppercase tracking-wider text-flood-white/80">
                    {seasonLabel}
                  </span>
                )}
                <span className="rounded-lg bg-white/10 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-flood-white/85">
                  {match.stage}
                </span>
              </div>
              <StatusBadge status={match.status} className="shrink-0" />
            </div>

            {/* Teams matchup */}
            <div className="space-y-2 rounded-xl border border-white/10 bg-[#0B1B3A]/70 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <TeamBadge
                    shortName={match.teamAShort}
                    name={match.teamAName}
                    size="sm"
                    tone={teamAWon ? 'gold' : 'green'}
                  />
                  <span
                    className={`truncate font-display text-lg font-extrabold uppercase tracking-wide ${
                      teamAWon ? 'text-boundary-gold' : 'text-flood-white'
                    }`}
                  >
                    {match.teamAName}
                  </span>
                </div>
                {scoreA && (
                  <div className="shrink-0 text-right">
                    <span className="block font-scoreboard text-xl font-extrabold leading-none text-flood-white">
                      {scoreA.score}
                    </span>
                    <span className="block font-scoreboard text-[11px] font-bold text-boundary-gold">
                      ({scoreA.overs})
                    </span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span className="h-px flex-1 bg-white/10" />
                <span className="font-display text-[10px] font-extrabold uppercase tracking-[0.2em] text-boundary-gold">
                  vs
                </span>
                <span className="h-px flex-1 bg-white/10" />
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <TeamBadge
                    shortName={match.teamBShort}
                    name={match.teamBName}
                    size="sm"
                    tone={teamBWon ? 'gold' : 'green'}
                  />
                  <span
                    className={`truncate font-display text-lg font-extrabold uppercase tracking-wide ${
                      teamBWon ? 'text-boundary-gold' : 'text-flood-white'
                    }`}
                  >
                    {match.teamBName}
                  </span>
                </div>
                {scoreB && (
                  <div className="shrink-0 text-right">
                    <span className="block font-scoreboard text-xl font-extrabold leading-none text-flood-white">
                      {scoreB.score}
                    </span>
                    <span className="block font-scoreboard text-[11px] font-bold text-boundary-gold">
                      ({scoreB.overs})
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Front Footer Actions (>= 44px touch targets) */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="min-w-0 flex-1 text-xs">
              {isCompleted && match.result ? (
                <p className="truncate font-bold text-pitch-green">
                  {match.result}
                </p>
              ) : (
                <p className="truncate font-semibold text-flood-white/75">
                  <span className="font-scoreboard font-bold text-boundary-gold">
                    {formatTime(match.startTime)}
                  </span>{' '}
                  • {match.venue}
                </p>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsFlipped(true);
                }}
                className="inline-flex min-h-[44px] items-center rounded-xl border border-boundary-gold/45 bg-[#0B1B3A]/85 px-3 font-display text-xs font-extrabold uppercase tracking-wider text-boundary-gold transition-colors hover:bg-boundary-gold hover:text-[#0B1B3A]"
              >
                Squads ↻
              </button>
              <Link
                to={`/matches/${match.id}`}
                onClick={(e) => e.stopPropagation()}
                className="inline-flex min-h-[44px] items-center rounded-xl bg-boundary-gold px-3 font-display text-xs font-extrabold uppercase tracking-wider text-[#0B1B3A] transition-opacity hover:opacity-90"
              >
                Details →
              </Link>
            </div>
          </div>
        </article>

        {/* BACK FACE: Playing Squads Preview (rotateY 180deg) */}
        <article
          className={`backface-hidden col-start-1 row-start-1 flex flex-col justify-between overflow-hidden rounded-2xl border border-boundary-gold/55 bg-[#132A55] p-3.5 text-flood-white shadow-xl sm:p-4 ${
            !isFlipped ? 'pointer-events-none' : ''
          }`}
          style={{ transform: 'rotateY(180deg)' }}
        >
          <div>
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <div className="min-w-0">
                <p className="font-display text-[11px] font-extrabold uppercase tracking-[0.18em] text-boundary-gold">
                  Match {match.matchNumber} Squads
                </p>
                <p className="truncate font-display text-base font-extrabold uppercase text-flood-white">
                  {match.teamAShort} vs {match.teamBShort}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsFlipped(false)}
                className="inline-flex min-h-[44px] shrink-0 items-center rounded-xl border border-white/20 bg-[#0B1B3A] px-3 font-display text-xs font-extrabold uppercase tracking-wider text-boundary-gold transition-colors hover:border-boundary-gold"
              >
                Score ↻
              </button>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              {[
                {
                  short: match.teamAShort,
                  players: squadA,
                },
                {
                  short: match.teamBShort,
                  players: squadB,
                },
              ].map((side) => (
                <div
                  key={side.short}
                  className="rounded-xl border border-white/10 bg-[#0B1B3A]/75 p-2.5"
                >
                  <p className="mb-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-boundary-gold">
                    {side.short} ({side.players.length})
                  </p>
                  {side.players.length === 0 ? (
                    <p className="text-[11px] text-flood-white/55">
                      No squad listed
                    </p>
                  ) : (
                    <ul className="max-h-32 space-y-1 overflow-y-auto pr-1 text-[11px] font-medium text-flood-white/90">
                      {side.players.map((p) => (
                        <li
                          key={p.id}
                          className="flex items-center justify-between gap-1 truncate"
                        >
                          <span className="truncate">{p.name}</span>
                          <span className="shrink-0 font-display text-[10px] font-bold uppercase text-boundary-gold">
                            {p.isCaptain
                              ? 'C'
                              : p.isViceCaptain
                                ? 'VC'
                                : p.isWicketkeeper
                                  ? 'WK'
                                  : p.role}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 pt-1">
            <span className="truncate text-[11px] font-medium text-flood-white/65">
              {match.venue}
            </span>
            <Link
              to={`/matches/${match.id}`}
              className="inline-flex min-h-[44px] shrink-0 items-center rounded-xl bg-pitch-green px-3.5 font-display text-xs font-extrabold uppercase tracking-wider text-[#0B1B3A] shadow-sm transition-opacity hover:opacity-90"
            >
              Full Match &amp; Stats →
            </Link>
          </div>
        </article>
      </motion.div>
    </div>
  );
}
