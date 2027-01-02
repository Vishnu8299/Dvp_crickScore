import { useEffect, useState } from 'react';
import { retryFailedInitialLoads } from '../data/api';

export function LoadingSkeleton({ lines = 4 }: { lines?: number }) {
  const [wakingUp, setWakingUp] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setWakingUp(true), 2200);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div
      className="space-y-3"
      role="status"
      aria-live="polite"
      aria-label={
        wakingUp ? 'Server is waking up, retrying' : 'Loading content'
      }
    >
      {wakingUp && (
        <div className="flex items-center gap-3 rounded-2xl border border-[#FFC233]/35 bg-[#132A55]/95 px-4 py-3 text-sm text-[#F7F9FF] shadow-lg">
          <span
            className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-[#FFC233]"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="font-display text-sm font-extrabold uppercase tracking-wider text-[#FFC233]">
              Server is waking up, retrying…
            </p>
            <p className="text-xs text-[#F7F9FF]/75">
              Cold start takes a few seconds. Data will load automatically.
            </p>
          </div>
        </div>
      )}

      {Array.from({ length: lines }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-2xl border border-white/10 bg-[#132A55]/85 p-4 shadow-md"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="h-3.5 w-28 rounded bg-white/15" />
            <div className="h-3.5 w-16 rounded bg-[#FFC233]/25" />
          </div>
          <div className="mt-3 h-5 w-3/4 rounded bg-white/12" />
          <div className="mt-2 h-3.5 w-1/2 rounded bg-white/10" />
        </div>
      ))}
      <span className="sr-only">Loading...</span>
    </div>
  );
}

export function DataErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  const handleRetry = () => {
    if (onRetry) {
      onRetry();
    } else {
      retryFailedInitialLoads();
    }
  };

  return (
    <div
      role="alert"
      className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E5332A]/45 bg-[#132A55]/95 p-4 text-sm text-[#F7F9FF] shadow-lg sm:flex-row sm:items-center"
    >
      <div className="min-w-0 space-y-1">
        <div className="flex items-center gap-2">
          <span
            className="inline-flex h-2.5 w-2.5 shrink-0 rounded-full bg-[#E5332A]"
            aria-hidden="true"
          />
          <p className="font-display text-base font-extrabold uppercase tracking-wider text-[#FFC233]">
            Unable to load data
          </p>
        </div>
        <p className="break-words text-xs font-medium text-[#F7F9FF]/85">
          {message}
        </p>
        <p className="text-xs text-[#F7F9FF]/65">
          If the server was asleep or offline, tap Retry to check again.
        </p>
      </div>

      <button
        type="button"
        onClick={handleRetry}
        className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-[#FFC233] px-4 py-2 font-display text-sm font-extrabold uppercase tracking-wider text-[#0B1B3A] shadow transition-transform active:scale-95 hover:bg-[#FFD166]"
      >
        Retry
      </button>
    </div>
  );
}
