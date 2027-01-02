import { Link } from 'react-router-dom';
import type { Team, TeamStanding } from '../data/api';
import { TeamBadge } from './TeamBadge';

interface TeamCardProps {
  team: Team;
  standing?: TeamStanding;
}

export function TeamCard({ team, standing }: TeamCardProps) {
  const captain = team.players.find((p) => p.isCaptain);
  const viceCaptain = team.players.find((p) => p.isViceCaptain);
  const keeper = team.players.find(
    (p) => p.isWicketkeeper || p.role === 'WK',
  );

  const batCount = team.players.filter((p) => p.role === 'BAT').length;
  const bowlCount = team.players.filter((p) => p.role === 'BOWL').length;
  const arCount = team.players.filter((p) => p.role === 'AR').length;
  const wkCount = team.players.filter(
    (p) => p.isWicketkeeper || p.role === 'WK',
  ).length;

  const winRate =
    standing && standing.played > 0
      ? Math.round((standing.won / standing.played) * 100)
      : null;

  const clubColor = team.color || '#1FA66A';

  return (
    <Link
      to={`/teams/${team.id}`}
      className="group relative flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-white/12 bg-[#132A55]/90 p-4 shadow-md transition-all hover:border-[#FFC233]/55 hover:bg-[#132A55] active:scale-[0.99]"
    >
      {/* Top Club Accent Strip */}
      <div
        className="absolute inset-x-0 top-0 h-1 opacity-90"
        style={{ backgroundColor: clubColor }}
        aria-hidden="true"
      />

      <div>
        {/* Header: Badge + Rank + Player Count */}
        <div className="flex items-start justify-between gap-2.5 pt-1">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <TeamBadge
              shortName={team.shortName}
              name={team.name}
              size="md"
              tone="gold"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: clubColor }}
                  aria-hidden="true"
                />
                <span className="truncate font-scoreboard text-[11px] font-bold uppercase tracking-wider text-[#F7F9FF]/65">
                  {team.shortName}
                </span>
              </div>
              <h3
                className="truncate font-display text-xl font-extrabold uppercase tracking-wide text-[#F7F9FF] transition-colors group-hover:text-[#FFC233]"
                title={team.name}
              >
                {team.name}
              </h3>
              <p className="truncate text-xs font-medium text-[#F7F9FF]/70">
                {team.village}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1">
            {standing && standing.rank > 0 && (
              <span
                className={`rounded-full px-2 py-0.5 font-scoreboard text-[11px] font-extrabold uppercase tracking-wider tabular-nums ${
                  standing.rank <= 2 && standing.played > 0
                    ? 'bg-[#FFC233] text-[#0B1B3A]'
                    : 'bg-[#0B1B3A] text-[#F7F9FF]/80 ring-1 ring-white/15'
                }`}
              >
                #{standing.rank}
              </span>
            )}
            <span className="rounded-lg bg-[#0B1B3A] px-2 py-0.5 font-scoreboard text-[11px] font-bold tabular-nums text-[#FFC233] ring-1 ring-white/10">
              {team.players.length} Players
            </span>
          </div>
        </div>

        {/* Leadership Badges */}
        {(captain || viceCaptain || keeper) && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {captain && (
              <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-[#FFC233]/40 bg-[#FFC233]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#FFC233]">
                <span className="shrink-0 font-display uppercase">C</span>
                <span className="truncate font-semibold text-[#F7F9FF]">
                  {captain.name}
                </span>
              </span>
            )}
            {viceCaptain && (
              <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-white/15 bg-[#0B1B3A] px-2.5 py-0.5 text-[11px] font-semibold text-[#F7F9FF]/90">
                <span className="shrink-0 font-display font-bold uppercase text-[#FFC233]">
                  VC
                </span>
                <span className="truncate">{viceCaptain.name}</span>
              </span>
            )}
            {keeper && (
              <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-white/15 bg-[#0B1B3A] px-2.5 py-0.5 text-[11px] font-semibold text-[#F7F9FF]/90">
                <span className="shrink-0 font-display font-bold uppercase text-[#6EE7B7]">
                  WK
                </span>
                <span className="truncate">{keeper.name}</span>
              </span>
            )}
          </div>
        )}

        {/* Stats Strip or Squad Composition */}
        {standing && standing.played > 0 ? (
          <div className="mt-3 rounded-xl border border-white/10 bg-[#0B1B3A]/75 p-2.5">
            <div className="grid grid-cols-4 gap-2 text-center">
              <div>
                <p className="font-display text-[10px] font-bold uppercase tracking-wider text-[#F7F9FF]/60">
                  P
                </p>
                <p className="font-scoreboard text-sm font-extrabold tabular-nums text-[#F7F9FF]">
                  {standing.played}
                </p>
              </div>
              <div>
                <p className="font-display text-[10px] font-bold uppercase tracking-wider text-[#F7F9FF]/60">
                  W
                </p>
                <p className="font-scoreboard text-sm font-extrabold tabular-nums text-[#6EE7B7]">
                  {standing.won}
                </p>
              </div>
              <div>
                <p className="font-display text-[10px] font-bold uppercase tracking-wider text-[#F7F9FF]/60">
                  L
                </p>
                <p className="font-scoreboard text-sm font-extrabold tabular-nums text-[#FCA5A5]">
                  {standing.lost}
                </p>
              </div>
              <div>
                <p className="font-display text-[10px] font-bold uppercase tracking-wider text-[#FFC233]">
                  Pts
                </p>
                <p className="font-scoreboard text-sm font-extrabold tabular-nums text-[#FFC233]">
                  {standing.points}
                </p>
              </div>
            </div>
            {winRate !== null && (
              <div className="mt-2 space-y-1">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#F7F9FF]/65">
                  <span>Win Rate</span>
                  <span className="font-scoreboard tabular-nums text-[#FFC233]">
                    {winRate}%
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-[#1FA66A] transition-all"
                    style={{ width: `${Math.max(4, winRate)}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-4 gap-1.5 rounded-xl border border-white/10 bg-[#0B1B3A]/75 px-2.5 py-2 text-center text-[11px]">
            <div>
              <span className="block font-display text-[9px] font-bold uppercase tracking-wider text-[#F7F9FF]/60">
                BAT
              </span>
              <span className="font-scoreboard text-sm font-extrabold tabular-nums text-[#F7F9FF]">
                {batCount}
              </span>
            </div>
            <div>
              <span className="block font-display text-[9px] font-bold uppercase tracking-wider text-[#F7F9FF]/60">
                BOWL
              </span>
              <span className="font-scoreboard text-sm font-extrabold tabular-nums text-[#FFC233]">
                {bowlCount}
              </span>
            </div>
            <div>
              <span className="block font-display text-[9px] font-bold uppercase tracking-wider text-[#F7F9FF]/60">
                AR
              </span>
              <span className="font-scoreboard text-sm font-extrabold tabular-nums text-[#F7F9FF]">
                {arCount}
              </span>
            </div>
            <div>
              <span className="block font-display text-[9px] font-bold uppercase tracking-wider text-[#F7F9FF]/60">
                WK
              </span>
              <span className="font-scoreboard text-sm font-extrabold tabular-nums text-[#FFC233]">
                {wkCount}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Footer CTA */}
      <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-xs">
        <span className="font-semibold text-[#F7F9FF]/65">Squad Roster</span>
        <span className="font-display font-extrabold uppercase tracking-wider text-[#FFC233] transition-transform group-hover:translate-x-0.5">
          View Squad &amp; Profile →
        </span>
      </div>
    </Link>
  );
}
