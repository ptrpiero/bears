import { useEffect, useId, useRef, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import { CheckIcon, CrossIcon } from './icons';

export interface SheetOption {
  value: string;
  label: string;
  hint?: string;
  icon?: ReactNode;
}

interface OptionSheetProps {
  open: boolean;
  title: string;
  value: string;
  options: readonly SheetOption[];
  onSelect: (value: string) => void;
  onClose: () => void;
}

/**
 * A single-choice list in a modal sheet: it rises from the bottom on phones and is centred on wider
 * screens. Picking an option applies it and closes the sheet.
 */
export default function OptionSheet({ open, title, value, options, onSelect, onClose }: OptionSheetProps) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const name = useId();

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
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-0 mt-auto max-h-[85dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-3xl bg-bg p-0 text-left pb-[env(safe-area-inset-bottom)] text-ink open:motion-safe:animate-sheet sm:m-auto sm:max-w-sm sm:rounded-3xl sm:pb-0"
    >
      <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line sm:hidden" aria-hidden="true" />
      <div className="flex items-center justify-between px-5 pt-2 pb-1">
        <h2 id={titleId} className="font-display text-lg font-bold">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.close')}
          className="grid size-11 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
        >
          <CrossIcon className="text-xl" />
        </button>
      </div>
      <div role="radiogroup" aria-labelledby={titleId} className="flex flex-col gap-1 px-3 pb-4">
        {options.map((o) => {
          const checked = o.value === value;
          return (
            <label
              key={o.value}
              className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl px-3 transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent-strong ${
                checked ? 'bg-accent-soft text-accent-text' : 'hover:bg-surface-2'
              }`}
            >
              <input
                type="radio"
                name={name}
                className="sr-only"
                checked={checked}
                onChange={() => {
                  onSelect(o.value);
                  onClose();
                }}
                onClick={() => {
                  // Re-tapping the current option selects it again (e.g. to reopen what it leads to) and closes the sheet.
                  if (checked) {
                    onSelect(o.value);
                    onClose();
                  }
                }}
              />
              {o.icon && <span className="shrink-0 text-lg">{o.icon}</span>}
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-base font-semibold">{o.label}</span>
                {o.hint && <span className={`text-sm ${checked ? 'text-accent-text/80' : 'text-muted'}`}>{o.hint}</span>}
              </span>
              {checked && <CheckIcon className="shrink-0 text-xl" />}
            </label>
          );
        })}
      </div>
    </dialog>
  );
}
