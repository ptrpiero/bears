import { CheckIcon, CrossIcon, SpeakerIcon } from '../../../core/ui/components/icons';
import { useI18n } from '../../../core/i18n';
import { romanNumeral } from '../logic/chords';
import { degreeSymbol, hasAltered, type DegreeId, type Mode } from '../logic/degrees';
import { SLOTS } from './degreeSlots';
import { useChordName, useDegreeName } from './useDegreeName';

interface DegreeRowProps {
  /** The level's degrees: the slots that are keys. */
  degrees: readonly DegreeId[];
  /** The round's degree; null in a melody round, whose outcome shows in its strip, not on the keys. */
  correct: DegreeId | null;
  answer: DegreeId | null;
  /** Whether the round is answered (default: `answer` is set); a melody round passes it, its keys then only compare. */
  answered?: boolean;
  /** The degree sounding now (a resolution or compare step), lit in `accent`; null when none. */
  sounding: DegreeId | null;
  onAnswer: (degree: DegreeId) => void;
  /** A key tapped once the round is answered. */
  onCompare: (degree: DegreeId) => void;
  /** A chord round (#143): the keys are the chords of this mode on those roots, written as Roman numerals. */
  chordMode?: Mode | null;
  className?: string;
}

type State = 'idle' | 'correct' | 'wrong' | 'muted';

const POP = 'animate-pop motion-reduce:animate-none';
const SHAKE = 'animate-shake motion-reduce:animate-none';

