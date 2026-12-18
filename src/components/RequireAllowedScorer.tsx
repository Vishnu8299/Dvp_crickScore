import type { ReactNode } from 'react';
import { useAuth } from '../context/AuthContext';
import { useConnectionStatus } from '../data/api';
import { LoadingSkeleton } from './LoadingSkeleton';

export function RequireAllowedScorer({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const { user, loading, isAllowed, authError, signIn, signOut } = useAuth();
  const { pendingBallsCount } = useConnectionStatus();

  if (loading) {
    return <LoadingSkeleton lines={3} />;
  }

  if (!user) {
    return (
      <section className="mx-auto max-w-md rounded-2xl border border-deep-green/15 bg-white p-6 text-center shadow-sm dark:border-straw/20 dark:bg-[#0B2D22]">
        <h1 className="font-display text-3xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
          {title} Access
        </h1>
        <p className="mt-2 text-sm text-deep-green/75 dark:text-chalk/75">
          Sign in with an authorized Google account to manage DVPPL Season 5.
          Fans do not need to log in.
        </p>

        {authError && (
          <p className="mt-3 rounded-lg bg-ball-red/10 px-3 py-2 text-xs font-semibold text-ball-red">
            {authError}
          </p>
        )}

        <button
          type="button"
          onClick={() => void signIn()}
          className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl bg-deep-green px-5 font-display text-lg font-extrabold uppercase tracking-wider text-straw shadow-sm transition-opacity hover:opacity-95 dark:bg-straw dark:text-deep-green"
        >
          Sign in with Google
        </button>
      </section>
    );
  }

  if (!isAllowed) {
    return (
      <section className="mx-auto max-w-md rounded-2xl border border-ball-red/35 bg-white p-6 text-center shadow-sm dark:border-ball-red/40 dark:bg-[#0B2D22]">
        <h1 className="font-display text-3xl font-extrabold uppercase tracking-wide text-ball-red">
          Access Denied
        </h1>
        <p className="mt-2 text-sm font-semibold text-deep-green dark:text-chalk">
          This account is not allowed to score matches
        </p>
        <p className="mt-1 text-xs text-deep-green/70 dark:text-chalk/70">
          Signed in as {user.email}
        </p>

        <button
          type="button"
          onClick={() => void signOut()}
          className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center rounded-xl border border-deep-green/20 bg-chalk px-5 font-display text-base font-bold uppercase tracking-wider text-deep-green hover:bg-deep-green/5 dark:border-straw/25 dark:bg-[#071F17] dark:text-chalk"
        >
          Sign out
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-deep-green/10 bg-deep-green/5 px-3.5 py-2 text-xs dark:border-straw/15 dark:bg-[#051812]/80">
        <span className="font-medium text-deep-green/80 dark:text-chalk/80">
          Signed in as{' '}
          <strong className="text-deep-green dark:text-straw">
            {user.email}
          </strong>
        </span>
        <button
          type="button"
          onClick={() => void signOut()}
          className="rounded-lg border border-deep-green/20 px-2.5 py-1 font-display text-xs font-bold uppercase tracking-wider text-deep-green hover:bg-deep-green/10 dark:border-straw/25 dark:text-straw dark:hover:bg-white/10"
        >
          Sign out
        </button>
      </div>

      {title === 'Scorer' && pendingBallsCount > 0 && (
        <div
          role="status"
          className="rounded-xl border border-ball-red/40 bg-ball-red/10 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-ball-red dark:text-straw"
        >
          {pendingBallsCount} ball{pendingBallsCount === 1 ? '' : 's'} waiting to
          sync
        </div>
      )}

      {children}
    </div>
  );
}
