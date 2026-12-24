import { useId } from 'react';
import { useI18n } from '../../../core/i18n';
import { CheckIcon } from '../../../core/ui/components/viewIcons';
import { choiceClass } from '../../../core/ui/components/styles';
import { CHROMATIC_DEGREES, type DegreeId } from '../../../core/music/logic/degrees';
import { MIN_CUSTOM_DEGREES } from '../logic/degrees';
import { toggleCustomDegree } from '../logic/levels';
import { useDegreeName, useDegreeSymbol } from '../../../core/music/components/useDegreeName';

interface CustomDegreesProps {
  selected: readonly DegreeId[];
  onChange: (degrees: DegreeId[]) => void;
}

/**
 * The degrees of the custom set (#139, decision D33), in the setup sheet under "Custom": the twelve degrees in pitch
 * order, four to a row, each a checkbox named "Degree 5" / "Degree flat 3" (the ♭ and ♯ glyphs are visible text only).
 * Every toggle is applied at once; the last `MIN_CUSTOM_DEGREES` checked ones are locked: `aria-disabled` with a dimmed
 * tick and the change ignored, so they stay focusable. The title is constant; the count of degrees is a polite live
 * region under the grid. It never switches to a numbered level.
 */
export default function CustomDegrees({ selected, onChange }: CustomDegreesProps) {
  const { t } = useI18n();
  const titleId = useId();
  const degreeName = useDegreeName();
  const symbol = useDegreeSymbol();

  return (
    <div>
      <h3 id={titleId} className="px-1 pb-1.5 text-sm font-bold text-muted">{t('functional.custom.title')}</h3>
      <fieldset aria-labelledby={titleId} className="grid min-w-0 grid-cols-4 gap-2">
        {CHROMATIC_DEGREES.map((degree) => {
          const checked = selected.includes(degree);
          const locked = checked && selected.length <= MIN_CUSTOM_DEGREES;
          return (
            <label
              key={degree}
              className={`relative flex min-h-12 items-center justify-center rounded-chip px-1 text-center text-xl font-bold ${choiceClass(checked)} ${locked ? 'cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={checked}
                aria-disabled={locked || undefined}
                aria-label={degreeName(degree)}
                onChange={() => {
                  if (!locked) onChange(toggleCustomDegree(selected, degree));
                }}
              />
              {checked && <CheckIcon aria-hidden="true" className={`absolute top-1 right-1.5 text-xs ${locked ? 'opacity-40' : ''}`} />}
              {symbol(degree)}
            </label>
          );
        })}
        <div role="status" className="col-span-4 text-center text-sm text-muted">
          {t.plural('functional.custom.count', selected.length, { n: selected.length })}
        </div>
      </fieldset>
    </div>
  );
}
