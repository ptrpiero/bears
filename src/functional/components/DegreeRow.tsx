import { CheckIcon, CrossIcon } from '../../components/icons';
import { useI18n } from '../../i18n';
import { DIATONIC_DEGREES, type DegreeId } from '../logic/degrees';

interface DegreeRowProps {
  /** The level's degrees: the slots that are keys. */
  degrees: readonly DegreeId[];
  /** The round's degree. */
  correct: DegreeId;
  answer: DegreeId | null;
  /** The degree sounding now (a resolution step), lit in `accent`; null when none. */
  sounding: DegreeId | null;
  onAnswer: (degree: DegreeId) => void;
  className?: string;
}

type State = 'idle' | 'correct' | 'wrong' | 'muted';

const POP = 'animate-pop motion-reduce:animate-none';
const SHAKE = 'animate-shake motion-reduce:animate-none';

const STYLES: Record<State, string> = {
  idle: 'border-line bg-surface hover:border-accent hover:bg-accent-soft active:scale-[0.97]',
  correct: `border-success bg-surface ${POP}`,
  wrong: `border-danger bg-surface ${SHAKE}`,
  muted: 'border-line bg-surface opacity-45',
};

/**
 * A key while its degree sounds (designer §7.3): `accent-soft` fill and `accent-text` numeral; the border turns
 * `accent-strong`, except on the outcome keys, which keep their `success` / `danger` border and get an inner
 * `accent-strong` ring, so both the outcome and the playback show.
 */
const LIT = 'bg-accent-soft text-accent-text';
const LIT_OUTCOME = `${LIT} ring-2 ring-accent-strong ring-inset`;
const SOUNDING: Record<State, string> = {
  idle: `border-accent-strong ${LIT}`,
  correct: `border-success ${LIT_OUTCOME} ${POP}`,
  wrong: `border-danger ${LIT_OUTCOME} ${SHAKE}`,
  muted: `border-accent-strong ${LIT}`,
};

/** Shape of every slot, key or empty: tall in portrait and on wide screens, stretching in short landscape. */
const SLOT = 'flex h-28 max-[21.75rem]:h-16 items-center justify-center rounded-2xl border-2 lg:h-40 short-landscape:h-auto short-landscape:min-h-11';

/**
 * Touch targets of at least 44 px (designer §10.4) on narrow phones: below 376 px the seven columns would be narrower
 * than that, so the row takes 8 px of the page's padding on each side and closes the gaps to 4 px (down to 348 px);
 * below 348 px (320 px phones) it wraps to two rows of four, the keys 64 px tall, still 1 to 7 in reading order.
 */
const NARROW =
  'max-[23.5rem]:-mx-2 max-[23.5rem]:gap-1 max-[21.75rem]:mx-0 max-[21.75rem]:grid-cols-4 max-[21.75rem]:gap-1.5';

/**
 * The answer keys of the Degrees exercise (designer §7.1): seven fixed slots, 1 to 7 from low to high, so a degree
 * never moves when a level adds others. Degrees outside the level are empty slots (a dashed outline with a dot):
 * `aria-hidden`, no button, no tab stop. A key's name is "Degree 5" (the visible numeral inside it, WCAG 2.5.3), plus
 * the correct / your-answer suffix after the answer.
 *
 * One answer per round: after it the keys are disabled (phase 1, decision D8), the right one gets a `success` border
 * and a check, a wrong pick a `danger` border and a cross, the others are muted (opacity is allowed on disabled keys).
 * The keys are 112 px tall in portrait and 160 px on wide screens; in short landscape the row takes the free height
 * of its column (`className`) and the keys stretch with it, down to the 44 px minimum.
 *
 * The degree `sounding` (each step of the resolution, decision D10) lights in `accent` (`SOUNDING`), also on an empty
 * slot, so a path through degrees outside the level (5 → 6 → 7 → 1 at level 1) still shows as a melody. The colour
 * switches with a transition only when motion is allowed (reduced motion: colour change only). The highlight is not
 * announced (designer §7.3); the lit key carries `aria-current="true"`, its state for whoever reaches it.
 */
export default function DegreeRow({ degrees, correct, answer, sounding, onAnswer, className = '' }: DegreeRowProps) {
  const { t } = useI18n();
  const answered = answer !== null;
  return (
    <div role="group" aria-label={t('functional.answers.group')} className={`grid grid-cols-7 gap-1.5 sm:gap-2 short-landscape:gap-1 ${NARROW} ${className}`}>
      {DIATONIC_DEGREES.map((degree) => {
        const lit = degree === sounding;
        if (!degrees.includes(degree)) {
          return (
            <span
              key={degree}
              aria-hidden="true"
              className={`${SLOT} border-dashed motion-safe:transition-colors ${lit ? 'border-accent-strong bg-accent-soft' : 'border-line'}`}
            >
              <span className={`size-1.5 rounded-full ${lit ? 'bg-accent-strong' : 'bg-line'}`} />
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
            aria-current={lit ? 'true' : undefined}
            className={`relative ${SLOT} motion-safe:transition ${lit ? SOUNDING[state] : STYLES[state]}`}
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
