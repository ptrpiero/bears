import { useEffect, useRef } from 'react';

/**
 * Keeps a `<dialog>` in step with `open`: `showModal()` when it becomes true (then `onOpen`, e.g. to
 * reset the scroll), `close()` when it becomes false. Returns the ref to put on the dialog.
 */
export function useModalDialog(open: boolean, { onOpen }: { onOpen?: (dialog: HTMLDialogElement) => void } = {}) {
  const ref = useRef<HTMLDialogElement>(null);
  const opened = useRef(onOpen);
  useEffect(() => {
    opened.current = onOpen;
  });
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      opened.current?.(dialog);
    } else if (!open && dialog.open) dialog.close();
  }, [open]);
  return ref;
}
