import { BottomSheet } from './BottomSheet';

interface ConfirmationDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmationDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  return (
    <BottomSheet open={open} title={title} onClose={onCancel}>
      <p className="text-sm leading-relaxed text-deep-green/80 dark:text-chalk/80">
        {description}
      </p>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[48px] rounded-xl border border-deep-green/20 font-display text-base font-bold uppercase tracking-wider text-deep-green transition-colors hover:bg-deep-green/5 dark:border-straw/25 dark:text-chalk dark:hover:bg-white/10"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={`min-h-[48px] rounded-xl font-display text-base font-extrabold uppercase tracking-wider transition-opacity hover:opacity-95 ${
            tone === 'danger'
              ? 'bg-ball-red text-chalk'
              : 'bg-deep-green text-straw dark:bg-straw dark:text-deep-green'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </BottomSheet>
  );
}
