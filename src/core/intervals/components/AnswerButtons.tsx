import { useI18n } from '../../i18n';
import { intervalName, intervalShort, semitoneLabel } from '../../i18n/labels';
import { getInterval, type IntervalId } from '../logic/intervals';
import { SEMITONE_LABEL_LIMIT } from '../logic/levels';
import type { Settings } from '../../settings/logic/settings';
import { ANSWER_KEYS } from '../logic/shortcuts';
import { CheckIcon, CrossIcon, SpeakerIcon } from '../../ui/components/icons';

interface AnswerButtonsProps {
  intervals: readonly IntervalId[];
  comparing: IntervalId | null;
  correct: IntervalId;
  answer: IntervalId | null;
  onAnswer: (id: IntervalId) => void;
  /** Full names instead of "M3" (the setting); a few choices show both whatever it says. */
  names?: Settings['intervalNames'];
  placement?: { selected: IntervalId | null; ready: boolean };
}

type State = 'idle' | 'correct' | 'wrong' | 'muted';

/** Up to this many choices have room for the full name beside the symbol: the first levels, where symbols are new. */
const FULL_NAME_LIMIT = 3;

/** Hover is a light fill only: a coloured border would read as a choice already made. */
const STYLES: Record<State, string> = {
  idle: 'border-line bg-surface hover:bg-surface-2 active:scale-[0.97]',
  correct: 'border-success bg-surface animate-pop motion-reduce:animate-none',
  wrong: 'border-danger bg-surface animate-shake motion-reduce:animate-none',
  muted: 'border-line bg-surface text-muted hover:bg-surface-2 active:scale-[0.97]',
};

/** Columns based on the number of answers, to avoid orphan buttons. */
function gridColumns(count: number): string {
  const spanOddLast = '[&>*:last-child:nth-child(odd)]:col-span-2';
  if (count === 16) return 'grid-cols-4';
  if (count <= 3) return 'grid-cols-1 sm:grid-cols-3 lg:grid-cols-1';
  if (count <= 8) return `grid-cols-2 ${spanOddLast}`;
  return `grid-cols-2 sm:grid-cols-3 ${spanOddLast} sm:[&>*:last-child:nth-child(odd)]:col-span-1`;
}

export default function AnswerButtons({ intervals: ids, correct, answer, comparing, onAnswer, names = 'short', placement }: AnswerButtonsProps) {
  const { t } = useI18n();
  const showSemitones = ids.length <= SEMITONE_LABEL_LIMIT;
  const full = names === 'full' || ids.length <= FULL_NAME_LIMIT;
  const answered = placement === undefined && answer !== null;

  // Three rows at most, including compound intervals. Span the full right column
  // and reserve 52 px plus an 8 px gap for the action, independent of the taller feedback row.
  const landscapeColumns = ids.length <= 12 ? 'short-landscape:grid-cols-4'
    : ids.length <= 15 ? 'short-landscape:grid-cols-5' : 'short-landscape:grid-cols-6';

  return (
    <div role="group" aria-label={t(answered ? 'answers.compare' : 'answers.group')} className={`grid gap-2 ${gridColumns(ids.length)} ${landscapeColumns} short-landscape:auto-rows-fr short-landscape:gap-1.5 short-landscape:[&>*:last-child:nth-child(odd)]:col-span-1 ${placement ? 'w-full short-landscape:col-start-2 short-landscape:row-start-1' : 'short-landscape:col-start-2 short-landscape:-row-start-4 short-landscape:-row-end-1 short-landscape:mb-15'}`}>
      {ids.map((id, index) => {
        const interval = getInterval(id);
        let state: State = 'idle';
        if (answered) {
          if (id === correct) state = 'correct';
          else if (id === answer) state = 'wrong';
          else state = 'muted';
        }
        const lit = placement ? placement.selected === id : comparing === id;
        const style = lit && (placement || state === 'muted')
          ? 'border-accent-strong bg-accent-soft text-accent-text'
          : STYLES[state] + (lit ? ' ring-2 ring-accent-strong ring-inset' : '');
        const suffix =
          state === 'correct' ? t('answers.correctSuffix') : state === 'wrong' ? t('answers.wrongSuffix') : '';
        const short = intervalShort(t, id);
        const name = intervalName(t, id);
        const details = [
          full && name !== short && ids.length <= FULL_NAME_LIMIT ? short : null,
          showSemitones ? semitoneLabel(t, interval.semitones) : null,
        ].filter((detail) => detail !== null).join(' · ');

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
            className={`relative flex ${!showSemitones ? 'min-h-13 py-1.5' : 'min-h-16 py-2'} flex-col items-center justify-center rounded-2xl border-2 ${ids.length > 12 ? 'px-1' : 'px-3'} short-landscape:min-h-11 short-landscape:px-1 short-landscape:py-0 motion-safe:transition ${style}`}
          >
            {state === 'correct' && <CheckIcon className="absolute top-2 right-2 text-lg short-landscape:top-0 short-landscape:right-0 short-landscape:text-xs text-success" />}
            {state === 'wrong' && <CrossIcon className="absolute top-2 right-2 text-lg short-landscape:top-0 short-landscape:right-0 short-landscape:text-xs text-danger" />}
            {/* Once answered, every choice is a sound to hear. */}
            {answered && <SpeakerIcon className="absolute top-2 left-2 text-base text-accent-text short-landscape:top-0.5 short-landscape:left-0.5 short-landscape:text-xs" />}
            {/* The name is the visible text (WCAG 2.5.3: voice control users say what they see), then the
                full interval name for screen readers when the short one is an abbreviation. */}
            {/* The system font, not the rounded one: "m" and "M" are the whole difference between two answers. */}
            <span className={`max-w-full font-sans leading-tight font-bold hyphens-auto wrap-break-word ${ids.length > 12 ? (full ? 'text-xs sm:text-sm' : 'text-base') : full && ids.length > FULL_NAME_LIMIT ? 'text-base short-landscape:text-sm' : 'text-lg'}`}>{full ? name : short}</span>
            {details && <span className="text-sm text-muted short-landscape:text-xs">{details}</span>}
            {!full && name !== short && <span className="sr-only">, {name}</span>}
            {suffix && <span className="sr-only">{suffix}</span>}
          </button>
        );
      })}
    </div>
  );
}
