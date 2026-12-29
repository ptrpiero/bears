import { useState } from 'react';
import { CrossIcon, SpeakerIcon } from '../../../core/ui/components/icons';
import { BackspaceIcon, CheckIcon } from '../../../core/ui/components/viewIcons';
import { useI18n } from '../../../core/i18n';
import type { DegreeId } from '../../../core/music/logic/degrees';
import { Spoken } from '../../../core/ui/components/Spoken';
import { useDegreeSymbol, useSpokenDegree } from '../../../core/music/components/useDegreeName';

interface MelodyStripProps {
  /** The degrees of the melody: one slot each. Shown only once answered. */
  targets: readonly DegreeId[];
  /** The degrees entered so far, in order. */
  entries: readonly DegreeId[];
  /** Once answered, whether each note was right (in order); null before. */
  results: readonly boolean[] | null;
  onUndo: () => void;
  /** Plays the step of the melody around a missed note. */
  onStep: (index: number) => void;
}

/**
 * The answer strip of a melody round (designer §7.4, #142): one slot per note above the degree row, filled left to right
 * as the keys are tapped, with an Undo icon button (Backspace icon, named "Undo") at its right that takes the last entry
 * back. The last slot submits the melody or, with the `melodyCheck` setting, the exercise's Check button does, so that the
 * full strip can still be edited. Then each slot shows the degree entered above the right one, with a `success` border and
 * a check or a `danger` border and a cross, and a missed slot plays the step it got wrong; Undo leaves. The slots are an ordered list named "Your answer": a
 * filled one reads its degree (an accidental in words) and, once answered, the correct / your-answer suffix of the keys;
 * an empty one shows a line and reads "empty". 44 px tall; in short landscape the slots shrink to share the card's
 * column (568×320: about 184 px with Undo), glyphs a size smaller, so ♭3 ♯4 ♭7 still fit.
 *
 * Each entry and each undo is announced in a hidden polite live region ("Note 2 of 3: 5", "Note 2 removed."); the last
 * entry is not when it submits: the feedback announces the outcome. Undo is never `disabled` (it may hold the focus when the strip
 * empties): it is `aria-disabled` and ignores the tap while there is nothing to take back. Render one per round (`key`).
 */
export default function MelodyStrip({ targets, entries, results, onUndo, onStep }: MelodyStripProps) {
  const { t } = useI18n();
  const { length } = targets;
  const symbol = useDegreeSymbol();
  const spokenDegree = useSpokenDegree();
  // The announcement follows the entries: adjusted while rendering when they change (no effect).
  const [seen, setSeen] = useState(entries);
  const [message, setMessage] = useState('');
  if (seen !== entries) {
    setSeen(entries);
    const entry = entries.at(-1);
    if (entries.length < seen.length) setMessage(t('functional.melody.removed', { n: seen.length }));
    else if (entry && results === null) setMessage(t('functional.melody.entered', { n: entries.length, total: length, degree: spokenDegree(entry) }));
    else setMessage('');
  }
  const canUndo = entries.length > 0 && results === null;
  if (results) {
    return (
      <div className="flex items-center gap-2 short-landscape:gap-1">
        <div aria-hidden="true" className="shrink-0 text-xs leading-5 whitespace-nowrap text-muted short-landscape:max-[40rem]:hidden">
          <p>{t('functional.melody.strip')}</p>
          <p>{t('functional.melody.target')}</p>
        </div>
        <ol role="list" aria-label={t('functional.melody.strip')} className="flex min-w-0 flex-1 items-center gap-2 short-landscape:gap-1">
          {entries.map((entry, i) => (
            <AnsweredSlot key={i} entry={entry} target={targets[i]!} right={results[i] === true} from={targets[Math.max(0, i - 1)]!} to={targets[Math.max(1, i)]!} onStep={() => onStep(i)} />
          ))}
        </ol>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2 short-landscape:gap-1">
      <p aria-live="polite" className="sr-only">
        {message}
      </p>
      {/* `role="list"`: Safari drops the list semantics of a list without bullets. */}
      <ol role="list" aria-label={t('functional.melody.strip')} className="flex min-w-0 flex-1 items-center justify-center gap-2 short-landscape:gap-1">
        {Array.from({ length }, (_, i) => {
          const entry = entries[i];
          return (
            <li
              key={i}
              className={`relative grid h-11 min-w-0 flex-1 place-items-center rounded-chip border-2 bg-surface px-2 text-2xl font-extrabold short-landscape:px-0.5 short-landscape:text-xl ${entry ? 'border-accent-strong' : 'border-dashed border-line'}`}
            >
              {entry ? (
                <Spoken visible={symbol(entry)} spoken={spokenDegree(entry)} />
              ) : (
                <>
                  <span aria-hidden="true" className="h-0.5 w-5 rounded-full bg-line" />
                  <span className="sr-only">{t('functional.melody.empty')}</span>
                </>
              )}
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
        className="grid size-11 shrink-0 place-items-center rounded-chip border border-line text-xl text-ink transition-colors hover:bg-surface-2 aria-disabled:opacity-40 aria-disabled:hover:bg-transparent"
      >
        <BackspaceIcon />
      </button>
    </div>
  );
}

/** A slot after the answer: the degree entered above the right one. A missed slot plays the step it got wrong. */
function AnsweredSlot({ entry, target, right, from, to, onStep }: {
  entry: DegreeId;
  target: DegreeId;
  right: boolean;
  from: DegreeId;
  to: DegreeId;
  onStep: () => void;
}) {
  const { t } = useI18n();
  const symbol = useDegreeSymbol();
  const spokenDegree = useSpokenDegree();
  const box = `relative grid h-11 w-full place-items-center rounded-chip border-2 bg-surface text-base leading-none font-extrabold ${right ? 'border-success' : 'border-danger'}`;
  const rows = (
    <>
      <span aria-hidden="true">{symbol(entry)}</span>
      <span aria-hidden="true" className="text-muted">{symbol(target)}</span>
      {right ? <CheckIcon className="absolute top-0.5 right-0.5 text-xs text-success" /> : <CrossIcon className="absolute top-0.5 right-0.5 text-xs text-danger" />}
    </>
  );
  return (
    <li className="min-w-0 flex-1">
      <span className="sr-only">
        {spokenDegree(entry)}
        {t(right ? 'answers.correctSuffix' : 'answers.wrongSuffix')}
        {!right && `. ${t('functional.melody.target')}: ${spokenDegree(target)}. `}
      </span>
      {right ? (
        <div className={box}>{rows}</div>
      ) : (
        <button type="button" onClick={onStep} aria-label={t('functional.melody.step', { from: spokenDegree(from), to: spokenDegree(to) })} className={`${box} transition-colors hover:bg-surface-2`}>
          {rows}
          <SpeakerIcon className="absolute top-0.5 left-0.5 text-xs text-accent-text" />
        </button>
      )}
    </li>
  );
}
