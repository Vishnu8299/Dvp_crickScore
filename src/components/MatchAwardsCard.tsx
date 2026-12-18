import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  formatOvers,
  type BatterAward,
  type BowlerAward,
  type MvpAward,
} from '../data/api';
import { TeamBadge } from './TeamBadge';

interface AwardsSpotlightProps {
  title: string;
  subtitle: string;
  mvpLabel: string;
  mvp: MvpAward | null;
  bestBatter: BatterAward | null;
  bestBowler: BowlerAward | null;
  variant?: 'hero' | 'surface';
}

function formatMvpLine(mvp: MvpAward): string {
  const parts: string[] = [];
  if (mvp.balls > 0 || mvp.runs > 0) {
    parts.push(`${mvp.runs} (${mvp.balls})`);
  }
  if (mvp.bowlingBalls > 0 || mvp.wickets > 0) {
    parts.push(`${mvp.wickets}/${mvp.runsConceded} (${formatOvers(mvp.bowlingBalls)})`);
  }
  return parts.join(' • ') || '—';
}

export function AwardsSpotlight({
  title,
  subtitle,
  mvpLabel,
  mvp,
  bestBatter,
  bestBowler,
  variant = 'surface',
}: AwardsSpotlightProps) {
  if (!mvp && !bestBatter && !bestBowler) return null;

  const isHero = variant === 'hero';
  const containerClass = isHero
    ? 'mt-5 space-y-3 border-t border-chalk/15 pt-4'
    : 'space-y-3 rounded-2xl border border-deep-green/15 bg-white p-4 shadow-sm dark:border-straw/20 dark:bg-[#0B2D22] sm:p-5';

  const cardBase = isHero
    ? 'rounded-2xl border border-chalk/15 bg-black/30 p-3.5 backdrop-blur-sm'
    : 'rounded-xl border border-deep-green/15 bg-chalk/80 p-3.5 dark:border-straw/20 dark:bg-[#071F17]';

  const mvpCardClass = isHero
    ? 'rounded-2xl border border-straw/55 bg-straw/15 p-3.5 shadow-sm backdrop-blur-sm'
    : 'rounded-xl border border-straw/60 bg-straw/15 p-3.5 shadow-sm dark:border-straw/45 dark:bg-straw/10';

  const nameText = isHero
    ? 'text-chalk'
    : 'text-deep-green dark:text-chalk';
  const mutedText = isHero
    ? 'text-chalk/70'
    : 'text-deep-green/65 dark:text-chalk/65';

  return (
    <section aria-label={title} className={containerClass}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p
            className={`font-display text-xs font-bold uppercase tracking-[0.2em] ${
              isHero ? 'text-straw' : 'text-ball-red dark:text-straw'
            }`}
          >
            {subtitle}
          </p>
          <h2
            className={`font-display text-xl font-extrabold uppercase tracking-wide sm:text-2xl ${nameText}`}
          >
            {title}
          </h2>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {/* Man of the Match / Man of the Tournament */}
        {mvp && (
          <motion.div
            whileHover={{ y: -2 }}
            transition={{ type: 'spring', stiffness: 380, damping: 26 }}
            className={mvpCardClass}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-straw px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-deep-green">
                ★ {mvpLabel}
              </span>
              <TeamBadge shortName={mvp.teamShort} size="xs" tone="gold" />
            </div>
            <Link
              to={`/players/${mvp.playerId}`}
              className={`mt-2 block truncate font-display text-xl font-extrabold uppercase tracking-wide hover:underline ${nameText}`}
            >
              {mvp.name}
            </Link>
            <p className={`mt-0.5 font-scoreboard text-sm font-bold ${isHero ? 'text-straw' : 'text-deep-green dark:text-straw'}`}>
              {formatMvpLine(mvp)}
            </p>
            <p className={`mt-1 text-[11px] font-semibold ${mutedText}`}>
              Impact: {mvp.impactPoints} pts
            </p>
          </motion.div>
        )}

        {/* Best Batter */}
        {bestBatter && (
          <motion.div
            whileHover={{ y: -2 }}
            transition={{ type: 'spring', stiffness: 380, damping: 26 }}
            className={cardBase}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-deep-green/15 px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-deep-green dark:bg-straw/15 dark:text-straw">
                {isHero ? (
                  <span className="text-straw">Best Batter</span>
                ) : (
                  'Best Batter'
                )}
              </span>
              <TeamBadge shortName={bestBatter.teamShort} size="xs" />
            </div>
            <Link
              to={`/players/${bestBatter.playerId}`}
              className={`mt-2 block truncate font-display text-xl font-extrabold uppercase tracking-wide hover:underline ${nameText}`}
            >
              {bestBatter.name}
            </Link>
            <p className={`mt-0.5 font-scoreboard text-lg font-extrabold leading-tight ${isHero ? 'text-straw' : 'text-deep-green dark:text-straw'}`}>
              {bestBatter.runs}
              {bestBatter.isOut === false ? '*' : ''}{' '}
              <span className={`text-xs font-semibold ${mutedText}`}>
                ({bestBatter.balls}b • SR {bestBatter.strikeRate.toFixed(1)})
              </span>
            </p>
            <p className={`mt-1 text-[11px] font-semibold ${mutedText}`}>
              {bestBatter.fours}×4 • {bestBatter.sixes}×6
            </p>
          </motion.div>
        )}

        {/* Best Bowler */}
        {bestBowler && (
          <motion.div
            whileHover={{ y: -2 }}
            transition={{ type: 'spring', stiffness: 380, damping: 26 }}
            className={cardBase}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center rounded-full bg-ball-red/15 px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-ball-red dark:bg-ball-red/25 dark:text-chalk">
                {isHero ? (
                  <span className="text-chalk">Best Bowler</span>
                ) : (
                  'Best Bowler'
                )}
              </span>
              <TeamBadge shortName={bestBowler.teamShort} size="xs" tone="red" />
            </div>
            <Link
              to={`/players/${bestBowler.playerId}`}
              className={`mt-2 block truncate font-display text-xl font-extrabold uppercase tracking-wide hover:underline ${nameText}`}
            >
              {bestBowler.name}
            </Link>
            <p className={`mt-0.5 font-scoreboard text-lg font-extrabold leading-tight ${isHero ? 'text-straw' : 'text-ball-red dark:text-straw'}`}>
              {bestBowler.wickets}-{bestBowler.runsConceded}{' '}
              <span className={`text-xs font-semibold ${mutedText}`}>
                ({formatOvers(bestBowler.balls)} ov)
              </span>
            </p>
            <p className={`mt-1 text-[11px] font-semibold ${mutedText}`}>
              Econ {bestBowler.economy < 900 ? bestBowler.economy.toFixed(2) : '0.00'}
              {bestBowler.maidens > 0 ? ` • ${bestBowler.maidens}M` : ''}
            </p>
          </motion.div>
        )}
      </div>
    </section>
  );
}
