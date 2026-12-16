import { useState } from 'react';
import { BackspaceIcon, CheckIcon, CrossIcon } from '../../../core/ui/components/icons';
import { useI18n } from '../../../core/i18n';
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
 * an empty one shows a line and reads "empty". 44 px tall; in short landscape the slots shrink to share the card's
 * column (568×320: about 184 px with Undo), glyphs a size smaller, so ♭3 ♯4 ♭7 still fit.
 *
 * Each entry and each undo is announced in a hidden polite live region ("Note 2 of 3: 5", "Note 2 removed."); the last
 * entry is not, the feedback announces the outcome. Undo is never `disabled` (it may hold the focus when the strip
 * empties): it is `aria-disabled` and ignores the tap while there is nothing to take back. Render one per round (`key`).
 */
export default function MelodyStrip({ length, entries, results, onUndo }: MelodyStripProps) {
  const { t } = useI18n();
  const spokenDegree = useSpokenDegree();
  // The announcement follows the entries: adjusted while rendering when they change (no effect).
  const [seen, setSeen] = useState(entries);
  const [message, setMessage] = useState('');
  if (seen !== entries) {
    setSeen(entries);
    const entry = entries.at(-1);
    if (entries.length < seen.length) setMessage(t('functional.melody.removed', { n: seen.length }));
    else if (entry && entries.length < length) setMessage(t('functional.melody.entered', { n: entries.length, total: length, degree: spokenDegree(entry) }));
    else setMessage('');
  }
  const canUndo = entries.length > 0 && results === null;
  return (
    <div className="flex items-center gap-2 short-landscape:gap-1">
      <p aria-live="polite" className="sr-only">
        {message}
      </p>
      {/* `role="list"`: Safari drops the list semantics of a list without bullets. */}
      <ol role="list" aria-label={t('functional.melody.strip')} className="flex min-w-0 flex-1 items-center justify-center gap-2 short-landscape:gap-1">
        {Array.from({ length }, (_, i) => {
          const entry = entries[i];
          const result = results?.[i];
          const border = result === true ? 'border-success' : result === false ? 'border-danger' : entry ? 'border-accent-strong' : 'border-dashed border-line';
          const suffix = result === true ? t('answers.correctSuffix') : result === false ? t('answers.wrongSuffix') : '';
          return (
            <li
              key={i}
              className={`relative grid h-11 min-w-14 place-items-center rounded-xl border-2 bg-surface px-2 font-display text-2xl font-bold short-landscape:max-w-14 short-landscape:min-w-0 short-landscape:flex-1 short-landscape:px-0.5 short-landscape:text-xl ${border}`}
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
        onClick={() => {
          if (canUndo) onUndo();
        }}
        aria-disabled={!canUndo}
        aria-label={t('functional.undo')}
        className="grid size-11 shrink-0 place-items-center rounded-xl border border-line text-xl text-ink transition-colors hover:border-accent aria-disabled:opacity-40 aria-disabled:hover:border-line"
      >
        <BackspaceIcon />
      </button>
    </div>
  );
}
