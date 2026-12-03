import { useEffect, useRef } from 'react';
import { getInterval, type IntervalId } from '../logic/intervals';
import { levelLabel, type LevelNumber } from '../logic/levels';
import { modeLabel, type Direction } from '../logic/modes';
import type { Question } from '../logic/question';
import type { Settings } from '../storage';
import AnswerButtons from './AnswerButtons';
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, CrossIcon, LightbulbIcon, ReplayIcon } from './icons';

export interface Round {
  question: Question;
  answer: IntervalId | null;
  /** false se il quesito è stato generato ma non ancora suonato. */
  played: boolean;
}

interface ExerciseProps {
  round: Round;
  settings: Settings;
  intervals: readonly IntervalId[];
  suggestedLevel: LevelNumber | null;
  audioError: boolean;
  onAnswer: (id: IntervalId) => void;
  onReplay: () => void;
  onNext: () => void;
  onHome: () => void;
  onAcceptSuggestion: () => void;
  onDismissSuggestion: () => void;
}

const DIRECTION_LABEL: Record<Direction, string> = {
  ascending: 'ascendente',
  descending: 'discendente',
  harmonic: 'armonico',
};

export default function Exercise({
  round,
  settings,
  intervals,
  suggestedLevel,
  audioError,
  onAnswer,
  onReplay,
  onNext,
  onHome,
  onAcceptSuggestion,
  onDismissSuggestion,
}: ExerciseProps) {
  const { question, answer, played } = round;
  const nextRef = useRef<HTMLButtonElement>(null);
  const answered = answer !== null;
  const correct = answer === question.intervalId;
  const target = getInterval(question.intervalId);

  // Dopo la risposta i pulsanti si disabilitano: spostiamo il focus su "Avanti".
  useEffect(() => {
    if (answered) nextRef.current?.focus();
  }, [answered]);

  return (
    <section aria-labelledby="exercise-title" className="flex flex-1 flex-col gap-5 py-3">
      <div className="flex items-center justify-between gap-2 text-sm">
        <button
          type="button"
          onClick={onHome}
          className="inline-flex min-h-11 items-center gap-1 rounded-lg pr-2 font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
        >
          <ArrowLeftIcon /> Inizio
        </button>
        <p className="rounded-full bg-slate-200 px-3 py-1 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
          {modeLabel(settings.mode)} · {levelLabel(settings.level)}
        </p>
      </div>

      {suggestedLevel !== null && (
        <div
          role="status"
          className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100"
        >
          <p className="flex items-start gap-2 font-medium">
            <LightbulbIcon className="mt-0.5 shrink-0 text-lg" />
            <span>Tre errori di fila: vuoi tornare al livello {suggestedLevel} per consolidare?</span>
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onAcceptSuggestion}
              className="min-h-11 rounded-lg bg-amber-600 px-4 font-semibold text-white hover:bg-amber-700 dark:bg-amber-400 dark:text-amber-950 dark:hover:bg-amber-300"
            >
              Passa al livello {suggestedLevel}
            </button>
            <button
              type="button"
              onClick={onDismissSuggestion}
              className="min-h-11 rounded-lg px-4 font-semibold underline underline-offset-4"
            >
              Resta qui
            </button>
          </div>
        </div>
      )}

      <h2 id="exercise-title" className="text-center text-2xl font-bold">
        Che intervallo hai sentito?
      </h2>

      <button
        type="button"
        onClick={onReplay}
        className="mx-auto inline-flex min-h-14 items-center gap-2 rounded-full border-2 border-indigo-600 px-6 text-lg font-semibold text-indigo-700 hover:bg-indigo-50 active:scale-[0.97] dark:border-indigo-400 dark:text-indigo-200 dark:hover:bg-slate-800"
      >
        <ReplayIcon />
        {played ? 'Riascolta' : 'Ascolta'}
      </button>

      {audioError && (
        <p role="alert" className="text-center text-sm text-red-700 dark:text-red-300">
          Impossibile riprodurre l’audio. Tocca “{played ? 'Riascolta' : 'Ascolta'}” per riprovare.
        </p>
      )}

      <AnswerButtons
        intervals={intervals}
        correct={question.intervalId}
        answer={answer}
        onAnswer={onAnswer}
      />

      <div aria-live="polite" aria-atomic="true" className="min-h-24">
        {answered && (
          <div
            className={`flex items-start gap-3 rounded-2xl border-2 p-4 ${
              correct
                ? 'border-emerald-600 bg-emerald-50 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-950 dark:text-emerald-50'
                : 'border-red-600 bg-red-50 text-red-950 dark:border-red-400 dark:bg-red-950 dark:text-red-50'
            }`}
          >
            <span
              className={`grid size-9 shrink-0 place-items-center rounded-full text-xl text-white ${
                correct ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-red-600 dark:bg-red-500'
              }`}
            >
              {correct ? <CheckIcon /> : <CrossIcon />}
            </span>
            <div>
              <p className="text-lg font-bold">{correct ? 'Corretto!' : 'Sbagliato'}</p>
              <p>
                {correct ? 'Era' : 'La risposta giusta era'}: <strong>{target.name}</strong>{' '}
                ({DIRECTION_LABEL[question.direction]})
              </p>
              {!correct && answer && (
                <p className="text-sm opacity-80">Hai scelto: {getInterval(answer).name}</p>
              )}
            </div>
          </div>
        )}
      </div>

      <button
        ref={nextRef}
        type="button"
        onClick={onNext}
        className="mt-auto inline-flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-6 text-xl font-bold text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-700 active:scale-[0.98] dark:bg-indigo-500 dark:text-slate-950 dark:hover:bg-indigo-400"
      >
        Avanti <ArrowRightIcon />
      </button>
    </section>
  );
}