/** Hover is a light fill only: a coloured border would read as a choice already made. */
const STYLES: Record<State, string> = {
  idle: 'border-line hover:bg-surface-2 active:scale-[0.97]',
  // The outcome keys are compare buttons too: the same press feedback, the outcome border kept.
  correct: `border-success ${POP} hover:bg-surface-2 active:scale-[0.97]`,
  wrong: `border-danger ${SHAKE} hover:bg-surface-2 active:scale-[0.97]`,
  // Enabled after the answer (compare): `text-muted` on the normal surface, never opacity (4.5:1, WCAG 1.4.3).
  muted: 'border-line text-muted hover:bg-surface-2 active:scale-[0.97]',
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

/** Shape of every slot, key or empty: tall in portrait and on wide screens, stretching in short landscape; the two-row layout's tracks set the height instead. */
const SLOT_ONE_ROW = 'h-28 max-[21.75rem]:h-16 lg:h-40 short-landscape:h-auto';

/**
 * Touch targets of at least 44 px (designer §10.4) on narrow phones: below 376 px the columns would be narrower than
 * that, so the row takes 8 px of the page's padding on each side and closes the gaps to 4 px (down to 348 px, where a
 * seven-slot key is 44 px wide, as is a top key, which spans the same two of the 14 columns); below 348 px (320 px
 * phones) it wraps to rows of four keys, 64 px tall, in reading order (pitch order). A level with altered degrees then
 * drops its piano layout: the top row and the empty slots go (`WRAP_PLACE`, `WRAP_EMPTY`), so level 6 reads
 * `1 2 ♭3 4 / 5 ♭6 ♭7 7`, level 5 `1 2 ♭3 4 / 5`, level 7 `1 2 3 4 / ♯4 5 6 ♭7 / 7` and level 8
 * `1 ♭2 2 ♭3 / 3 4 ♯4 5 / ♭6 6 ♭7 7`; a major level without altered degrees keeps its seven slots, wrapped, as before.
 */
const NARROW =
  'max-[23.5rem]:-mx-2 max-[23.5rem]:gap-1 max-[21.75rem]:mx-0 max-[21.75rem]:grid-cols-4 max-[21.75rem]:gap-1.5';
/** The two-row layout's tracks and a top key's own place, undone where the row wraps. */
const WRAP_ROWS = 'max-[21.75rem]:grid-rows-none max-[21.75rem]:auto-rows-[4rem]';
const WRAP_PLACE = 'max-[21.75rem]:[grid-area:auto]! max-[21.75rem]:h-16';
const WRAP_EMPTY = 'max-[21.75rem]:hidden';

/**
 * The answer keys of the Degrees exercise (designer §7.1, §7.2): seven fixed bottom slots, 1 to 7 from low to high, so
 * a degree never moves when a level adds others. Degrees outside the level are empty slots (a dashed outline with a
 * dot): `aria-hidden`, no button, no tab stop. A level that asks an altered degree (the minor `b3 b6 b7`, the chromatic
 * `b2 b3 #4 b6 b7` of levels 7–8) gets a second row on top, shorter and in `surface-2`, with the five altered slots
 * between their neighbours (no key between 3 and 4, nor between 7 and 1); in minor the bottom slots 3 and 6 are then
 * empty and 7 is the raised leading tone. The DOM, and so the tab and screen-reader order, is pitch order whatever the
 * rows (grid placement). A key's name is "Degree 5", "Degree flat 3" or "Degree sharp 4" (`useDegreeName`; the visible
 * `♭3` inside it, WCAG 2.5.3, as near as the glyph allows), plus the correct / your-answer suffix after the answer.
 *
 * A chord round (#143, designer §7.4) uses the same slots for the chords on those roots: the key shows the Roman numeral
 * (`romanNumeral`: case and ° visible, a size smaller so `vii°` and `♭VII` fit a 44 px key), is named "Chord 2, minor"
 * (`useChordName`), and the group "Choose the chord" / "Listen to the chords"; ♭VI and ♭VII of the minor chord level sit
 * on the top row like ♭6 and ♭7.
 *
 * A melody round (#142) taps the keys once per note (`onAnswer` each time) and is answered once the strip is full
 * (`answered`, no `correct`): the keys are then all `muted` and compare, the outcome being on the strip.
 *
 * One answer per round: after it the right key gets a `success` border and a check, a wrong pick a `danger` border and
 * a cross, the others are `muted` (`text-muted`, no opacity), and every key stays enabled to compare (decision D8):
 * a tap plays that degree and its path (`onCompare`) and the group is named "Listen to the degrees".
 * One row: keys 112 px tall in portrait, 160 px on wide screens. Two rows: 64 + 88 px, 96 + 128 px on wide screens. In
 * short landscape the row takes the free height of its column (`className`) and the keys stretch with it (2fr / 3fr:
 * the top row is the shorter one, as in portrait, for two rows), down to the 44 px minimum. Below 36rem (568 px phones)
 * the top row is exactly 44 px and the others take the rest: 2fr / 3fr would size both rows from the top row's
 * minimum (22 px per fr, so 44 + 66 px) and push Skip off a 320 px tall screen.
 *
 * The degree `sounding` (each step of the resolution, decision D10) lights in `accent` (`SOUNDING`), also on an empty
 * slot, so a path through degrees outside the level (5 → 6 → 7 → 1 at level 1) still shows as a melody. The colour
 * switches with a transition only when motion is allowed (reduced motion: colour change only). The highlight is not
 * announced (designer §7.3); the lit key carries `aria-current="true"`, its state for whoever reaches it.
 */

export default function DegreeRow({ degrees, correct, answer, answered = answer !== null, sounding, onAnswer, onCompare, chordMode = null, className = '' }: DegreeRowProps) {
  const { t } = useI18n();
  const degreeName = useDegreeName();
  const chordName = useChordName();
  const label = (degree: DegreeId) => (chordMode ? romanNumeral(chordMode, degree) : degreeSymbol(degree));
  const name = (degree: DegreeId) => (chordMode ? chordName.key(chordMode, degree) : degreeName(degree));
  const group = chordMode ? (answered ? 'functional.chord.compare' : 'functional.chord.group') : answered ? 'functional.answers.compare' : 'functional.answers.group';
  const twoRows = hasAltered(degrees);
  // The outcome mark sits above the numeral on a tall key and in the corner where the key is short (two rows, short landscape).
  const mark = twoRows ? 'top-0.5 right-1 text-sm' : 'top-2 text-lg max-[21.75rem]:top-0.5 max-[21.75rem]:right-1 max-[21.75rem]:text-sm short-landscape:top-0.5 short-landscape:right-1 short-landscape:text-sm';
  const shape = `border-2 rounded-2xl flex items-center justify-center short-landscape:min-h-11 ${twoRows ? '' : SLOT_ONE_ROW}`;
  return (
    <div
      role="group"
      aria-label={t(group)}
      className={`grid grid-cols-14 gap-1.5 sm:gap-2 short-landscape:gap-1 ${NARROW} ${twoRows ? `grid-rows-[4rem_5.5rem] lg:grid-rows-[6rem_8rem] short-landscape:grid-rows-[2fr_3fr] short-landscape:max-[36rem]:grid-rows-[auto_1fr] ${WRAP_ROWS}` : ''} ${className}`}
    >
      {SLOTS.filter(({ top }) => twoRows || !top).map(({ degree, column, top }) => {
        const lit = degree === sounding;
        const place = { gridColumn: `${column} / span 2`, gridRow: twoRows ? (top ? 1 : 2) : 1 };
        // One row: the seven slots are 14 columns wide in pairs; wrapped (below 348 px) the row is 4 columns and `NARROW` takes over.
        const placed = twoRows ? WRAP_PLACE : 'max-[21.75rem]:[grid-area:auto]!';
        const fill = lit ? '' : top ? 'bg-surface-2' : 'bg-surface';
        if (!degrees.includes(degree)) {
          return (
            <span
              key={degree}
              aria-hidden="true"
              style={place}
              className={`${shape} ${placed} ${twoRows ? WRAP_EMPTY : ''} border-dashed motion-safe:transition-colors ${lit ? 'border-accent-strong bg-accent-soft' : 'border-line'}`}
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
            onClick={(event) => {
              // The second click of a double tap on the answered key is part of the answering gesture.
              if (!answered) onAnswer(degree);
              else if (event.detail <= 1) onCompare(degree);
            }}
            aria-label={name(degree) + suffix}
            aria-current={lit ? 'true' : undefined}
            style={place}
            className={`relative ${shape} ${placed} motion-safe:transition ${fill} ${lit ? SOUNDING[state] : STYLES[state]}`}
          >
            {answered && <SpeakerIcon className="absolute top-0.5 left-0.5 text-xs text-accent-text" />}
            {state === 'correct' && <CheckIcon className={`absolute ${mark} text-success`} />}
            {state === 'wrong' && <CrossIcon className={`absolute ${mark} text-danger`} />}
            <span className={`font-display font-bold ${chordMode ? 'text-xl tracking-tight lg:text-3xl' : 'text-3xl lg:text-4xl'}`}>{label(degree)}</span>
          </button>
        );
      })}
    </div>
  );
}
