import { useEffect, useRef } from 'react';
import { useI18n } from '../i18n';
import { directionLabel, intervalName, levelLabel, modeLabel } from '../i18n/labels';
import type { IntervalId } from '../logic/intervals';
import type { LevelNumber } from '../logic/levels';
import type { Question } from '../logic/question';
import type { Settings } from '../storage';
import AnswerButtons from './AnswerButtons';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BoltIcon,
  CheckIcon,
  CrossIcon,
  LightbulbIcon,
  PlayIcon,
  ReplayIcon,
} from './icons';
import { ModeIcon } from './ModeIcon';

export interface Round {
  question: Question;
  answer: IntervalId | null;
  /** false se il quesito è stato generato ma non ancora suonato. */
  played: boolean;
}

/** Statistiche della sessione corrente, solo in memoria. */
export interface SessionStats {
  answered: number;
  correct: number;
  streak: number;
}

interface ExerciseProps {
  round: Round;
  settings: Settings;
  intervals: readonly IntervalId[];
  suggestedLevel: LevelNumber | null;
  audioError: boolean;
  playing: boolean;
  stats: SessionStats;
  onAnswer: (id: IntervalId) => void;
  onReplay: () => void;
  onNext: () => void;
  onHome: () => void;
  onAcceptSuggestion: () => void;
  onDismissSuggestion: () => void;
}

const BARS = [0.55, 0.85, 1, 0.7, 0.9, 0.6, 0.8];

function Waveform() {
  return (
    <span aria-hidden="true" className="flex h-9 items-center gap-1 lg:h-12 lg:gap-1.5">
      {BARS.map((h, i) => (
        <span
          key={i}
          className="w-1 origin-center lg:w-1.5 rounded-full bg-current motion-safe:animate-bar"
          style={{ height: `${h * 100}%`, animationDelay: `${i * 0.11}s` }}
        />
      ))}
    </span>
  );
}

