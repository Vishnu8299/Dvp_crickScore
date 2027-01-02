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
      <p className="text-sm leading-relaxed text-flood-white/85">
        {description}
      </p>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[48px] rounded-xl border border-white/20 bg-[#0B1B3A] font-display text-base font-bold uppercase tracking-wider text-flood-white transition-colors hover:border-boundary-gold/50"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={`min-h-[48px] rounded-xl font-display text-base font-extrabold uppercase tracking-wider transition-opacity hover:opacity-95 ${
            tone === 'danger'
              ? 'bg-ball-red text-flood-white'
              : 'bg-boundary-gold text-[#0B1B3A]'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </BottomSheet>
  );
}
