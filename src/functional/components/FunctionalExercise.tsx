import { useEffect, useRef, type ReactNode, type Ref } from 'react';
import { ArrowRightIcon, CadenceIcon, CheckIcon, CrossIcon, NoteIcon, PlayIcon } from '../../components/icons';
import SessionBar from '../../components/SessionBar';
import SuggestionBanner from '../../components/SuggestionBanner';
import Waveform from '../../components/Waveform';
import { useI18n } from '../../i18n';
import type { FunctionalRound } from '../app/round';
import type { FunctionalSessionTotals } from '../app/useFunctionalTraining';
import type { DegreeId } from '../logic/degrees';
import type { FunctionalSuggestion } from '../logic/mastery';
import { isCorrect } from '../logic/evaluate';
import { resolutionDegrees, resolutionLabel, resolutionSpoken } from '../logic/resolution';
import type { Sounding, TimelinePart } from '../logic/timeline';
import DegreeRow from './DegreeRow';

interface FunctionalExerciseProps {
  round: FunctionalRound;
  level: number;
  /** The level's degrees (the keys of the row). */
  degrees: readonly DegreeId[];
  totals: FunctionalSessionTotals;
  /** The part sounding now: its button shows the playing state. */
  playing: TimelinePart | null;
  /** What is sounding now: the degree of a resolution step lights its key. */
  sounding: Sounding | null;
  audioError: boolean;
  /** The level change on offer, shown under the session bar. */
  suggestion: FunctionalSuggestion | null;
  onCadence: () => void;
  onNote: () => void;
  onResolution: () => void;
  onAnswer: (degree: DegreeId) => void;
  onNext: () => void;
  onAcceptSuggestion: () => void;
  onDismissSuggestion: () => void;
  onHome: () => void;
}

/** A play button of the question card: a disc with an icon (or the waveform while its part sounds) and a fixed label. */
function PlayButton({
  label,
  icon,
  playing,
  large,
  onClick,
  buttonRef,
}: {
  label: string;
  icon: ReactNode;
  playing: boolean;
  large: boolean;
  onClick: () => void;
  buttonRef?: Ref<HTMLButtonElement>;
}) {
  const { t } = useI18n();
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onClick}
      aria-label={playing ? t('exercise.playing', { label }) : label}
      className="group flex shrink-0 flex-col items-center gap-1 rounded-3xl p-1 lg:gap-2"
    >
      <span
        className={`grid place-items-center rounded-full border-2 transition group-active:scale-95 ${
          large ? 'size-20 text-3xl lg:size-28 lg:text-4xl' : 'size-15 text-2xl lg:size-22 lg:text-3xl'
        } ${
          playing
            ? 'border-transparent bg-brand text-accent-ink shadow-lg shadow-accent/30'
            : 'border-accent/50 bg-accent-soft text-accent-text group-hover:border-accent'
        }`}
      >
        {playing ? <span className={large ? undefined : 'scale-75'}><Waveform /></span> : icon}
      </span>
      <span className="text-sm font-semibold text-accent-text lg:text-base">{label}</span>
    </button>
  );
}

/**
 * The Degrees exercise (designer §6, phase 1): `SessionBar`, the question card (level badge, question, the Cadence
 * and Note buttons with fixed labels, the audio error alert), the `DegreeRow`, then the feedback live region and
 * Skip / Next. State and handlers come from `useFunctionalTraining` through `App`.
 *
 * - The level suggestion (`SuggestionBanner`, `secondary`) sits under the session bar once the round is answered.
 * - Focus: Note on every new round (with autoPlay on or off, designer §10.2), Next after the answer and after "Stay here".
 * - Feedback (decision D9): "Correct! It was 7" / "Not quite. It was 3" + "You chose 4", no note or key name, inside a
 *   polite atomic live region (announced once); `success` / `danger` only for the outcome.
 * - Resolution (decision D10): at the card's right edge, outside the live region (so the announcement stays the
 *   feedback alone), a small replay button whose visible label is the path by its ends ("▶ 4→1") and whose name lists
 *   every degree ("Resolution 4, 3, 2, 1"). While the path sounds, `DegreeRow` lights the key of each step.
 * - Layout: one column on phones (no sticky bar: the bottom area follows the row, so nothing covers the keys);
 *   two columns on wide screens; in short landscape a `5fr | 7fr` grid that fits the screen (designer §9): the card
 *   on the left, on the right the degree row stretching to the free height, the feedback and Skip / Next.
 */
