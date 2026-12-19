import Modal from '../../../core/ui/components/Modal';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Small confirmation modal for irreversible actions; the focus starts on "Cancel". */
export default function ConfirmDialog({ open, title, confirmLabel, cancelLabel, onConfirm, onCancel }: ConfirmDialogProps) {
  return (
    <Modal open={open} variant="dialog" title={title} onClose={onCancel} className="max-w-xs p-5 text-center">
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
    </Modal>
  );
}
