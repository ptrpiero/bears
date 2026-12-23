import { useI18n } from '../../i18n';
import { intervalName, intervalShort, semitoneLabel } from '../../i18n/labels';
import { getInterval, type IntervalId } from '../logic/intervals';
import { SEMITONE_LABEL_LIMIT } from '../logic/levels';
import type { Settings } from '../../settings/logic/settings';
import { ANSWER_KEYS } from '../logic/shortcuts';
import { selectedClass } from '../../ui/components/styles';

interface AnswerButtonsProps {
  intervals: readonly IntervalId[];
  comparing: IntervalId | null;
  correct: IntervalId;
  answer: IntervalId | null;
  onAnswer: (id: IntervalId) => void;
  /** Full names instead of "M3" (the setting); up to `BOTH_NAMES_LIMIT` choices show both whatever it says. */
  names?: Settings['intervalNames'];
  /** The placement test: the choice is only marked, never graded. */
  placement?: { selected: IntervalId | null; ready: boolean };
}

type State = 'idle' | 'correct' | 'wrong';

/** Up to this many choices have room for the full name over the symbol. */
const BOTH_NAMES_LIMIT = 8;

/** Hover is a light fill only: a coloured border would read as a choice already made. */
const STYLES: Record<State, string> = {
  idle: 'border-line bg-surface hover:bg-surface-2',
  correct: 'border-success bg-success-soft text-success-text motion-safe:animate-pop',
  wrong: 'border-danger bg-danger-soft text-danger-text motion-safe:animate-shake',
};

/** Columns based on the number of answers, to avoid orphan buttons. */
function gridColumns(count: number): string {
  const spanOddLast = '[&>*:last-child:nth-child(odd)]:col-span-2';
  if (count === 16) return 'grid-cols-4';
  if (count <= 3) return 'grid-cols-1';
  if (count <= BOTH_NAMES_LIMIT) return `grid-cols-2 ${spanOddLast}`;
  return `grid-cols-2 sm:grid-cols-3 ${spanOddLast} sm:[&>*:last-child:nth-child(odd)]:col-span-1`;
}

/** Large cards for a few choices, shorter ones on a short screen or for many. */
function cardHeight(count: number): string {
  if (count > BOTH_NAMES_LIMIT) return 'min-h-13';
  return count <= 6 ? 'min-h-[clamp(4rem,10.5dvh,5.5rem)] short-landscape:min-h-[clamp(2.75rem,20dvh,5rem)]!' : 'min-h-[clamp(3.5rem,8.5dvh,4.5rem)]';
}

/** The symbols under the keyboard once answered: full rows where the number allows. A column takes more room for a word ("Tritone"). */
function compactColumns(count: number): string {
  if (count > 10) return 'grid-cols-[repeat(4,auto)] short-landscape:grid-cols-[repeat(6,auto)]';
  if (count % 5 === 0 || count === 9) return 'grid-cols-[repeat(5,auto)]';
  if (count % 4 === 0 || count === 7) return 'grid-cols-[repeat(4,auto)]';
  return count === 2 ? 'grid-cols-2' : 'grid-cols-[repeat(3,auto)] short-landscape:grid-cols-[repeat(6,auto)]';
}

/** Three rows at most in short landscape, including compound intervals. */
function landscapeColumns(count: number): string {
  if (count <= 6) return 'short-landscape:grid-cols-2';
  if (count <= 12) return 'short-landscape:grid-cols-4';
  return count <= 15 ? 'short-landscape:grid-cols-5' : 'short-landscape:grid-cols-6';
}

/**
 * The answers of a listening question: two columns of large cards, each with the full name over the symbol while there is
 * room, else one of the two by the setting. Once answered they shrink to one row of symbols per four, marked right and
 * wrong, and a tap plays the interval on the same note.
 */
