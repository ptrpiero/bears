import { CheckIcon, CrossIcon } from '../../components/icons';
import { useI18n } from '../../i18n';
import { DIATONIC_DEGREES, type DegreeId } from '../logic/degrees';

interface DegreeRowProps {
  /** The level's degrees: the slots that are keys. */
  degrees: readonly DegreeId[];
  /** The round's degree. */
  correct: DegreeId;
  answer: DegreeId | null;
  onAnswer: (degree: DegreeId) => void;
  className?: string;
}

type State = 'idle' | 'correct' | 'wrong' | 'muted';

const STYLES: Record<State, string> = {
  idle: 'border-line bg-surface hover:border-accent hover:bg-accent-soft active:scale-[0.97]',
  correct: 'border-success bg-surface animate-pop motion-reduce:animate-none',
  wrong: 'border-danger bg-surface animate-shake motion-reduce:animate-none',
  muted: 'border-line bg-surface opacity-45',
};

/** Shape of every slot, key or empty: tall in portrait and on wide screens, stretching in short landscape. */
const SLOT = 'flex h-28 items-center justify-center rounded-2xl border-2 lg:h-40 short-landscape:h-auto short-landscape:min-h-11';

/**
 * The answer keys of the Degrees exercise (designer §7.1): seven fixed slots, 1 to 7 from low to high, so a degree
 * never moves when a level adds others. Degrees outside the level are empty slots (a dashed outline with a dot):
 * `aria-hidden`, no button, no tab stop. A key's name is "Degree 5" (the visible numeral inside it, WCAG 2.5.3), plus
 * the correct / your-answer suffix after the answer.
 *
 * One answer per round: after it the keys are disabled (phase 1, decision D8), the right one gets a `success` border
 * and a check, a wrong pick a `danger` border and a cross, the others are muted (opacity is allowed on disabled keys).
 * The keys are 112 px tall in portrait and 160 px on wide screens; in short landscape the row takes the free height
 * of its column (`className`) and the keys stretch with it, down to the 44 px minimum. Story #127 adds the playback
 * highlight (`accent`) of the degree sounding during the resolution; it is not announced (designer §7.3).
 */
export default function DegreeRow({ degrees, correct, answer, onAnswer, className = '' }: DegreeRowProps) {
  const { t } = useI18n();
  const answered = answer !== null;
  return (
    <div role="group" aria-label={t('functional.answers.group')} className={`grid grid-cols-7 gap-1.5 sm:gap-2 ${className}`}>
      {DIATONIC_DEGREES.map((degree) => {
        if (!degrees.includes(degree)) {
          return (
            <span key={degree} aria-hidden="true" className={`${SLOT} border-dashed border-line`}>
              <span className="size-1.5 rounded-full bg-line" />
            </span>
          );
        }
        let state: State = 'idle';
        if (answered) {
          if (degree === correct) state = 'correct';
          else if (degree === answer) state = 'wrong';
          else state = 'muted';
        }
        const suffix = state === 'correct' ? t('answers.correctSuffix') : state === 'wrong' ? t('answers.wrongSuffix') : '';
        return (
          <button
            key={degree}
            type="button"
            disabled={answered}
            onClick={() => onAnswer(degree)}
            aria-label={t('functional.degree', { degree }) + suffix}
            className={`relative ${SLOT} transition ${STYLES[state]}`}
          >
            {state === 'correct' && <CheckIcon className="absolute top-2 text-lg text-success" />}
            {state === 'wrong' && <CrossIcon className="absolute top-2 text-lg text-danger" />}
            <span className="font-display text-3xl font-bold lg:text-4xl">{degree}</span>
          </button>
        );
      })}
    </div>
  );
}
