import { useI18n } from '../../../core/i18n';
import { romanNumeral } from '../logic/chords';
import type { DegreeId, Mode } from '../../../core/music/logic/degrees';
import { hasAltered } from '../logic/degrees';
import { SLOTS, stairStyle } from './degreeSlots';
import { useDegreeName, useDegreeSymbol } from '../../../core/music/components/useDegreeName';
import { useChordName } from './useChordName';

interface DegreeRowProps {
  /** The level's degrees: the slots that are keys. */
  degrees: readonly DegreeId[];
  /** The round's degree; null in a melody round, whose outcome shows in its strip, not on the keys. */
  correct: DegreeId | null;
  answer: DegreeId | null;
  /** Whether the round is answered (default: `answer` is set); a melody round passes it, its keys then only compare. */
  answered?: boolean;
  /** The degree sounding now (a resolution or compare step), ringed; null when none. */
  sounding: DegreeId | null;
  onAnswer: (degree: DegreeId) => void;
  /** A key tapped once the round is answered. */
  onCompare: (degree: DegreeId) => void;
  /** A chord round (#143): the keys are the chords of this mode on those roots, written as Roman numerals. */
  chordMode?: Mode | null;
  /** Sets the height of the first key (`--low`) and of each step (`--step`). */
  className: string;
}

type State = 'idle' | 'home' | 'correct' | 'wrong';

/** Hover is a light fill only: a coloured border would read as a choice already made. */
const STYLES: Record<State, string> = {
  idle: 'border-line bg-surface hover:bg-surface-2',
  home: 'border-line bg-accent-soft',
  correct: 'border-transparent bg-accent text-accent-ink motion-safe:animate-pop',
  wrong: 'border-danger bg-danger-soft text-danger-text motion-safe:animate-shake',
};

/** The key whose degree sounds: an inner ring on whatever the key shows, so the outcome and the playback both read. */
const SOUNDING: Record<State, string> = {
  idle: 'border-transparent bg-accent-soft text-accent-text ring-3 ring-accent-strong ring-inset',
  home: 'border-transparent bg-accent-soft text-accent-text ring-3 ring-accent-strong ring-inset',
  correct: `${STYLES.correct} ring-3 ring-accent-ink ring-inset`,
  wrong: `${STYLES.wrong} ring-3 ring-accent-strong ring-inset`,
};

/** Height (rem) of a key that floats over the staircase. */
const FLOAT = 3.25;

/**
 * Touch targets of at least 44 px (designer §10.4) on narrow phones: below 376 px the row takes 4 px of the page's margin
 * on each side and closes the gaps to 4 px, below 355 px it takes 8 (down to 348 px, where a key is 44 px wide); below
 * 348 px (320 px phones) the staircase gives way to rows of four keys, 64 px tall, in pitch order, without empty slots when
 * the level has altered degrees. A small phone turned sideways closes the gaps to 4 px too.
 */
const NARROW =
  'max-[23.5rem]:-mx-1 max-[23.5rem]:gap-1 max-[22.1875rem]:-mx-2 max-[21.75rem]:mx-0 max-[21.75rem]:grid-cols-4 max-[21.75rem]:gap-1.5 short-landscape:max-[44rem]:gap-1';
const WRAPPED = 'max-[21.75rem]:[grid-area:auto]! max-[21.75rem]:h-16! max-[21.75rem]:mb-0!';

/**
 * The answer keys of In key: a staircase of seven fixed slots, 1 to 7 from low to high, so pitch height is visible and a
 * degree never moves when a level adds others. The caller sets the size of the steps. Degrees outside the level are empty
 * slots (a dashed outline with a dot): `aria-hidden`, no button, no tab stop. The altered degrees of the minor and
 * chromatic levels float above the gap between their neighbours, like the black keys of a piano; in minor the slots 3 and
 * 6 are then empty and 7 is the raised leading tone. The DOM, and so the tab and screen-reader order, is pitch order. A
 * key's name is "Degree 5", "Degree flat 3" or "Degree sharp 4" (`useDegreeName`), plus the correct / your-answer suffix
 * after the answer; under the numeral, "home" on 1.
 *
 * A chord round (#143) uses the same slots for the chords on those roots: the key shows the Roman numeral (case and °
 * visible), is named "Chord 2, minor", and the group "Choose the chord" / "Listen to the chords".
 *
 * A melody round (#142) taps the keys once per note (`onAnswer` each time) and is answered once the strip is full
 * (`answered`, no `correct`): the keys then compare and carry no outcome, which is on the strip.
 *
 * One answer per round: after it the right key is filled in `accent` and says "it was", a wrong pick is `danger` and says
 * "you": words, so that colour is not the only cue. Every key stays enabled to compare (decision D8): a tap plays that
 * degree and its path (`onCompare`) and the group is named "Listen to the degrees".
 *
 * The degree `sounding` gets a ring, also on an empty slot, so a path through degrees outside the level still shows as a
 * melody. The highlight is not announced (designer §7.3); the lit key carries `aria-current="true"`.
 */
