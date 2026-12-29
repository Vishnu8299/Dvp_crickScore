import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import type { Team, TeamStanding } from '../data/api';
import { TeamBadge } from './TeamBadge';

interface TeamCardProps {
  team: Team;
  standing?: TeamStanding;
}

export function TeamCard({ team, standing }: TeamCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const played = standing?.played ?? 0;
  const won = standing?.won ?? 0;
  const lost = standing?.lost ?? 0;
  const points = standing?.points ?? 0;
  const rank = standing?.rank;
  const winPct = played > 0 ? Math.round((won / played) * 100) : 0;

  const clubColor = team.color || '#0B3D2E';
  const captain = team.players.find((p) => p.isCaptain);
  const viceCaptain = team.players.find((p) => p.isViceCaptain);
  const wicketkeeper = team.players.find(
    (p) => p.isWicketkeeper || p.role === 'WK',
  );

  const batCount = team.players.filter((p) => p.role === 'BAT').length;
  const bowlCount = team.players.filter((p) => p.role === 'BOWL').length;
  const arCount = team.players.filter((p) => p.role === 'AR').length;
  const wkCount = team.players.filter(
    (p) => p.isWicketkeeper || p.role === 'WK',
  ).length;

  return (
    <motion.div
      whileHover={prefersReducedMotion ? undefined : { y: -4 }}
      whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
      transition={{ type: 'spring', stiffness: 380, damping: 26 }}
      className="h-full"
    >
      <Link
        to={`/teams/${team.id}`}
        className="group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-deep-green/15 bg-white/95 shadow-sm backdrop-blur-md transition-all duration-200 hover:border-deep-green/35 hover:shadow-xl hover:shadow-deep-green/15 dark:border-straw/25 dark:bg-[#072017]/95 dark:hover:border-straw/55 dark:hover:shadow-black/50"
      >
        {/* Top Franchise Jersey Color Accent Bar */}
        <div
          aria-hidden="true"
          className="h-2 w-full"
          style={{ backgroundColor: clubColor }}
        />

        {/* Subtle Watermark + Radial Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-8 h-36 w-36 rounded-full opacity-20 blur-2xl"
          style={{ backgroundColor: clubColor }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-5 select-none font-display text-6xl font-extrabold uppercase tracking-tight text-deep-green/[0.05] dark:text-chalk/[0.05]"
        >
          {(team.shortName || 'TM').slice(0, 3).toUpperCase()}
        </span>

        <div className="relative z-10 flex flex-1 flex-col justify-between p-4 sm:p-5">
          <div>
            {/* Crest + Rank / Roster Pills */}
            <div className="flex items-start justify-between gap-2.5">
              <div
                className="rounded-2xl p-0.5 shadow-sm ring-1 ring-black/10 dark:ring-white/10"
                style={{ backgroundColor: `${clubColor}33` }}
              >
                <TeamBadge
                  shortName={team.shortName}
                  name={team.name}
                  size="lg"
                  tone={rank && rank <= 2 ? 'gold' : 'green'}
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-1.5">
                {rank !== undefined && played > 0 && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-scoreboard text-xs font-extrabold uppercase tracking-wider shadow-sm ${
                      rank <= 2
                        ? 'bg-straw text-deep-green'
                        : 'bg-deep-green/10 text-deep-green dark:bg-black/35 dark:text-straw'
                    }`}
                  >
                    Rank #{rank}
                  </span>
                )}
                <span className="rounded-full border border-deep-green/15 bg-deep-green/5 px-2.5 py-0.5 font-scoreboard text-xs font-bold text-deep-green dark:border-straw/25 dark:bg-black/35 dark:text-straw">
                  {team.players.length} Players
                </span>
              </div>
            </div>

            {/* Club Title + Village */}
            <div className="mt-3.5">
              <h2 className="font-display text-2xl font-extrabold uppercase leading-tight tracking-wide text-deep-green break-words transition-colors group-hover:text-ball-red dark:text-chalk dark:group-hover:text-straw">
                {team.name}
              </h2>
              <div className="mt-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-deep-green/70 dark:text-chalk/70">
                <span
                  aria-hidden="true"
                  className="inline-block h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: clubColor }}
                />
                <span className="truncate">{team.village}</span>
              </div>
            </div>

            {/* Leadership Chips (Captain / VC / WK) */}
            {(captain || viceCaptain || wicketkeeper) && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {captain && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-straw/45 bg-straw/20 px-2 py-0.5 text-[11px] font-bold text-deep-green dark:border-straw/30 dark:bg-straw/15 dark:text-straw">
                    <span className="font-display text-[10px] font-extrabold uppercase">
                      {wicketkeeper?.id === captain.id ? 'C • WK' : 'C'}
                    </span>
                    <span className="truncate max-w-[130px]">
                      {captain.name}
                    </span>
                  </span>
                )}
                {viceCaptain && viceCaptain.id !== captain?.id && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-deep-green/15 bg-deep-green/5 px-2 py-0.5 text-[11px] font-semibold text-deep-green dark:border-white/15 dark:bg-white/10 dark:text-chalk">
                    <span className="font-display text-[10px] font-extrabold uppercase text-deep-green/70 dark:text-straw">
                      VC
                    </span>
                    <span className="truncate max-w-[120px]">
                      {viceCaptain.name}
                    </span>
                  </span>
                )}
                {wicketkeeper && wicketkeeper.id !== captain?.id && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-deep-green/15 bg-deep-green/5 px-2 py-0.5 text-[11px] font-semibold text-deep-green dark:border-white/15 dark:bg-white/10 dark:text-chalk">
                    <span className="font-display text-[10px] font-extrabold uppercase text-ball-red dark:text-straw">
                      WK
                    </span>
                    <span className="truncate max-w-[120px]">
                      {wicketkeeper.name}
                    </span>
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Bottom Metrics: Tournament Record OR Pre-Match Squad Breakdown */}
          <div className="mt-4 space-y-2.5">
            {played > 0 ? (
              <>
                <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-deep-green/10 bg-chalk/90 px-2.5 py-2.5 text-center dark:border-straw/20 dark:bg-black/30">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-deep-green/60 dark:text-chalk/60">
                      P
                    </p>
                    <p className="font-scoreboard text-xl font-extrabold text-deep-green dark:text-chalk">
                      {played}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-deep-green/60 dark:text-chalk/60">
                      W
                    </p>
                    <p className="font-scoreboard text-xl font-extrabold text-deep-green dark:text-straw">
                      {won}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-deep-green/60 dark:text-chalk/60">
                      L
                    </p>
                    <p className="font-scoreboard text-xl font-extrabold text-ball-red">
                      {lost}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-deep-green/60 dark:text-chalk/60">
                      Pts
                    </p>
                    <p className="font-scoreboard text-xl font-extrabold text-straw">
                      {points}
                    </p>
                  </div>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-deep-green/10 dark:bg-black/35">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-deep-green to-straw dark:from-straw dark:to-ball-red"
                    initial={prefersReducedMotion ? false : { width: 0 }}
                    animate={{ width: `${winPct}%` }}
                    transition={{ duration: 0.55, ease: 'easeOut' }}
                    aria-hidden="true"
                  />
                </div>
              </>
            ) : (
              <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-deep-green/10 bg-deep-green/[0.03] px-2.5 py-2 text-center dark:border-straw/15 dark:bg-black/30">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-deep-green/60 dark:text-chalk/60">
                    BAT
                  </p>
                  <p className="font-scoreboard text-lg font-extrabold text-deep-green dark:text-chalk">
                    {batCount}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-deep-green/60 dark:text-chalk/60">
                    BOWL
                  </p>
                  <p className="font-scoreboard text-lg font-extrabold text-ball-red dark:text-straw">
                    {bowlCount}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-deep-green/60 dark:text-chalk/60">
                    AR
                  </p>
                  <p className="font-scoreboard text-lg font-extrabold text-deep-green dark:text-chalk">
                    {arCount}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-deep-green/60 dark:text-chalk/60">
                    WK
                  </p>
                  <p className="font-scoreboard text-lg font-extrabold text-deep-green dark:text-straw">
                    {wkCount}
                  </p>
                </div>
              </div>
            )}

            <div className="flex min-h-[38px] items-center justify-between rounded-xl border border-deep-green/10 bg-deep-green/[0.04] px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider text-deep-green transition-colors group-hover:border-straw/40 group-hover:bg-straw/15 dark:border-straw/15 dark:bg-black/25 dark:text-straw">
              <span>View Squad &amp; Profile</span>
              <span className="transition-transform group-hover:translate-x-0.5">
                →
              </span>
            </div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
