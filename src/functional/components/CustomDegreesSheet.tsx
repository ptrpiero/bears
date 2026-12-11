import { useId } from 'react';
import { useI18n } from '../../i18n';
import { CheckIcon } from '../../components/icons';
import Modal from '../../components/Modal';
import { CHROMATIC_DEGREES, degreeSymbol, MIN_CUSTOM_DEGREES, type DegreeId } from '../logic/degrees';
import { toggleCustomDegree } from '../logic/levels';
import { useDegreeName } from './useDegreeName';

interface CustomDegreesSheetProps {
  open: boolean;
  selected: readonly DegreeId[];
  onChange: (degrees: DegreeId[]) => void;
  onClose: () => void;
}

/**
 * The degrees of the custom set (#139, decision D33), in a modal sheet like the interval domain's `IntervalSheet`: the
 * twelve degrees in pitch order, four to a row, each a checkbox named "Degree 5" / "Degree flat 3" (the ♭ and ♯ glyphs are
 * visible text only). Every toggle is applied at once; the last `MIN_CUSTOM_DEGREES` checked ones are locked. The sheet
 * never switches to a numbered level.
 */
export default function CustomDegreesSheet({ open, selected, onChange, onClose }: CustomDegreesSheetProps) {
  const { t } = useI18n();
  const titleId = useId();
  const degreeName = useDegreeName();

  return (
    <Modal open={open} variant="sheet" title={t('functional.custom.title', { n: selected.length })} closeLabel={t('common.close')} onClose={onClose} titleId={titleId}>
      <fieldset aria-labelledby={titleId} className="grid min-w-0 grid-cols-4 gap-2 px-4 pt-2 pb-5">
        {CHROMATIC_DEGREES.map((degree) => {
          const checked = selected.includes(degree);
          const locked = checked && selected.length <= MIN_CUSTOM_DEGREES;
          return (
            <label
              key={degree}
              className={`relative flex min-h-12 cursor-pointer items-center justify-center rounded-xl border-2 px-1 text-center text-xl font-semibold transition has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent-strong ${
                checked ? 'border-accent-strong bg-accent-soft text-accent-text' : 'border-line text-muted hover:border-accent/60 hover:text-ink'
              } ${locked ? 'cursor-not-allowed' : ''}`}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={checked}
                disabled={locked}
                aria-label={degreeName(degree)}
                onChange={() => onChange(toggleCustomDegree(selected, degree))}
              />
              {checked && <CheckIcon aria-hidden="true" className="absolute top-1 right-1 text-xs" />}
              {degreeSymbol(degree)}
            </label>
          );
        })}
      </fieldset>
    </Modal>
  );
}
