import { useId, type ReactNode } from 'react';
import { useI18n } from '../../i18n';
import { CheckIcon } from './icons';
import Modal from './Modal';
import { selectedClass } from './styles';

export interface SheetOption {
  value: string;
  label: string;
  hint?: string;
  /** What a screen reader says instead of `hint` (e.g. "flat 3" for "♭3"); the visible hint is then hidden from it. */
  hintSpoken?: string;
  /** A second line under the hint (what the next level needs). */
  note?: string;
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
 * screens. Picking an option applies it and closes the sheet. On opening, the checked option is scrolled into view
 * (a long list in short landscape, the Degrees "Questions" sheet: nine options); rows are 44 px tall there, and the
 * header with the close button stays on top (`Modal`'s sticky sheet header).
 */
export default function OptionSheet({ open, title, value, options, onSelect, onClose }: OptionSheetProps) {
  const { t } = useI18n();
  const titleId = useId();
  const name = useId();

  return (
    <Modal
      open={open}
      variant="sheet"
      title={title}
      closeLabel={t('common.close')}
      onClose={onClose}
      onOpen={(dialog) => dialog.querySelector('input:checked')?.closest('label')?.scrollIntoView({ block: 'nearest' })}
      titleId={titleId}
    >
      <div role="radiogroup" aria-labelledby={titleId} className="flex flex-col gap-1 px-3 pb-4">
        {options.map((o) => {
          const checked = o.value === value;
          return (
            <label
              key={o.value}
              className={`flex min-h-14 cursor-pointer short-landscape:min-h-11 items-center gap-3 rounded-button px-3 transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent-text ${o.note ? 'py-2' : ''} ${
                checked ? selectedClass : 'hover:bg-surface-2'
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
                <span className="text-base font-bold">{o.label}</span>
                {o.hint && <span className="sr-only">, </span>}
                {o.hint && (
                  <span
                    aria-hidden={o.hintSpoken ? 'true' : undefined}
                    className={`text-sm ${checked ? 'text-accent-text/80' : 'text-muted'}`}
                  >
                    {o.hint}
                  </span>
                )}
                {o.hintSpoken && <span className="sr-only">{o.hintSpoken}</span>}
                {o.note && <><span className="sr-only">. </span><span className="text-sm font-bold">{o.note}</span></>}
              </span>
              {checked && <CheckIcon className="shrink-0 text-xl" />}
            </label>
          );
        })}
      </div>
    </Modal>
  );
}
