export function LoadingSkeleton({ lines = 4 }: { lines?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading tournament data"
      className="space-y-5 animate-pulse"
    >
      <div className="h-44 rounded-2xl bg-deep-green/15 dark:bg-straw/10" />
      <div className="grid gap-3.5 sm:grid-cols-2">
        {Array.from({ length: lines }).map((_, idx) => (
          <div
            key={idx}
            className="h-24 rounded-2xl bg-deep-green/10 dark:bg-white/10"
          />
        ))}
      </div>
    </div>
  );
}

export function DataErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-ball-red/40 bg-ball-red/10 p-5 text-deep-green shadow-sm dark:bg-ball-red/15 dark:text-chalk"
    >
      <div className="flex items-start gap-3">
        <span
          className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-ball-red text-sm font-extrabold text-chalk"
          aria-hidden="true"
        >
          !
        </span>
        <div>
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-ball-red dark:text-straw">
            Unable to Load Data
          </h2>
          <p className="mt-1 text-sm text-deep-green/85 dark:text-chalk/85">
            {message}
          </p>
        </div>
      </div>
    </div>
  );
}
