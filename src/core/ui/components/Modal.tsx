import { useId, useRef, type ReactNode } from 'react';
import { CrossIcon } from './icons';
import { useModalDialog } from './useModalDialog';

/**
 * - `sheet`: rises from the bottom on phones (with a drag handle), centred from `sm` (OptionSheet,
 *   IntervalSheet), with a sticky header;
 * - `panel`: bottom sheet on phones, centred from `sm`, a right-hand panel from `lg`, with a sticky
 *   blurred header (Settings, Themes, Stats);
 * - `dialog`: a small centred box (ConfirmDialog, Privacy).
 */
export type ModalVariant = 'sheet' | 'panel' | 'dialog';

interface ModalProps {
  open: boolean;
  variant: ModalVariant;
  /** The visible `<h2>`, which also names the dialog (`aria-labelledby`). */
  title: ReactNode;
  /** Accessible name of the header's close button; without it the header has no close button. */
  closeLabel?: string;
  /** Close button, Escape, a tap on the backdrop, or `close()` from outside. */
  onClose: () => void;
  /** Called each time the dialog opens (e.g. to reset the scroll). */
  onOpen?: (dialog: HTMLDialogElement) => void;
  /** Id for the title, when the content refers to it too (e.g. a radiogroup labelled by it). */
  titleId?: string;
  /** Classes added to the variant's (size, height, padding). */
  className?: string;
  children: ReactNode;
}

const DIALOG_CLASS: Record<ModalVariant, string> = {
  sheet:
    'm-0 mt-auto max-h-[85dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-3xl bg-bg p-0 text-left pb-[env(safe-area-inset-bottom)] text-ink open:motion-safe:animate-sheet sm:m-auto sm:max-w-sm sm:rounded-3xl sm:pb-0',
  panel:
    'm-0 mt-auto w-full max-w-none overflow-y-auto overscroll-contain rounded-t-3xl bg-bg p-0 text-ink sm:m-auto sm:max-w-lg sm:rounded-3xl lg:my-0 lg:mr-0 lg:ml-auto lg:h-dvh lg:max-h-dvh lg:max-w-md lg:rounded-none lg:rounded-l-3xl',
  dialog: 'm-auto w-[calc(100%-2rem)] rounded-3xl bg-bg text-ink open:motion-safe:animate-sheet',
};

const HEADER_CLASS: Record<ModalVariant, string> = {
  // Sticky, so a long list scrolls under it and the close button stays reachable (short landscape).
  sheet: 'sticky top-0 z-10 flex items-center justify-between bg-bg px-5 pt-2 pb-1',
  panel: 'sticky top-0 z-10 flex items-center justify-between border-b border-line bg-bg/90 px-5 py-3 backdrop-blur',
  dialog: 'flex items-center justify-between gap-2 py-2 pr-2 pl-5',
};

const CLOSE_CLASS = 'grid shrink-0 place-items-center rounded-full text-xl text-muted hover:bg-surface-2 hover:text-ink';

function isOutside(dialog: HTMLDialogElement, x: number, y: number): boolean {
  const { left, right, top, bottom } = dialog.getBoundingClientRect();
  return x < left || x >= right || y < top || y >= bottom;
}

/**
 * A modal `<dialog>` with its header: the title and, with `closeLabel`, a close button. A tap on the
 * backdrop closes it; `close` events of a dialog nested inside it (e.g. Privacy inside Settings)
 * bubble up to it and are ignored.
 */
export default function Modal({ open, variant, title, closeLabel, onClose, onOpen, titleId, className = '', children }: ModalProps) {
  const ref = useModalDialog(open, { onOpen });
  const backdropPressed = useRef(false);
  const ownId = useId();
  const id = titleId ?? ownId;
  const heading =
    variant === 'sheet' ? 'font-display text-lg font-bold' : 'font-display text-xl font-bold';

  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onClose={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onPointerDown={event => {
        backdropPressed.current = event.target === event.currentTarget &&
          isOutside(event.currentTarget, event.clientX, event.clientY);
      }}
      onPointerCancel={() => { backdropPressed.current = false; }}
      onClick={event => {
        const pressedOutside = backdropPressed.current;
        backdropPressed.current = false;
        const synthesized = event.detail === 0 && event.clientX === 0 && event.clientY === 0;
        if (pressedOutside && !synthesized && event.target === event.currentTarget &&
          isOutside(event.currentTarget, event.clientX, event.clientY)) onClose();
      }}
      className={`${DIALOG_CLASS[variant]} ${className}`}
    >
      {variant === 'sheet' && <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line sm:hidden" aria-hidden="true" />}
      {closeLabel === undefined ? (
        <h2 id={id} className="font-display text-lg font-bold text-balance">
          {title}
        </h2>
      ) : (
        <div className={HEADER_CLASS[variant]}>
          <h2 id={id} className={heading}>
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className={`${CLOSE_CLASS} ${variant === 'sheet' ? 'size-11' : 'size-12'}`}
          >
            <CrossIcon />
          </button>
        </div>
      )}
      {children}
    </dialog>
  );
}
