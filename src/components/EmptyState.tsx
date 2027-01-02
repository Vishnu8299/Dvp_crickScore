import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="rounded-2xl border border-white/15 bg-[#132A55]/85 p-7 text-center shadow-lg backdrop-blur-md">
      <div
        className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-[#FFC233]/35 bg-[#0B1B3A] text-lg text-[#FFC233]"
        aria-hidden="true"
      >
        🏏
      </div>
      <p className="font-display text-2xl font-extrabold uppercase tracking-wide text-[#F7F9FF]">
        {title}
      </p>
      {description && (
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[#F7F9FF]/75">
          {description}
        </p>
      )}
      {action && (
        <div className="mt-4 flex justify-center">{action}</div>
      )}
    </div>
  );
}
