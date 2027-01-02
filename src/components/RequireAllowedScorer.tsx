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
      <section className="mx-auto max-w-md rounded-2xl border border-white/15 bg-[#132A55]/95 p-6 text-center shadow-xl">
        <h1 className="font-display text-3xl font-extrabold uppercase tracking-wide text-flood-white">
          {title} Access
        </h1>
        <p className="mt-2 text-sm text-flood-white/75">
          Sign in with an authorized Google account to manage DVPPL Cricket.
          Fans do not need to log in.
        </p>

        {authError && (
          <p className="mt-3 rounded-lg bg-ball-red/15 px-3 py-2 text-xs font-semibold text-ball-red">
            {authError}
          </p>
        )}

        <button
          type="button"
          onClick={() => void signIn()}
          className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl bg-boundary-gold px-5 font-display text-lg font-extrabold uppercase tracking-wider text-[#0B1B3A] shadow-sm transition-opacity hover:opacity-95"
        >
          Sign in with Google
        </button>
      </section>
    );
  }

  if (!isAllowed) {
    return (
      <section className="mx-auto max-w-md rounded-2xl border border-ball-red/45 bg-[#132A55]/95 p-6 text-center shadow-xl">
        <h1 className="font-display text-3xl font-extrabold uppercase tracking-wide text-ball-red">
          Access Denied
        </h1>
        <p className="mt-2 text-sm font-semibold text-flood-white">
          This account is not allowed to score matches
        </p>
        <p className="mt-1 text-xs text-flood-white/70">
          Signed in as {user.email}
        </p>

        <button
          type="button"
          onClick={() => void signOut()}
          className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center rounded-xl border border-white/20 bg-[#0B1B3A] px-5 font-display text-base font-bold uppercase tracking-wider text-flood-white hover:border-boundary-gold"
        >
          Sign out
        </button>
      </section>
    );
  }

  return (
    <div className={title === 'Scorer' ? 'space-y-2' : 'space-y-4'}>
      <div className="flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-[#132A55]/90 px-3 py-1 text-xs">
        <span className="min-w-0 truncate font-medium text-flood-white/80">
          Signed in:{' '}
          <strong className="text-boundary-gold">{user.email}</strong>
        </span>
        <button
          type="button"
          onClick={() => void signOut()}
          className={`shrink-0 rounded-lg border border-white/20 bg-[#0B1B3A] px-3 font-display text-xs font-bold uppercase tracking-wider text-flood-white transition-colors hover:border-boundary-gold hover:text-boundary-gold ${
            title === 'Scorer' ? 'min-h-[38px]' : 'min-h-[44px]'
          }`}
        >
          Sign out
        </button>
      </div>

      {title !== 'Scorer' && pendingBallsCount > 0 && (
        <div
          role="status"
          className="rounded-xl border border-boundary-gold/45 bg-boundary-gold/15 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-boundary-gold"
        >
          {pendingBallsCount} ball{pendingBallsCount === 1 ? '' : 's'} waiting to
          sync
        </div>
      )}

      {children}
    </div>
  );
}
