import { Link } from 'react-router-dom';
import type { Player, PlayerHistory, PlayerRole } from '../data/api';

const ROLE_LABELS: Record<PlayerRole, string> = {
  BAT: 'Batter',
  BOWL: 'Bowler',
  AR: 'All-Rounder',
  WK: 'Wicketkeeper',
};

const ROLE_COLORS: Record<PlayerRole, string> = {
  BAT: 'border-deep-green/20 bg-deep-green/10 text-deep-green dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk',
  WK: 'border-straw/50 bg-straw/25 text-deep-green dark:border-straw/35 dark:bg-straw/15 dark:text-straw',
  AR: 'border-deep-green/25 bg-deep-green text-straw dark:border-straw/30 dark:bg-straw dark:text-deep-green',
  BOWL: 'border-ball-red/30 bg-ball-red/10 text-ball-red dark:border-ball-red/40 dark:bg-ball-red/20 dark:text-chalk',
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
        className="group flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-deep-green/[0.04] dark:hover:bg-white/[0.04]"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-deep-green/10 font-scoreboard text-sm font-bold text-deep-green/70 dark:bg-black/25 dark:text-straw/80">
            {index + 1}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate font-semibold text-deep-green transition-colors group-hover:text-ball-red dark:text-chalk dark:group-hover:text-straw">
                {player.name}
              </span>
              {player.isCaptain && (
                <span className="shrink-0 rounded-md bg-straw px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-deep-green">
                  C
                </span>
              )}
              {player.isViceCaptain && (
                <span className="shrink-0 rounded-md border border-straw/60 bg-straw/20 px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-deep-green dark:text-straw">
                  VC
                </span>
              )}
              {(player.isWicketkeeper || player.role === 'WK') && (
                <span className="shrink-0 rounded-md bg-deep-green/10 px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-deep-green dark:bg-white/15 dark:text-chalk">
                  WK
                </span>
              )}
            </div>
            {history && history.matchesPlayed > 0 && (
              <p className="font-scoreboard text-xs font-semibold text-deep-green/65 dark:text-straw/80">
                {history.matchesPlayed}M • {history.runs}R
                {history.wickets > 0 ? ` • ${history.wickets}W` : ''}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${ROLE_COLORS[player.role]}`}
          >
            {ROLE_LABELS[player.role]}
          </span>
          <span
            className="text-xs font-bold text-deep-green/45 transition-transform group-hover:translate-x-0.5 group-hover:text-ball-red dark:text-chalk/45 dark:group-hover:text-straw"
            aria-hidden="true"
          >
            →
          </span>
        </div>
      </Link>
    </li>
  );
}
