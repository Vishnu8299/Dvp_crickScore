import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import type { Team, TeamStanding } from '../data/api';
import { TeamBadge } from './TeamBadge';

interface TeamCardProps {
  team: Team;
  standing?: TeamStanding;
}

export function TeamCard({ team, standing }: TeamCardProps) {
  const played = standing?.played ?? 0;
  const won = standing?.won ?? 0;
  const lost = standing?.lost ?? 0;
  const rank = standing?.rank;
  const winPct = played > 0 ? Math.round((won / played) * 100) : 0;

  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ type: 'spring', stiffness: 380, damping: 25 }}
      className="h-full"
    >
      <Link
        to={`/teams/${team.id}`}
        className="group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-deep-green/15 bg-white p-5 shadow-sm transition-all duration-200 hover:border-deep-green/35 hover:shadow-lg hover:shadow-deep-green/10 dark:border-straw/20 dark:bg-[#0B2D22] dark:hover:border-straw/50 dark:hover:shadow-black/40"
      >
      <div>
        <div className="flex items-start justify-between gap-3">
          <TeamBadge
            shortName={team.shortName}
            name={team.name}
            size="md"
            tone={rank && rank <= 2 ? 'gold' : 'green'}
          />
          <div className="flex items-center gap-2">
            {rank !== undefined && played > 0 && (
              <span className="rounded-full bg-deep-green/10 px-2.5 py-0.5 font-scoreboard text-xs font-bold uppercase tracking-wider text-deep-green dark:bg-black/25 dark:text-straw">
                Rank #{rank}
              </span>
            )}
            <span className="text-xs font-bold uppercase tracking-wider text-deep-green/55 transition-colors group-hover:text-ball-red dark:text-chalk/55 dark:group-hover:text-straw">
              Squad →
            </span>
          </div>
        </div>

        <h2 className="mt-3.5 font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
          {team.name}
        </h2>
        <p className="text-xs font-medium uppercase tracking-wider text-deep-green/65 dark:text-chalk/65">
          {team.village} • {team.players.length} Players
        </p>
      </div>

      <div className="mt-5 space-y-2.5">
        <div className="grid grid-cols-3 gap-2 rounded-xl border border-deep-green/10 bg-chalk px-3 py-2.5 text-center dark:border-straw/15 dark:bg-[#071F17]">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-deep-green/60 dark:text-chalk/60">
              Played
            </p>
            <p className="font-scoreboard text-xl font-extrabold text-deep-green dark:text-chalk">
              {played}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-deep-green/60 dark:text-chalk/60">
              Won
            </p>
            <p className="font-scoreboard text-xl font-extrabold text-deep-green dark:text-straw">
              {won}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-deep-green/60 dark:text-chalk/60">
              Lost
            </p>
            <p className="font-scoreboard text-xl font-extrabold text-ball-red">
              {lost}
            </p>
          </div>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-deep-green/10 dark:bg-black/30">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-deep-green to-straw dark:from-straw dark:to-ball-red"
            initial={{ width: 0 }}
            animate={{ width: `${winPct}%` }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
            aria-hidden="true"
          />
        </div>
      </div>
      </Link>
    </motion.div>
  );
}
