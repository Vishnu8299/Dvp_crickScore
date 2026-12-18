import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTheme } from '../context/ThemeContext';
import { useConnectionStatus } from '../data/api';
import { SponsorSlot } from './SponsorSlot';

const NAV_ITEMS = [
  { to: '/', label: 'Live', end: true },
  { to: '/schedule', label: 'Schedule' },
  { to: '/points', label: 'Points' },
  { to: '/teams', label: 'Teams' },
];

function SunIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  );
}

export function Layout() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const location = useLocation();
  const { reconnecting } = useConnectionStatus();

  return (
    <div className="broadcast-ambient relative flex min-h-screen flex-col bg-transparent text-deep-green transition-colors duration-200 dark:text-chalk">
      <div
        className="home-stadium-backdrop pointer-events-none fixed inset-0 z-0"
        aria-hidden="true"
      />
      <header className="sticky top-0 z-30 border-b border-straw/25 bg-deep-green/95 text-chalk shadow-lg shadow-black/15 backdrop-blur-md dark:bg-[#051812]/95">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5 px-3 py-2 sm:px-6 md:flex-nowrap md:py-2.5">
          {/* Brand Crest */}
          <Link
            to="/"
            className="group order-1 flex shrink-0 items-center gap-2.5"
          >
            <motion.img
              whileHover={{ scale: 1.07, rotate: -2 }}
              whileTap={{ scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 420, damping: 24 }}
              src="/logo.webp"
              alt="Devuni Vellam Palli Live Score"
              className="h-12 w-12 shrink-0 object-contain drop-shadow-[0_2px_10px_rgba(233,196,106,0.35)] sm:h-14 sm:w-14"
            />
            <div className="leading-none">
              <div className="flex items-center gap-2">
                <span className="block font-display text-2xl font-extrabold uppercase tracking-wider text-chalk transition-colors group-hover:text-straw sm:text-[26px]">
                  DVPPL
                </span>
                <span className="hidden items-center gap-1 rounded-full bg-ball-red/90 px-2 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-widest text-chalk shadow-sm sm:inline-flex">
                  <span className="h-1.5 w-1.5 rounded-full bg-chalk animate-ping" />
                  T10
                </span>
              </div>
              <span className="block font-display text-[11px] font-bold uppercase tracking-[0.2em] text-straw">
                Season 5 • Live Desk
              </span>
            </div>
          </Link>

          {/* Navigation */}
          <nav
            aria-label="Main navigation"
            className="order-3 grid w-full grid-cols-4 rounded-xl bg-black/20 p-1 text-center ring-1 ring-chalk/10 md:order-2 md:flex md:w-auto md:items-center"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative rounded-lg px-2 py-1.5 font-display text-sm font-bold uppercase tracking-wider transition-colors sm:px-3.5 sm:text-base ${isActive
                    ? 'text-deep-green'
                    : 'text-chalk/85 hover:text-chalk'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="nav-active-pill"
                        className="absolute inset-0 rounded-lg bg-straw shadow-sm"
                        transition={{
                          type: 'spring',
                          stiffness: 420,
                          damping: 32,
                        }}
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Theme Toggle */}
          <motion.button
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.92 }}
            type="button"
            onClick={toggleTheme}
            aria-label={
              resolvedTheme === 'dark'
                ? 'Switch to light theme'
                : 'Switch to dark theme'
            }
            title={
              resolvedTheme === 'dark'
                ? 'Switch to light theme'
                : 'Switch to dark theme'
            }
            className="order-2 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-chalk/20 bg-white/10 text-straw transition-colors hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-straw md:order-3"
          >
            {resolvedTheme === 'dark' ? <SunIcon /> : <MoonIcon />}
          </motion.button>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-3.5 py-6 sm:px-6 sm:py-8">
        <AnimatePresence>
          {reconnecting && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              role="status"
              className="mb-4 flex items-center gap-2 rounded-xl border border-straw/50 bg-straw/20 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-deep-green dark:border-straw/30 dark:bg-straw/10 dark:text-straw"
            >
              <span className="h-2 w-2 rounded-full bg-ball-red animate-pulse" />
              Reconnecting to live stream...
            </motion.div>
          )}
        </AnimatePresence>
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
        >
          <Outlet />
        </motion.div>
      </main>

      <footer className="relative z-10 border-t border-deep-green/15 bg-chalk/85 py-7 backdrop-blur-md dark:border-straw/15 dark:bg-[#051812]/85">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-5 px-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <div className="flex items-center gap-3">
              <img
                src="/logo.webp"
                alt="Devuni Vellam Palli Live Score"
                className="h-12 w-12 shrink-0 object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.28)]"
              />
              <div>
                <p className="font-display text-xl font-extrabold uppercase tracking-wider text-deep-green dark:text-chalk">
                  DVPPL Season 5
                </p>
                <p className="text-xs text-deep-green/70 dark:text-chalk/65">
                  Official T10 Village Cricket League Portal
                </p>
              </div>
            </div>
            <nav
              aria-label="Officials navigation"
              className="mt-3 flex items-center gap-2.5 text-xs font-bold uppercase tracking-wider"
            >
              <Link
                to="/scorer"
                className="rounded-lg border border-deep-green/20 bg-white px-3 py-1 text-deep-green transition-colors hover:border-ball-red hover:text-ball-red dark:border-straw/25 dark:bg-[#0B2D22] dark:text-straw dark:hover:border-straw"
              >
                Scorer
              </Link>
              <Link
                to="/admin"
                className="rounded-lg border border-deep-green/20 bg-white px-3 py-1 text-deep-green transition-colors hover:border-ball-red hover:text-ball-red dark:border-straw/25 dark:bg-[#0B2D22] dark:text-straw dark:hover:border-straw"
              >
                Admin
              </Link>
            </nav>
          </div>

          <div className="space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-widest text-deep-green/60 dark:text-straw/75">
              Official Tournament Partners
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <SponsorSlot name="Vidya Sagar" label="Tournament Sponsor" />
              <SponsorSlot name="Satish" label="Tournament Sponsor" />
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