export default function Exercise({
  round,
  settings,
  intervals,
  suggestedLevel,
  audioError,
  playing,
  stats,
  onAnswer,
  onReplay,
  onNext,
  onHome,
  onAcceptSuggestion,
  onDismissSuggestion,
}: ExerciseProps) {
  const { t } = useI18n();
  const { question, answer, played } = round;
  const nextRef = useRef<HTMLButtonElement>(null);
  const answered = answer !== null;
  const correct = answer === question.intervalId;
  const replayLabel = played ? t('exercise.replay') : t('exercise.play');
  const accuracy = stats.answered > 0 ? Math.round((stats.correct / stats.answered) * 100) : null;

  // Dopo la risposta i pulsanti si disabilitano: spostiamo il focus su "Avanti".
  useEffect(() => {
    if (answered) nextRef.current?.focus();
  }, [answered]);

  return (
    <section aria-labelledby="exercise-title" className="flex flex-1 flex-col gap-4 py-3 lg:gap-6 lg:py-6">
      <div className="flex items-center justify-between gap-2 text-sm">
        <button
          type="button"
          onClick={onHome}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg pr-2 font-semibold text-muted transition-colors hover:text-ink"
        >
          <ArrowLeftIcon /> {t('exercise.home')}
        </button>
        <div className="flex items-center gap-2" aria-label={t('exercise.stats')}>
          {stats.streak >= 2 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-3 py-1.5 font-semibold text-accent-text">
              <BoltIcon /> {t('exercise.streak', { n: stats.streak })}
            </span>
          )}
          <span className="rounded-full bg-surface-2 px-3 py-1.5 font-semibold tabular-nums">
            {stats.correct}/{stats.answered}
            {accuracy !== null && <span className="font-normal text-muted"> · {accuracy}%</span>}
          </span>
        </div>
      </div>

      {suggestedLevel !== null && (
        <div role="status" className="rounded-2xl border border-accent/40 bg-accent-soft p-4">
          <p className="flex items-start gap-2 font-medium">
            <LightbulbIcon className="mt-0.5 shrink-0 text-lg text-accent-text" />
            <span>{t('exercise.suggestion', { n: suggestedLevel })}</span>
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onAcceptSuggestion}
              className="min-h-11 rounded-xl bg-accent px-4 font-semibold text-accent-ink hover:bg-accent-hover"
            >
              {t('exercise.suggestionAccept', { n: suggestedLevel })}
            </button>
            <button
              type="button"
              onClick={onDismissSuggestion}
              className="min-h-11 rounded-xl px-4 font-semibold text-accent-text hover:bg-accent/10"
            >
              {t('exercise.suggestionDismiss')}
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-1 flex-col gap-4 lg:my-auto lg:grid lg:flex-none lg:grid-cols-[5fr_6fr] lg:items-start lg:gap-10">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-3xl border border-line bg-surface px-5 py-4 lg:sticky lg:top-6 lg:min-h-[26rem] lg:flex-col lg:flex-nowrap lg:justify-center lg:gap-5 lg:py-10 lg:text-center">
          <div className="flex min-w-0 flex-1 flex-col items-start gap-2 lg:flex-none lg:items-center lg:gap-4">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1 text-xs font-medium text-muted lg:text-sm">
              <ModeIcon mode={settings.mode} />
              {modeLabel(t, settings.mode)} · {levelLabel(t, settings.level)}
            </p>
            <h2 id="exercise-title" className="font-display text-xl leading-tight font-bold text-balance lg:text-3xl">
              {t('exercise.question')}
            </h2>
          </div>

          <button
            type="button"
            onClick={onReplay}
            aria-label={playing ? t('exercise.playing', { label: replayLabel }) : replayLabel}
            className="group flex shrink-0 flex-col items-center gap-1 rounded-3xl p-1 lg:gap-2"
          >
            <span
              className={`grid size-20 place-items-center rounded-full border-2 transition group-active:scale-95 lg:size-32 ${
                playing
                  ? 'border-transparent bg-brand text-accent-ink shadow-lg shadow-accent/30'
                  : 'border-accent/50 bg-accent-soft text-accent-text group-hover:border-accent'
              }`}
            >
              {playing ? (
                <Waveform />
              ) : played ? (
                <ReplayIcon className="text-3xl lg:text-5xl" />
              ) : (
                <PlayIcon className="ml-1 text-3xl lg:text-5xl" />
              )}
            </span>
            <span className="text-sm font-semibold text-accent-text lg:text-base">{replayLabel}</span>
          </button>

          {audioError && (
            <p role="alert" className="w-full text-sm text-danger">
              {t('exercise.audioError', { label: replayLabel })}
            </p>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-4">
          <AnswerButtons
            intervals={intervals}
            correct={question.intervalId}
            answer={answer}
            onAnswer={onAnswer}
          />

          <div className="sticky bottom-0 -mx-4 mt-auto flex flex-col gap-3 bg-linear-to-t from-bg from-80% to-transparent px-4 pt-4 pb-[max(env(safe-area-inset-bottom),0.75rem)] lg:static lg:mx-0 lg:mt-2 lg:bg-none lg:px-0 lg:pt-2 lg:pb-0">
            <div aria-live="polite" aria-atomic="true">
              {answered ? (
                <div
                  className={`flex animate-rise items-center gap-3 rounded-2xl p-3 pr-4 motion-reduce:animate-none ${
                    correct ? 'bg-success-soft text-success-text' : 'bg-danger-soft text-danger-text'
                  }`}
                >
                  <span
                    className={`grid size-9 shrink-0 place-items-center rounded-full text-xl ${
                      correct ? 'bg-success text-success-ink' : 'bg-danger text-white dark:text-black'
                    }`}
                  >
                    {correct ? <CheckIcon /> : <CrossIcon />}
                  </span>
                  <p className="leading-snug">
                    <span className="font-bold">{correct ? t('exercise.correct') : t('exercise.wrong')}</span>{' '}
                    {t('exercise.was', {
                      name: intervalName(t, question.intervalId),
                      direction: directionLabel(t, question.direction),
                    })}
                    {!correct && answer && (
                      <span className="block text-sm opacity-80">
                        {t('exercise.chosen', { name: intervalName(t, answer) })}
                      </span>
                    )}
                  </p>
                </div>
              ) : (
                <p className="flex min-h-15 items-center justify-center text-center text-sm text-muted">
                  {t('exercise.prompt')}
                </p>
              )}
            </div>

            {answered ? (
              <button
                ref={nextRef}
                type="button"
                onClick={onNext}
                className="inline-flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl bg-brand px-6 font-display text-xl font-bold text-accent-ink shadow-lg shadow-accent/25 transition hover:brightness-110 active:scale-[0.98]"
              >
                {t('exercise.next')} <ArrowRightIcon />
              </button>
            ) : (
              <button
                type="button"
                onClick={onNext}
                className="inline-flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line px-6 font-semibold text-muted transition-colors hover:border-accent hover:text-ink"
              >
                {t('exercise.skip')} <ArrowRightIcon />
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
