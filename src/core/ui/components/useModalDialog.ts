import { useEffect, useLayoutEffect, useRef } from 'react';

/**
 * Keeps a `<dialog>` in step with `open`: `showModal()` when it becomes true (then `onOpen`, e.g. to
 * reset the scroll), `close()` when it becomes false. Returns the ref to put on the dialog. It closes in a layout effect: while
 * a modal is open nothing behind it takes the focus, so a screen that opens in the same update could not focus its title.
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
    }
  }, [open]);
  useLayoutEffect(() => {
    if (!open && ref.current?.open) ref.current.close();
  }, [open]);
  return ref;
}
