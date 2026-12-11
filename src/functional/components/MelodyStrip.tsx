import { BackspaceIcon, CheckIcon, CrossIcon } from '../../components/icons';
import { useI18n } from '../../i18n';
import { degreeSymbol, type DegreeId } from '../logic/degrees';
import { Spoken } from './Spoken';
import { useSpokenDegree } from './useDegreeName';

interface MelodyStripProps {
  /** Notes of the melody: one slot each. */
  length: number;
  /** The degrees entered so far, in order. */
  entries: readonly DegreeId[];
  /** Once answered, whether each note was right (in order); null before. */
  results: readonly boolean[] | null;
  onUndo: () => void;
}

/**
 * The answer strip of a melody round (designer §7.4, #142): one slot per note above the degree row, filled left to right
 * as the keys are tapped, with an Undo icon button (Backspace icon, named "Undo") at its right that takes the last entry
 * back. The melody is checked when the last slot fills (no Check button); then each slot gets a `success` border and a
 * check or a `danger` border and a cross, and Undo is disabled. The slots are an ordered list named "Your answer": a
 * filled one reads its degree (an accidental in words) and, once answered, the correct / your-answer suffix of the keys;
 * an empty one shows a line and reads "empty". 44 px tall, so it fits short landscape above the keys.
 */
export default function MelodyStrip({ length, entries, results, onUndo }: MelodyStripProps) {
  const { t } = useI18n();
  const spokenDegree = useSpokenDegree();
  return (
    <div className="flex items-center gap-2 short-landscape:gap-1">
      <ol aria-label={t('functional.melody.strip')} className="flex flex-1 items-center justify-center gap-2 short-landscape:gap-1">
        {Array.from({ length }, (_, i) => {
          const entry = entries[i];
          const result = results?.[i];
          const border = result === true ? 'border-success' : result === false ? 'border-danger' : entry ? 'border-accent-strong' : 'border-dashed border-line';
          const suffix = result === true ? t('answers.correctSuffix') : result === false ? t('answers.wrongSuffix') : '';
          return (
            <li
              key={i}
              className={`relative grid h-11 min-w-14 place-items-center rounded-xl border-2 bg-surface px-2 font-display short-landscape:min-w-10 short-landscape:px-1 text-2xl font-bold ${border}`}
            >
              {entry ? (
                <span>
                  <Spoken visible={degreeSymbol(entry)} spoken={spokenDegree(entry)} />
                  {suffix && <span className="sr-only">{suffix}</span>}
                </span>
              ) : (
                <>
                  <span aria-hidden="true" className="h-0.5 w-5 rounded-full bg-line" />
                  <span className="sr-only">{t('functional.melody.empty')}</span>
                </>
              )}
              {result === true && <CheckIcon className="absolute top-0.5 right-0.5 text-xs text-success" />}
              {result === false && <CrossIcon className="absolute top-0.5 right-0.5 text-xs text-danger" />}
            </li>
          );
        })}
      </ol>
      <button
        type="button"
        onClick={onUndo}
        disabled={entries.length === 0 || results !== null}
        aria-label={t('functional.undo')}
        className="grid size-11 shrink-0 place-items-center rounded-xl border border-line text-xl text-ink transition-colors hover:border-accent disabled:opacity-40"
      >
        <BackspaceIcon />
      </button>
    </div>
  );
}
