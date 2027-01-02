import { Link } from 'react-router-dom';
import type { Player, PlayerHistory, PlayerRole } from '../data/api';

const ROLE_LABELS: Record<PlayerRole, string> = {
  BAT: 'Batter',
  BOWL: 'Bowler',
  AR: 'All-Rounder',
  WK: 'Wicketkeeper',
};

const ROLE_COLORS: Record<PlayerRole, string> = {
  BAT: 'border-white/20 bg-[#0B1B3A] text-[#F7F9FF]',
  WK: 'border-[#FFC233]/40 bg-[#FFC233]/15 text-[#FFC233]',
  AR: 'border-[#1FA66A]/45 bg-[#1FA66A]/20 text-[#6EE7B7]',
  BOWL: 'border-[#E5332A]/45 bg-[#E5332A]/20 text-[#FCA5A5]',
};

interface PlayerCardProps {
  player: Player;
  index: number;
  history?: PlayerHistory;
}

export function PlayerCard({ player, index, history }: PlayerCardProps) {
  return (
    <li>
      <Link
        to={`/players/${player.id}`}
        className="group flex min-h-[56px] items-center justify-between gap-2.5 px-3.5 py-3 transition-colors hover:bg-white/[0.05] active:bg-white/[0.08]"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0B1B3A] font-scoreboard text-xs font-bold tabular-nums text-[#FFC233]/85 ring-1 ring-white/10">
            {index + 1}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="truncate text-sm font-bold text-[#F7F9FF] transition-colors group-hover:text-[#FFC233]">
                {player.name}
              </span>
              {player.isCaptain && (
                <span className="shrink-0 rounded bg-[#FFC233] px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase leading-none tracking-wider text-[#0B1B3A]">
                  C
                </span>
              )}
              {player.isViceCaptain && (
                <span className="shrink-0 rounded border border-[#FFC233]/50 bg-[#FFC233]/15 px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase leading-none tracking-wider text-[#FFC233]">
                  VC
                </span>
              )}
              {(player.isWicketkeeper || player.role === 'WK') && (
                <span className="shrink-0 rounded bg-white/15 px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase leading-none tracking-wider text-[#F7F9FF]">
                  WK
                </span>
              )}
            </div>
            {history && history.matchesPlayed > 0 && (
              <p className="truncate font-scoreboard text-xs font-semibold tabular-nums text-[#F7F9FF]/70">
                {history.matchesPlayed}M • {history.runs}R
                {history.wickets > 0 ? ` • ${history.wickets}W` : ''}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${ROLE_COLORS[player.role]}`}
          >
            {ROLE_LABELS[player.role]}
          </span>
          <span
            className="text-xs font-bold text-[#F7F9FF]/45 transition-transform group-hover:translate-x-0.5 group-hover:text-[#FFC233]"
            aria-hidden="true"
          >
            →
          </span>
        </div>
      </Link>
    </li>
  );
}
