import { useEffect, useId, useRef } from 'react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Piccola modale di conferma per azioni non reversibili; il focus parte da "Annulla". */
export default function ConfirmDialog({ open, title, confirmLabel, cancelLabel, onConfirm, onCancel }: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onCancel}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-xs rounded-3xl bg-bg p-5 text-center text-ink open:motion-safe:animate-sheet"
    >
      <h2 id={titleId} className="font-display text-lg font-bold text-balance">
        {title}
      </h2>
      <div className="mt-5 grid grid-cols-2 gap-2">
        <button
          type="button"
          autoFocus
          onClick={onCancel}
          className="min-h-12 rounded-xl bg-surface-2 px-3 font-semibold hover:bg-line"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="min-h-12 rounded-xl bg-danger-soft px-3 font-semibold text-danger-text hover:brightness-95"
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
