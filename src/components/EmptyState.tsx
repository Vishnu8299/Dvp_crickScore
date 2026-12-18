import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-deep-green/20 bg-white/80 px-6 py-10 text-center shadow-sm dark:border-straw/25 dark:bg-[#0B2D22]/80">
      <div
        className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-deep-green/10 text-deep-green dark:bg-straw/15 dark:text-straw"
        aria-hidden="true"
      >
        <svg
          className="h-6 w-6"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M8.5 8.5c2 2 5 5 7 7" strokeDasharray="2 2" />
        </svg>
      </div>
      <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-deep-green dark:text-chalk">
        {title}
      </h2>
      {description && (
        <p className="mt-1 max-w-md text-sm text-deep-green/70 dark:text-chalk/70">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
