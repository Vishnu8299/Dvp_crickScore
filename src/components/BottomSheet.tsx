import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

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
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!open || !dismissible) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, dismissible, onClose]);

  const sheet = (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={dismissible ? onClose : undefined}
            className="fixed inset-0 bg-[#050D1E]/75 backdrop-blur-[2px]"
            aria-hidden="true"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={prefersReducedMotion ? { opacity: 0 } : { y: 28, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { y: 28, opacity: 0 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className="relative z-10 max-h-[88vh] w-full overflow-y-auto rounded-t-2xl border border-white/15 bg-[#132A55] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-flood-white shadow-2xl sm:max-w-md sm:rounded-2xl sm:p-5"
          >
            <div className="mb-3.5 flex items-center justify-between gap-3 border-b border-white/15 pb-2.5">
              <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-boundary-gold">
                {title}
              </h2>
              {dismissible && (
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-[44px] items-center rounded-xl border border-white/15 bg-[#0B1B3A] px-3 font-display text-xs font-extrabold uppercase tracking-wider text-flood-white/85 transition-colors hover:border-boundary-gold hover:text-boundary-gold"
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

  if (typeof document === 'undefined') {
    return sheet;
  }
  return createPortal(sheet, document.body);
}
