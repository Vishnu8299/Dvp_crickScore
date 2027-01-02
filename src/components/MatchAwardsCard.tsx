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
    ? 'mt-5 space-y-3 border-t border-white/15 pt-4'
    : 'space-y-3 rounded-2xl border border-white/15 bg-[#132A55]/95 p-4 shadow-lg sm:p-5';

  const cardBase = isHero
    ? 'rounded-2xl border border-white/15 bg-[#0B1B3A]/75 p-3.5 backdrop-blur-sm'
    : 'rounded-xl border border-white/12 bg-[#0B1B3A]/85 p-3.5';

  const mvpCardClass = isHero
    ? 'rounded-2xl border border-[#FFC233]/55 bg-[#FFC233]/15 p-3.5 shadow-sm backdrop-blur-sm'
    : 'rounded-xl border border-[#FFC233]/55 bg-[#FFC233]/12 p-3.5 shadow-sm';

  const nameText = 'text-[#F7F9FF]';
  const mutedText = 'text-[#F7F9FF]/70';

  return (
    <section aria-label={title} className={containerClass}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-[#FFC233]">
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
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFC233] px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-[#0B1B3A]">
                ★ {mvpLabel}
              </span>
              <TeamBadge shortName={mvp.teamShort} size="xs" tone="gold" />
            </div>
            <Link
              to={`/players/${mvp.playerId}`}
              className={`mt-2 block truncate font-display text-xl font-extrabold uppercase tracking-wide hover:text-[#FFC233] ${nameText}`}
            >
              {mvp.name}
            </Link>
            <p className="mt-0.5 font-scoreboard text-sm font-bold tabular-nums text-[#FFC233]">
              {formatMvpLine(mvp)}
            </p>
            <p className={`mt-1 text-[11px] font-semibold tabular-nums ${mutedText}`}>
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
              <span className="inline-flex items-center rounded-full border border-[#FFC233]/35 bg-[#FFC233]/15 px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-[#FFC233]">
                Best Batter
              </span>
              <TeamBadge shortName={bestBatter.teamShort} size="xs" />
            </div>
            <Link
              to={`/players/${bestBatter.playerId}`}
              className={`mt-2 block truncate font-display text-xl font-extrabold uppercase tracking-wide hover:text-[#FFC233] ${nameText}`}
            >
              {bestBatter.name}
            </Link>
            <p className="mt-0.5 font-scoreboard text-lg font-extrabold leading-tight tabular-nums text-[#FFC233]">
              {bestBatter.runs}
              {bestBatter.isOut === false ? '*' : ''}{' '}
              <span className={`text-xs font-semibold ${mutedText}`}>
                ({bestBatter.balls}b • SR {bestBatter.strikeRate.toFixed(1)})
              </span>
            </p>
            <p className={`mt-1 text-[11px] font-semibold tabular-nums ${mutedText}`}>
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
              <span className="inline-flex items-center rounded-full border border-[#E5332A]/45 bg-[#E5332A]/20 px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-[#FCA5A5]">
                Best Bowler
              </span>
              <TeamBadge shortName={bestBowler.teamShort} size="xs" tone="red" />
            </div>
            <Link
              to={`/players/${bestBowler.playerId}`}
              className={`mt-2 block truncate font-display text-xl font-extrabold uppercase tracking-wide hover:text-[#FFC233] ${nameText}`}
            >
              {bestBowler.name}
            </Link>
            <p className="mt-0.5 font-scoreboard text-lg font-extrabold leading-tight tabular-nums text-[#FFC233]">
              {bestBowler.wickets}-{bestBowler.runsConceded}{' '}
              <span className={`text-xs font-semibold ${mutedText}`}>
                ({formatOvers(bestBowler.balls)} ov)
              </span>
            </p>
            <p className={`mt-1 text-[11px] font-semibold tabular-nums ${mutedText}`}>
              Econ {bestBowler.economy < 900 ? bestBowler.economy.toFixed(2) : '0.00'}
              {bestBowler.maidens > 0 ? ` • ${bestBowler.maidens}M` : ''}
            </p>
          </motion.div>
        )}
      </div>
    </section>
  );
}
