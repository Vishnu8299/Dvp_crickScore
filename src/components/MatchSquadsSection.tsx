import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { resolveMatchSeasonId } from '../data/api';
import { collectTeamSquad } from '../engine/squads';
import type {
  Match,
  MatchSummary,
  PlayerHistory,
  Season,
  Team,
} from '../types';
import { PlayerCard } from './PlayerCard';
import { TeamBadge } from './TeamBadge';

interface MatchSquadsSectionProps {
  match?: Match | null;
  summary?: MatchSummary | null;
  teams: Team[];
  seasons: Season[];
  histories: PlayerHistory[];
}

function formatMatchDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function MatchSquadsSection({
  match,
  summary,
  teams,
  seasons,
  histories,
}: MatchSquadsSectionProps) {
  const [mobileTeamFilter, setMobileTeamFilter] = useState<'all' | 'A' | 'B'>(
    'all',
  );

  const meta = useMemo(() => {
    const teamAId = match?.teamAId ?? summary?.teamAId ?? '';
    const teamAName = match?.teamAName ?? summary?.teamAName ?? 'Team A';
    const teamAShort = match?.teamAShort ?? summary?.teamAShort ?? 'TMA';
    const teamBId = match?.teamBId ?? summary?.teamBId ?? '';
    const teamBName = match?.teamBName ?? summary?.teamBName ?? 'Team B';
    const teamBShort = match?.teamBShort ?? summary?.teamBShort ?? 'TMB';
    const matchNumber = match?.matchNumber ?? summary?.matchNumber ?? 1;
    const stage = match?.stage ?? summary?.stage ?? 'League';
    const group = match?.group ?? summary?.group;
    const venue =
      match?.venue ?? summary?.venue ?? 'DVPPL Ground, Vellampalli';
    const startTime = match?.startTime ?? summary?.startTime ?? '';
    const status = match?.status ?? summary?.status ?? 'upcoming';
    const tossWinner = match?.tossWinner ?? summary?.tossWinner;
    const tossDecision = match?.tossDecision ?? summary?.tossDecision;
    const result = match?.result ?? summary?.result;
    const maxOvers = match?.innings[0]?.maxOvers ?? 10;
    const seasonId = resolveMatchSeasonId(
      { seasonId: match?.seasonId ?? summary?.seasonId },
      seasons,
    );
    const season = seasons.find((s) => s.id === seasonId) ?? null;

    return {
      teamAId,
      teamAName,
      teamAShort,
      teamBId,
      teamBName,
      teamBShort,
      matchNumber,
      stage,
      group,
      venue,
      startTime,
      status,
      tossWinner,
      tossDecision,
      result,
      maxOvers,
      season,
    };
  }, [match, summary, seasons]);

  const teamAObj = useMemo(
    () => teams.find((t) => t.id === meta.teamAId),
    [teams, meta.teamAId],
  );
  const teamBObj = useMemo(
    () => teams.find((t) => t.id === meta.teamBId),
    [teams, meta.teamBId],
  );

  const squadA = useMemo(
    () => collectTeamSquad(meta.teamAId, teamAObj, match, summary),
    [meta.teamAId, teamAObj, match, summary],
  );
  const squadB = useMemo(
    () => collectTeamSquad(meta.teamBId, teamBObj, match, summary),
    [meta.teamBId, teamBObj, match, summary],
  );

  const historyByPlayerId = useMemo(
    () => new Map(histories.map((h) => [h.playerId, h])),
    [histories],
  );

  const teamCards = [
    {
      key: 'A' as const,
      id: meta.teamAId,
      name: meta.teamAName,
      shortName: meta.teamAShort,
      teamObj: teamAObj,
      players: squadA,
      tone: 'gold' as const,
    },
    {
      key: 'B' as const,
      id: meta.teamBId,
      name: meta.teamBName,
      shortName: meta.teamBShort,
      teamObj: teamBObj,
      players: squadB,
      tone: 'green' as const,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Overall Match Information Card */}
      <section
        id="match-info"
        aria-label="Overall Match Info"
        className="scroll-mt-20 overflow-hidden rounded-2xl border border-white/15 bg-[#132A55]/95 shadow-sm backdrop-blur-md"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3 sm:px-5">
          <div>
            <p className="font-display text-xs font-extrabold uppercase tracking-[0.2em] text-boundary-gold">
              Fixture Details
            </p>
            <h2 className="font-display text-xl font-extrabold uppercase tracking-wide text-flood-white sm:text-2xl">
              Overall Match Info
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {meta.group && (
              <span className="rounded-lg bg-boundary-gold px-2.5 py-1 font-display text-xs font-extrabold uppercase tracking-wider text-[#0B1B3A]">
                Group {meta.group}
              </span>
            )}
            <span className="rounded-lg border border-white/15 bg-[#0B1B3A] px-2.5 py-1 font-display text-xs font-extrabold uppercase tracking-wider text-boundary-gold">
              {meta.status === 'live'
                ? 'Live'
                : meta.status === 'completed'
                  ? 'Completed'
                  : 'Upcoming'}
            </span>
          </div>
        </div>

        <dl className="grid gap-3 p-4 text-sm sm:grid-cols-2 lg:grid-cols-3 sm:p-5">
          <div className="rounded-xl border border-white/10 bg-[#0B1B3A]/75 px-3.5 py-2.5">
            <dt className="text-[11px] font-bold uppercase tracking-wider text-boundary-gold/80">
              Match &amp; Stage
            </dt>
            <dd className="mt-0.5 font-display text-base font-extrabold uppercase tracking-wide text-flood-white">
              Match {meta.matchNumber} • {meta.stage}
              {meta.group ? ` (Group ${meta.group})` : ''}
            </dd>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0B1B3A]/75 px-3.5 py-2.5">
            <dt className="text-[11px] font-bold uppercase tracking-wider text-boundary-gold/80">
              Season &amp; Format
            </dt>
            <dd className="mt-0.5 font-display text-base font-extrabold uppercase tracking-wide text-flood-white">
              {meta.season
                ? `${meta.season.name} (${meta.season.year})`
                : 'DVPPL Cricket'}{' '}
              • T{meta.maxOvers}
            </dd>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0B1B3A]/75 px-3.5 py-2.5">
            <dt className="text-[11px] font-bold uppercase tracking-wider text-boundary-gold/80">
              Date &amp; Time
            </dt>
            <dd className="mt-0.5 font-semibold text-flood-white">
              {meta.startTime ? formatMatchDateTime(meta.startTime) : 'TBD'}
            </dd>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0B1B3A]/75 px-3.5 py-2.5">
            <dt className="text-[11px] font-bold uppercase tracking-wider text-boundary-gold/80">
              Venue
            </dt>
            <dd className="mt-0.5 font-semibold text-flood-white">
              {meta.venue}
            </dd>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0B1B3A]/75 px-3.5 py-2.5">
            <dt className="text-[11px] font-bold uppercase tracking-wider text-boundary-gold/80">
              Toss
            </dt>
            <dd className="mt-0.5 font-semibold text-flood-white">
              {meta.tossWinner
                ? `${meta.tossWinner} won & chose to ${
                    meta.tossDecision === 'bowl' ? 'bowl' : 'bat'
                  }`
                : 'Toss yet to take place'}
            </dd>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0B1B3A]/75 px-3.5 py-2.5">
            <dt className="text-[11px] font-bold uppercase tracking-wider text-boundary-gold/80">
              {meta.status === 'completed' ? 'Result' : 'Teams & Status'}
            </dt>
            <dd className="mt-0.5 font-semibold text-boundary-gold">
              {meta.result ??
                `${meta.teamAShort} vs ${meta.teamBShort} • ${
                  meta.status === 'live' ? 'Match in progress' : 'Scheduled'
                }`}
            </dd>
          </div>
        </dl>
      </section>

      {/* Both Teams' Squads & Members */}
      <section id="team-squads" aria-label="Team Squads" className="scroll-mt-20 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-[#132A55]/95 px-4 py-3 shadow-sm backdrop-blur-md sm:px-5">
          <div>
            <p className="font-display text-xs font-extrabold uppercase tracking-[0.2em] text-boundary-gold">
              Full Playing Squads
            </p>
            <h2 className="font-display text-xl font-extrabold uppercase tracking-wide text-flood-white sm:text-2xl">
              Team Members ({squadA.length + squadB.length})
            </h2>
          </div>

          {/* Quick mobile team filter so 360px users can jump directly between Team A & Team B */}
          <div
            className="flex w-full items-center gap-1 rounded-xl border border-white/15 bg-[#0B1B3A]/85 p-1 md:hidden"
            role="tablist"
            aria-label="Filter team squad"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mobileTeamFilter === 'all'}
              onClick={() => setMobileTeamFilter('all')}
              className={`min-h-[44px] flex-1 rounded-lg px-2.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                mobileTeamFilter === 'all'
                  ? 'bg-boundary-gold text-[#0B1B3A] shadow-sm'
                  : 'text-flood-white/75'
              }`}
            >
              Both
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileTeamFilter === 'A'}
              onClick={() => setMobileTeamFilter('A')}
              className={`min-h-[44px] flex-1 truncate rounded-lg px-2.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                mobileTeamFilter === 'A'
                  ? 'bg-boundary-gold text-[#0B1B3A] shadow-sm'
                  : 'text-flood-white/75'
              }`}
            >
              {meta.teamAShort} ({squadA.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileTeamFilter === 'B'}
              onClick={() => setMobileTeamFilter('B')}
              className={`min-h-[44px] flex-1 truncate rounded-lg px-2.5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition-colors ${
                mobileTeamFilter === 'B'
                  ? 'bg-boundary-gold text-[#0B1B3A] shadow-sm'
                  : 'text-flood-white/75'
              }`}
            >
              {meta.teamBShort} ({squadB.length})
            </button>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {teamCards.map((teamCard) => {
            const hideOnMobile =
              mobileTeamFilter !== 'all' && mobileTeamFilter !== teamCard.key;
            const captain = teamCard.players.find((p) => p.isCaptain);
            const viceCaptain = teamCard.players.find((p) => p.isViceCaptain);
            const keeper = teamCard.players.find(
              (p) => p.isWicketkeeper || p.role === 'WK',
            );

            return (
              <div
                key={teamCard.key}
                className={`${
                  hideOnMobile ? 'hidden md:block' : 'block'
                } overflow-hidden rounded-2xl border border-white/15 bg-[#132A55]/95 shadow-sm backdrop-blur-md`}
              >
                <div
                  className="h-1.5 w-full"
                  style={{
                    backgroundColor: teamCard.teamObj?.color || '#1FA66A',
                  }}
                />
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3.5">
                  <Link
                    to={`/teams/${teamCard.id}`}
                    className="group flex min-w-0 items-center gap-3"
                  >
                    <TeamBadge
                      shortName={teamCard.shortName}
                      name={teamCard.name}
                      size="sm"
                      tone={teamCard.tone}
                    />
                    <div className="min-w-0">
                      <h3 className="truncate font-display text-xl font-extrabold uppercase tracking-wide text-flood-white transition-colors group-hover:text-boundary-gold">
                        {teamCard.name}
                      </h3>
                      <p className="truncate text-xs font-semibold text-flood-white/70">
                        {teamCard.teamObj?.village ?? 'DVPPL Squad'} •{' '}
                        <span className="text-boundary-gold group-hover:underline">
                          View Team Profile →
                        </span>
                      </p>
                    </div>
                  </Link>
                  <span className="shrink-0 rounded-full border border-white/15 bg-[#0B1B3A] px-3 py-1 font-scoreboard text-xs font-extrabold text-boundary-gold">
                    {teamCard.players.length} players
                  </span>
                </div>

                {(captain || viceCaptain || keeper) && (
                  <div className="flex flex-wrap items-center gap-2 border-b border-white/10 bg-[#0B1B3A]/65 px-4 py-2 text-[11px] font-bold">
                    {captain && (
                      <span className="rounded-md bg-boundary-gold/20 px-2 py-0.5 text-boundary-gold">
                        C: {captain.name}
                      </span>
                    )}
                    {viceCaptain && (
                      <span className="rounded-md border border-white/15 bg-[#132A55] px-2 py-0.5 text-flood-white">
                        VC: {viceCaptain.name}
                      </span>
                    )}
                    {keeper && (
                      <span className="rounded-md border border-white/15 bg-[#132A55] px-2 py-0.5 text-flood-white">
                        WK: {keeper.name}
                      </span>
                    )}
                  </div>
                )}

                {teamCard.players.length === 0 ? (
                  <div className="p-6 text-center text-sm text-flood-white/65">
                    No players registered for {teamCard.name} yet.
                  </div>
                ) : (
                  <ul className="divide-y divide-white/10">
                    {teamCard.players.map((player, index) => (
                      <PlayerCard
                        key={player.id}
                        player={player}
                        index={index}
                        history={historyByPlayerId.get(player.id)}
                      />
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