export default function AnswerButtons({ intervals: ids, correct, answer, comparing, onAnswer, names = 'short', placement }: AnswerButtonsProps) {
  const { t } = useI18n();
  const count = ids.length;
  const answered = placement === undefined && answer !== null;
  const both = count <= BOTH_NAMES_LIMIT;
  const showSemitones = count <= SEMITONE_LABEL_LIMIT;

  return (
    <div
      role="group"
      aria-label={t(answered ? 'answers.compare' : 'answers.group')}
      className={`grid w-full ${
        answered
          ? `gap-1.5 ${compactColumns(count)}`
          : `gap-3 short-portrait:gap-2 ${gridColumns(count)} ${landscapeColumns(count)} short-landscape:auto-rows-fr short-landscape:gap-2 ${count > 6 ? 'short-landscape:[&>*:last-child:nth-child(odd)]:col-span-1' : ''}`
      }`}
    >
      {ids.map((id, index) => {
        const state: State = !answered ? 'idle' : id === correct ? 'correct' : id === answer ? 'wrong' : 'idle';
        const lit = placement ? placement.selected === id : comparing === id;
        const style = lit && state === 'idle' ? `border-transparent ${selectedClass}` : STYLES[state] + (lit ? ' ring-2 ring-current ring-inset' : '');
        const suffix = state === 'correct' ? t('answers.correctSuffix') : state === 'wrong' ? t('answers.wrongSuffix') : '';
        const short = intervalShort(t, id);
        const name = intervalName(t, id);
        const semitones = showSemitones ? semitoneLabel(t, getInterval(id).semitones) : null;
        const onlyShort = answered || (!both && names === 'short');
        // "m" and "M" are the whole difference between two answers: symbols use the system font, not the rounded one.
        const symbol = <span className={`font-sans ${onlyShort && short.length > 4 ? (answered ? 'text-[0.8125rem] tracking-tighter' : 'tracking-tight max-[22rem]:text-sm max-[22rem]:tracking-tighter short-landscape:max-[40rem]:text-xs short-landscape:max-[40rem]:tracking-tighter') : ''}`}>{short}</span>;

        return (
          <button
            key={id}
            type="button"
            aria-keyshortcuts={placement ? undefined : ANSWER_KEYS[index]}
            disabled={placement && (!placement.ready || (placement.selected !== null && !lit))}
            aria-current={lit || undefined}
            onClick={(event) => {
              if (answered && answer === id && event.detail > 1) return;
              onAnswer(id);
            }}
            className={`relative flex flex-col justify-center rounded-[1.375rem] border leading-tight transition active:scale-[0.97] short-landscape:min-h-11 ${
              answered
                ? `min-h-11 min-w-11 items-center rounded-2xl px-0.5 font-bold ${count % 5 === 0 && count < 15 ? 'text-sm' : 'text-base'}`
                : both
                  ? `min-w-0 items-start px-3.5 py-2 text-left shadow-card short-landscape:px-3 short-landscape:py-1 ${cardHeight(count)}`
                  : `min-w-0 items-center px-1 py-1.5 text-center shadow-card short-landscape:rounded-2xl short-landscape:py-0 ${cardHeight(count)}`
            } ${style}`}
          >
            {/* The visible text comes first (WCAG 2.5.3: voice control users say what they see), then the full name for
                screen readers when only the symbol shows. */}
            {onlyShort ? (
              <>
                <span className={answered ? '' : 'text-lg font-bold'}>{symbol}</span>
                {name !== short && <span className="sr-only">, {name}</span>}
                {answered && semitones && <span className="sr-only"> · {semitones}</span>}
              </>
            ) : (
              <>
                <span className={`max-w-full hyphens-auto wrap-break-word ${both ? 'text-[1.0625rem] font-extrabold short-landscape:text-[0.9375rem]' : count > 12 ? 'text-xs font-bold sm:text-sm' : 'text-base font-bold short-landscape:text-sm'}`}>{name}</span>
                {both && (name !== short || semitones) && (
                  <span className="mt-0.5 text-[0.8125rem] text-muted short-landscape:text-xs">
                    {name !== short && symbol}
                    {name !== short && semitones && ' · '}
                    {semitones}
                  </span>
                )}
              </>
            )}
            {suffix && <span className="sr-only">{suffix}</span>}
          </button>
        );
      })}
    </div>
  );
}