export default function FunctionalExercise({
  round,
  level,
  degrees,
  totals,
  playing,
  sounding,
  audioError,
  suggestion,
  onCadence,
  onNote,
  onResolution,
  onAnswer,
  onNext,
  onAcceptSuggestion,
  onDismissSuggestion,
  onHome,
}: FunctionalExerciseProps) {
  const { t } = useI18n();
  const { question, answer } = round;
  const noteRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const answered = answer !== null;
  const correct = answer !== null && isCorrect(question, answer);
  const noteLabel = t('functional.note');
  const path = resolutionDegrees(question.mode, question.degree);

  useEffect(() => {
    noteRef.current?.focus();
  }, [round.id]);

  // After the answer the keys are disabled: move the focus to "Next".
  useEffect(() => {
    if (answered) nextRef.current?.focus();
  }, [answered]);

  return (
    <section
      aria-labelledby="functional-exercise-title"
      className="flex flex-1 flex-col gap-4 py-3 lg:grid lg:grid-cols-[5fr_6fr] lg:content-center lg:gap-x-10 lg:py-6 short-landscape:grid short-landscape:grid-cols-[5fr_7fr] short-landscape:gap-x-5 short-landscape:py-2"
    >
      <div className="flex flex-col gap-4 short-landscape:gap-2">
        <SessionBar stats={totals} onHome={onHome} />

        {suggestion !== null && (
          <SuggestionBanner
            key={`${suggestion.kind}${suggestion.level}`}
            suggestion={suggestion}
            message={t(suggestion.kind === 'up' ? 'exercise.levelUp' : 'exercise.suggestion', { n: suggestion.level })}
            onAccept={onAcceptSuggestion}
            onDismiss={() => {
              onDismissSuggestion();
              // The banner unmounts with the focused button: keep the focus in the exercise.
              nextRef.current?.focus();
            }}
          />
        )}

        <div className="flex flex-col gap-4 rounded-3xl border border-line bg-surface px-5 py-4 lg:gap-6 lg:py-8 short-landscape:flex-1 short-landscape:justify-between short-landscape:gap-2 short-landscape:py-3">
          <div className={`flex flex-col items-start gap-2 ${suggestion !== null ? 'short-landscape:sr-only' : ''}`}>
            <p className="rounded-full bg-surface-2 px-3 py-1 text-xs font-medium text-muted lg:text-sm">{t('level.n', { n: level })}</p>
            <h2 id="functional-exercise-title" className="font-display text-xl leading-tight font-bold text-balance lg:text-3xl">
              {t('functional.question')}
            </h2>
          </div>

          <div className="flex items-end justify-center gap-6">
            <PlayButton
              label={t('functional.cadence')}
              icon={<CadenceIcon />}
              playing={playing === 'cadence'}
              large={false}
              onClick={onCadence}
            />
            <PlayButton
              buttonRef={noteRef}
              label={noteLabel}
              icon={<NoteIcon />}
              playing={playing === 'note'}
              large
              onClick={onNote}
            />
          </div>

          {audioError && (
            <p role="alert" className="text-sm text-danger">
              {t('exercise.audioError', { label: noteLabel })}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-4 short-landscape:gap-2">
        <DegreeRow
          degrees={degrees}
          correct={question.degree}
          answer={answer}
          sounding={sounding?.degree ?? null}
          onAnswer={onAnswer}
          className="short-landscape:flex-1"
        />

        <div className="mt-auto flex flex-col gap-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] short-landscape:gap-2 short-landscape:pb-[max(env(safe-area-inset-bottom),0.25rem)] lg:mt-2 lg:pb-0">
          <div
            className={
              answered
                ? `flex animate-rise items-center gap-3 rounded-2xl border bg-surface p-3 text-ink motion-reduce:animate-none short-landscape:py-2 ${
                    correct ? 'border-success/50' : 'border-danger/50'
                  }`
                : undefined
            }
          >
            <div aria-live="polite" aria-atomic="true" className="min-w-0 flex-1">
              {answered ? (
                <div className="flex items-center gap-3">
                  <span
                    className={`grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-xl ${correct ? 'text-success' : 'text-danger'}`}
                  >
                    {correct ? <CheckIcon /> : <CrossIcon />}
                  </span>
                  <p className="leading-snug">
                    <span className="font-bold">{correct ? t('exercise.correct') : t('exercise.wrong')}</span>{' '}
                    {t('functional.was', { degree: question.degree })}
                    {!correct && <span className="block text-sm text-muted">{t('functional.chosen', { degree: answer })}</span>}
                  </p>
                </div>
              ) : (
                <div aria-hidden="true" className="min-h-15 short-landscape:min-h-13" />
              )}
            </div>
            {answered && (
              <button
                type="button"
                onClick={onResolution}
                aria-label={t('functional.resolution', { path: resolutionSpoken(path) })}
                className="flex min-h-12 min-w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border border-line px-2 text-xs font-bold text-accent-text transition-colors hover:border-accent short-landscape:min-h-11"
              >
                <PlayIcon className="text-base" />
                {resolutionLabel(path)}
              </button>
            )}
          </div>

          {answered ? (
            <button
              ref={nextRef}
              type="button"
              onClick={onNext}
              className="inline-flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl bg-brand px-6 font-display text-xl font-bold text-accent-ink shadow-lg shadow-accent/25 transition hover:brightness-110 active:scale-[0.98] short-landscape:min-h-13"
            >
              {t('exercise.next')} <ArrowRightIcon />
            </button>
          ) : (
            <button
              type="button"
              onClick={onNext}
              className="inline-flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line px-6 font-semibold text-muted transition-colors hover:border-accent hover:text-ink short-landscape:min-h-13"
            >
              {t('exercise.skip')} <ArrowRightIcon />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
