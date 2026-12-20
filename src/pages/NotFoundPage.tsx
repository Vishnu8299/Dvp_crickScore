import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <section className="mx-auto flex max-w-xl flex-col items-center justify-center rounded-2xl border border-deep-green/15 bg-white/90 px-6 py-14 text-center shadow-lg dark:border-straw/25 dark:bg-[#0B2D22]/90">
      <span className="inline-flex items-center rounded-full border border-ball-red/30 bg-ball-red/10 px-3 py-1 font-display text-xs font-extrabold uppercase tracking-[0.2em] text-ball-red">
        404 • Out Of Bounds
      </span>

      <h1 className="mt-4 font-display text-5xl font-extrabold uppercase tracking-tight text-deep-green dark:text-chalk sm:text-6xl">
        Page Not Found
      </h1>

      <p className="mt-2 max-w-md text-sm text-deep-green/75 dark:text-chalk/75">
        This pitch doesn&apos;t exist or the match link may have moved. Head back
        to the live scoreboard or check the tournament schedule.
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/"
          className="rounded-xl bg-straw px-5 py-2.5 font-display text-base font-extrabold uppercase tracking-wider text-deep-green shadow-sm transition-transform hover:scale-[1.02] active:scale-[0.98]"
        >
          Live Scoreboard
        </Link>
        <Link
          to="/schedule"
          className="rounded-xl border border-deep-green/25 bg-white px-5 py-2.5 font-display text-base font-bold uppercase tracking-wider text-deep-green transition-colors hover:border-straw dark:border-straw/30 dark:bg-[#051812]/80 dark:text-chalk dark:hover:border-straw"
        >
          View Schedule
        </Link>
      </div>
    </section>
  );
}
