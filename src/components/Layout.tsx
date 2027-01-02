import type { ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useConnectionStatus } from '../data/api';
import { PartnerShowcase } from './PartnerShowcase';

interface NavItem {
  to: string;
  label: string;
  isActivePath: (pathname: string) => boolean;
  icon: ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/',
    label: 'Live',
    isActivePath: (p) => p === '/',
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="3" fill="currentColor" />
      </svg>
    ),
  },
  {
    to: '/schedule',
    label: 'Schedule',
    isActivePath: (p) => p.startsWith('/schedule') || p.startsWith('/matches'),
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="3" y="4" width="18" height="18" rx="3" />
        <path d="M16 2v4M8 2v4M3 10h18" />
      </svg>
    ),
  },
  {
    to: '/tournament',
    label: 'Points',
    isActivePath: (p) =>
      p.startsWith('/tournament') || p.startsWith('/points'),
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
        <path d="M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
        <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
      </svg>
    ),
  },
  {
    to: '/teams',
    label: 'Teams',
    isActivePath: (p) => p.startsWith('/teams') || p.startsWith('/players'),
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      </svg>
    ),
  },
];

export function Layout() {
  const location = useLocation();
  const { reconnecting } = useConnectionStatus();
  const prefersReducedMotion = useReducedMotion();
  const isScorerRoute = location.pathname.startsWith('/scorer');

  return (
    <div className="broadcast-ambient relative flex min-h-screen flex-col bg-transparent text-flood-white">
      <div
        className="home-stadium-backdrop pointer-events-none fixed inset-0 z-0"
        aria-hidden="true"
      />

      {/* Compact Floodlit Top Header (keeps mobile scoreboard immediately above the fold) */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0B1B3A]/95 pt-[env(safe-area-inset-top)] text-flood-white shadow-lg shadow-black/35 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-1.5 sm:px-6 md:py-2.5">
          <Link
            to="/"
            className="group flex min-h-[44px] shrink-0 items-center gap-2"
          >
            <img
              src="/logo.webp"
              alt="DVPPL Cricket Live Score"
              className="h-9 w-9 shrink-0 object-contain drop-shadow-[0_2px_10px_rgba(255,194,51,0.35)] sm:h-11 sm:w-11"
            />
            <div className="leading-none">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-xl font-extrabold uppercase tracking-wider text-flood-white transition-colors group-hover:text-boundary-gold sm:text-2xl">
                  DVPPL
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-ball-red px-2 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-widest text-flood-white shadow-sm">
                  <span className="h-1.5 w-1.5 rounded-full bg-flood-white animate-pulse" />
                  T10
                </span>
              </div>
              <span className="block font-display text-[10px] font-bold uppercase tracking-[0.2em] text-boundary-gold">
                Night Match Live
              </span>
            </div>
          </Link>

          {/* Desktop Top Navigation */}
          <nav
            aria-label="Desktop navigation"
            className="hidden items-center gap-1 rounded-xl border border-white/10 bg-[#132A55]/90 p-1 md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active = item.isActivePath(location.pathname);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={`relative flex min-h-[44px] items-center gap-1.5 rounded-lg px-3.5 font-display text-base font-extrabold uppercase tracking-wider transition-colors ${
                    active
                      ? 'text-[#0B1B3A]'
                      : 'text-flood-white/80 hover:text-flood-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      className="absolute inset-0 rounded-lg bg-boundary-gold shadow-sm"
                      transition={
                        prefersReducedMotion
                          ? { duration: 0.05 }
                          : { type: 'spring', stiffness: 420, damping: 32 }
                      }
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Quick Officials Access on Mobile & Desktop */}
          <Link
            to="/scorer"
            className="inline-flex min-h-[44px] shrink-0 items-center rounded-xl border border-white/15 bg-[#132A55]/85 px-3 font-display text-xs font-extrabold uppercase tracking-wider text-boundary-gold transition-colors hover:border-boundary-gold/60"
          >
            Scorer
          </Link>
        </div>
      </header>

      <main
        className={`relative z-10 mx-auto w-full max-w-6xl flex-1 px-3 sm:px-6 sm:pt-5 ${
          isScorerRoute ? 'pt-1.5 pb-6' : 'pt-2.5 pb-24 md:pb-10'
        }`}
      >
        <AnimatePresence>
          {reconnecting && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              role="status"
              className="mb-3 flex items-center gap-2 rounded-xl border border-boundary-gold/45 bg-[#132A55]/95 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-boundary-gold shadow-md"
            >
              <span className="h-2 w-2 rounded-full bg-ball-red animate-pulse" />
              Reconnecting to live stream...
            </motion.div>
          )}
        </AnimatePresence>
        <motion.div
          key={location.pathname}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
        >
          <Outlet />
        </motion.div>
      </main>

      <footer
        className={`relative z-10 border-t border-white/10 bg-[#081530]/95 pt-6 backdrop-blur-md ${
          isScorerRoute ? 'pb-6' : 'pb-24 md:pb-7'
        }`}
      >
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-5 px-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <div className="flex items-center gap-3">
              <img
                src="/logo.webp"
                alt="Devuni Vellam Palli Live Score"
                className="h-11 w-11 shrink-0 object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.35)]"
              />
              <div>
                <p className="font-display text-xl font-extrabold uppercase tracking-wider text-flood-white">
                  DVPPL Cricket
                </p>
                <p className="text-xs text-flood-white/65">
                  Official T10 Floodlit Cricket League Portal
                </p>
              </div>
            </div>
            <nav
              aria-label="Officials navigation"
              className="mt-3 flex items-center gap-2.5 text-xs font-bold uppercase tracking-wider"
            >
              <Link
                to="/scorer"
                className="inline-flex min-h-[44px] items-center rounded-xl border border-white/15 bg-[#132A55] px-4 text-boundary-gold transition-colors hover:border-boundary-gold"
              >
                Scorer
              </Link>
              <Link
                to="/admin"
                className="inline-flex min-h-[44px] items-center rounded-xl border border-white/15 bg-[#132A55] px-4 text-boundary-gold transition-colors hover:border-boundary-gold"
              >
                Admin
              </Link>
            </nav>
          </div>

          <PartnerShowcase
            variant="compact"
            title="Official Tournament Partners"
          />
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar (hidden on /scorer so scoring controls never get covered) */}
      {!isScorerRoute && (
        <nav
          aria-label="Main navigation"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-white/15 bg-[#081530]/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_rgba(0,0,0,0.45)] backdrop-blur-lg md:hidden"
        >
          <div className="mx-auto grid max-w-md grid-cols-4 gap-1 px-2 py-1.5">
            {NAV_ITEMS.map((item) => {
              const active = item.isActivePath(location.pathname);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 transition-colors ${
                    active
                      ? 'text-[#0B1B3A]'
                      : 'text-flood-white/75 active:text-flood-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="mobile-bottom-tab-pill"
                      className="absolute inset-0 rounded-xl bg-boundary-gold shadow-md shadow-[#FFC233]/20"
                      transition={
                        prefersReducedMotion
                          ? { duration: 0.05 }
                          : { type: 'spring', stiffness: 450, damping: 34 }
                      }
                    />
                  )}
                  <span className="relative z-10">{item.icon}</span>
                  <span className="relative z-10 font-display text-xs font-extrabold uppercase leading-none tracking-wider">
                    {item.label}
                  </span>
                </NavLink>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
