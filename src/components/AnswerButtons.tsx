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
  idle: 'border-slate-300 bg-white hover:border-indigo-500 hover:bg-indigo-50 active:scale-[0.97] dark:border-slate-700 dark:bg-slate-900 dark:hover:border-indigo-400 dark:hover:bg-slate-800',
  correct:
    'border-emerald-600 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-600 dark:border-emerald-400 dark:bg-emerald-950 dark:text-emerald-100 dark:ring-emerald-400',
  wrong:
    'border-dashed border-red-600 bg-red-50 text-red-900 line-through decoration-2 dark:border-red-400 dark:bg-red-950 dark:text-red-100',
  muted: 'border-slate-200 bg-white text-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500',
};

export default function AnswerButtons({ intervals, correct, answer, onAnswer }: AnswerButtonsProps) {
  const answered = answer !== null;

  return (
    <div role="group" aria-label="Scegli l’intervallo" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {sortIntervalIds(intervals).map((id) => {
        const interval = getInterval(id);
        let state: State = 'idle';
        if (answered) {
          if (id === correct) state = 'correct';
          else if (id === answer) state = 'wrong';
          else state = 'muted';
        }
        const suffix = state === 'correct' ? ' — risposta corretta' : state === 'wrong' ? ' — la tua risposta, errata' : '';

        return (
          <button
            key={id}
            type="button"
            disabled={answered}
            onClick={() => onAnswer(id)}
            aria-label={`${interval.name}${suffix}`}
            className={`flex min-h-14 items-center justify-center gap-2 rounded-xl border-2 px-3 text-base font-semibold transition ${STYLES[state]}`}
          >
            {state === 'correct' && <CheckIcon className="shrink-0 text-lg" />}
            {state === 'wrong' && <CrossIcon className="shrink-0 text-lg" />}
            <span>{interval.short}</span>
          </button>
        );
      })}
    </div>
  );
}