export default function DegreeRow({ degrees, correct, answer, answered = answer !== null, sounding, onAnswer, onCompare, chordMode = null, className }: DegreeRowProps) {
  const { t } = useI18n();
  const symbol = useDegreeSymbol();
  const degreeName = useDegreeName();
  const chordName = useChordName();
  const write = (degree: DegreeId) => (chordMode ? romanNumeral(chordMode, degree) : symbol(degree));
  const name = (degree: DegreeId) => (chordMode ? chordName.key(chordMode, degree) : degreeName(degree));
  const group = chordMode ? (answered ? 'functional.chord.compare' : 'functional.chord.group') : answered ? 'functional.answers.compare' : 'functional.answers.group';
  const altered = hasAltered(degrees);
  const shape = `flex flex-col items-center rounded-2xl border ${WRAPPED}`;
  return (
    <div role="group" aria-label={t(group)} className={`grid grid-cols-14 items-end gap-1.5 min-[44rem]:gap-2 lg:gap-3 ${NARROW} ${className}`}>
      {SLOTS.filter(({ top }) => altered || !top).map(({ degree, column, top }) => {
        const lit = degree === sounding;
        if (!degrees.includes(degree)) {
          return (
            <span
              key={degree}
              aria-hidden="true"
              style={stairStyle({ column, top }, FLOAT)}
              className={`${shape} ${altered ? 'max-[21.75rem]:hidden' : ''} justify-end border-dashed pb-4 max-[21.75rem]:justify-center max-[21.75rem]:pb-0 motion-safe:transition-colors ${lit ? 'border-accent-strong bg-accent-soft' : 'border-line'}`}
            >
              <span className={`size-1.5 rounded-full ${lit ? 'bg-accent-strong' : 'bg-line'}`} />
            </span>
          );
        }
        const outcome = !answered || correct === null ? null : degree === correct ? 'correct' : degree === answer ? 'wrong' : null;
        const home = degree === '1' && outcome === null && (!answered || correct === null);
        const state: State = outcome ?? (home ? 'home' : 'idle');
        const label = outcome === 'correct' ? t('functional.label.was') : outcome === 'wrong' ? t('functional.label.you') : home ? t('functional.label.home') : null;
        const suffix = outcome === 'correct' ? t('answers.correctSuffix') : outcome === 'wrong' ? t('answers.wrongSuffix') : home ? `, ${t('functional.label.home')}` : '';
        const numeral = write(degree);
        return (
          <button
            key={degree}
            type="button"
            onClick={(event) => {
              // The second click of a double tap on the answered key is part of the answering gesture.
              if (!answered) onAnswer(degree);
              else if (event.detail <= 1) onCompare(degree);
            }}
            aria-label={name(degree) + suffix}
            aria-current={lit ? 'true' : undefined}
            style={stairStyle({ column, top }, FLOAT)}
            className={`relative min-w-0 shadow-card active:scale-[0.97] motion-safe:transition ${shape} ${top ? 'justify-center' : 'justify-end pb-1.5 max-[21.75rem]:justify-center max-[21.75rem]:pb-0 lg:pb-2'} ${lit ? SOUNDING[state] : STYLES[state]}`}
          >
            <span className={`leading-none font-extrabold ${numeral.length > 3 ? 'text-lg tracking-tighter lg:text-2xl' : top || chordMode ? 'text-xl tracking-tight lg:text-3xl' : 'text-2xl lg:text-3xl'}`}>{numeral}</span>
            {/* The line keeps its height without a label, so the numerals stay on one line. */}
            {(!top || label) && <span className={`h-3.5 text-xs leading-3.5 whitespace-nowrap ${home && !lit ? 'text-muted' : ''}`}>{label}</span>}
          </button>
        );
      })}
    </div>
  );
}
