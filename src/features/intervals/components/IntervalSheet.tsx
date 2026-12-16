import { useId, useState } from 'react';
import { useI18n } from '../../../core/i18n';
import { intervalName, intervalShort } from '../../../core/i18n/labels';
import { CHOOSE_INTERVAL_IDS, SING_INTERVAL_IDS, type IntervalId } from '../../../core/intervals/logic/intervals';
import { MIN_CUSTOM_INTERVALS, toggleCustomInterval } from '../../../core/intervals/logic/levels';
import { CheckIcon } from '../../../core/ui/components/icons';
import Modal from '../../../core/ui/components/Modal';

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
  const titleId = useId();
  const [minimumReached, setMinimumReached] = useState(false);
  const intervalIds = singing ? SING_INTERVAL_IDS : CHOOSE_INTERVAL_IDS;

  return (
    <Modal
      open={open}
      variant="sheet"
      title={t('intervals.title', { n: selected.length })}
      closeLabel={t('common.close')}
      onClose={() => {
        setMinimumReached(false);
        onClose();
      }}
      titleId={titleId}
    >
      <p role="status" className="sr-only">{minimumReached ? t('intervals.min', { n: MIN_CUSTOM_INTERVALS }) : ''}</p>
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
              className={`relative flex min-h-12 items-center justify-center rounded-xl border-2 px-1 text-center text-sm font-semibold transition has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent-strong ${
                checked
                  ? 'border-accent-strong bg-accent-soft text-accent-text'
                  : 'border-line text-muted hover:border-accent/60 hover:text-ink'
              } ${locked ? 'cursor-not-allowed border-dashed' : 'cursor-pointer'}`}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={checked}
                aria-disabled={locked || undefined}
                aria-label={intervalName(t, id)}
                onChange={() => {
                  setMinimumReached(locked);
                  if (!locked) onChange(toggleCustomInterval(selected, id));
                }}
              />
              {checked && <CheckIcon aria-hidden="true" className="absolute top-1 right-1 text-xs" />}
              {intervalShort(t, id)}
            </label>
          );
        })}
      </fieldset>
    </Modal>
  );
}
