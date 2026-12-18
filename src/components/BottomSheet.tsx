import { useEffect, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

interface BottomSheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  dismissible?: boolean;
}

export function BottomSheet({
  open,
  title,
  onClose,
  children,
  dismissible = true,
}: BottomSheetProps) {
  useEffect(() => {
    if (!open || !dismissible) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, dismissible, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={dismissible ? onClose : undefined}
            className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
            aria-hidden="true"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="relative z-10 max-h-[88vh] w-full overflow-y-auto rounded-t-2xl border border-deep-green/15 bg-chalk p-5 text-deep-green shadow-2xl dark:border-straw/25 dark:bg-[#0B2D22] dark:text-chalk sm:max-w-md sm:rounded-2xl"
          >
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-deep-green/15 pb-3 dark:border-straw/20">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide">
                {title}
              </h2>
              {dismissible && (
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-deep-green/70 hover:bg-deep-green/10 dark:text-chalk/70 dark:hover:bg-white/10"
                >
                  Close
                </button>
              )}
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
