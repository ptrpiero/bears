import { useEffect, useId, useRef } from 'react';
import { useI18n } from '../i18n';
import { intervalName, intervalShort } from '../i18n/labels';
import { CHOOSE_INTERVAL_IDS, INTERVAL_IDS, type IntervalId } from '../logic/intervals';
import { MIN_CUSTOM_INTERVALS, toggleCustomInterval } from '../logic/levels';
import { CheckIcon, CrossIcon } from './icons';

interface IntervalSheetProps {
  open: boolean;
  /** Singing also offers the unison, which listening excludes. */
  singing: boolean;
  selected: readonly IntervalId[];
  onChange: (intervals: IntervalId[]) => void;
  onClose: () => void;
}

/**
 * The intervals of the custom level, in a modal sheet like `OptionSheet`: it rises from the bottom
 * on phones and is centred on wider screens. Every toggle is applied at once.
 */
export default function IntervalSheet({ open, singing, selected, onChange, onClose }: IntervalSheetProps) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const intervalIds = singing ? INTERVAL_IDS : CHOOSE_INTERVAL_IDS;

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
          {t('intervals.title', { n: selected.length })}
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
      <fieldset
        aria-labelledby={titleId}
        className="grid min-w-0 grid-cols-3 gap-2 px-4 pt-2 pb-5 [&>*:last-child:nth-child(3n+1)]:col-span-3"
      >
        {intervalIds.map((id) => {
          const checked = selected.includes(id);
          const locked = checked && selected.length <= MIN_CUSTOM_INTERVALS;
          return (
            <label
              key={id}
              title={intervalName(t, id)}
              className={`relative flex min-h-12 cursor-pointer items-center justify-center rounded-xl border-2 px-1 text-center text-sm font-semibold transition has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent-strong ${
                checked
                  ? 'border-accent-strong bg-accent-soft text-accent-text'
                  : 'border-line text-muted hover:border-accent/60 hover:text-ink'
              } ${locked ? 'cursor-not-allowed' : ''}`}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={checked}
                disabled={locked}
                aria-label={intervalName(t, id)}
                onChange={() => onChange(toggleCustomInterval(selected, id))}
              />
              {checked && <CheckIcon aria-hidden="true" className="absolute top-1 right-1 text-xs" />}
              {intervalShort(t, id)}
            </label>
          );
        })}
      </fieldset>
    </dialog>
  );
}
