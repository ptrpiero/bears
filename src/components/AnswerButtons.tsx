import { useI18n } from '../i18n';
import { intervalName, intervalShort, semitoneLabel } from '../i18n/labels';
import { getInterval, sortIntervalIds, type IntervalId } from '../logic/intervals';
import { CheckIcon, CrossIcon } from './icons';

interface AnswerButtonsProps {
  intervals: readonly IntervalId[];
  correct: IntervalId;
  answer: IntervalId | null;
  onAnswer: (id: IntervalId) => void;
}

type State = 'idle' | 'correct' | 'wrong' | 'muted';

const STYLES: Record<State, string> = {
  idle: 'border-line bg-surface hover:border-accent hover:bg-accent-soft active:scale-[0.97]',
  correct: 'border-success bg-surface animate-pop motion-reduce:animate-none',
  wrong: 'border-danger bg-surface animate-shake motion-reduce:animate-none',
  muted: 'border-line bg-surface opacity-45',
};

/** Colonne in base al numero di risposte, per evitare pulsanti orfani. */
function gridColumns(count: number): string {
  const spanOddLast = '[&>*:last-child:nth-child(odd)]:col-span-2';
  if (count <= 3) return 'grid-cols-1 sm:grid-cols-3 lg:grid-cols-1';
  if (count <= 8) return `grid-cols-2 ${spanOddLast}`;
  return `grid-cols-2 sm:grid-cols-3 ${spanOddLast} sm:[&>*:last-child:nth-child(odd)]:col-span-1`;
}

export default function AnswerButtons({ intervals, correct, answer, onAnswer }: AnswerButtonsProps) {
  const { t } = useI18n();
  const answered = answer !== null;
  const ids = sortIntervalIds(intervals);

  return (
    <div role="group" aria-label={t('answers.group')} className={`grid gap-2 ${gridColumns(ids.length)}`}>
      {ids.map((id) => {
        const interval = getInterval(id);
        let state: State = 'idle';
        if (answered) {
          if (id === correct) state = 'correct';
          else if (id === answer) state = 'wrong';
          else state = 'muted';
        }
        const suffix =
          state === 'correct' ? t('answers.correctSuffix') : state === 'wrong' ? t('answers.wrongSuffix') : '';
        const short = intervalShort(t, id);
        const name = intervalName(t, id);

        return (
          <button
            key={id}
            type="button"
            disabled={answered}
            onClick={() => onAnswer(id)}
            className={`relative flex ${ids.length > 8 ? 'min-h-13 py-1.5' : 'min-h-16 py-2'} flex-col items-center justify-center rounded-2xl border-2 px-3 transition ${STYLES[state]}`}
          >
            {state === 'correct' && <CheckIcon className="absolute top-2 right-2 text-lg text-success" />}
            {state === 'wrong' && <CrossIcon className="absolute top-2 right-2 text-lg text-danger" />}
            {/* The name is the visible text (WCAG 2.5.3: voice control users say what they see), then the
                full interval name for screen readers when the short one is an abbreviation. */}
            <span className="font-display text-lg leading-tight font-bold">{short}</span>
            <span className={`text-xs ${state === 'idle' || state === 'correct' || state === 'wrong' ? 'text-muted' : 'opacity-80'}`}>
              {semitoneLabel(t, interval.semitones)}
            </span>
            {name !== short && <span className="sr-only">, {name}</span>}
            {suffix && <span className="sr-only">{suffix}</span>}
          </button>
        );
      })}
    </div>
  );
}
