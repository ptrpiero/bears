import { comparisonQuestion } from '../../../core/intervals/logic/question';
import PianoStrip from './PianoStrip';
import { useEffect, useRef } from 'react';
import type { Round } from '../app/round';
import { useI18n } from '../../../core/i18n';
import { directionLabel, intervalName, levelLabel, modeLabel } from '../../../core/i18n/labels';
import { getInterval, sortIntervalIds, type IntervalId } from '../../../core/intervals/logic/intervals';
import { SEMITONE_LABEL_LIMIT } from '../../../core/intervals/logic/levels';
import type { LevelSuggestion } from '../../../core/intervals/logic/mastery';
import type { SessionTotals } from '../../../core/intervals/logic/session';
import type { Settings } from '../../../core/settings/logic/settings';
import { exerciseShortcuts } from './exerciseShortcuts';
import AnswerButtons from '../../../core/intervals/components/AnswerButtons';
import { ArrowRightIcon, CheckIcon, CrossIcon, PlayIcon, ReplayIcon, SpeakerIcon } from '../../../core/ui/components/icons';
import { ModeIcon } from '../../../core/intervals/components/ModeIcon';
import SessionBar from '../../../core/ui/components/SessionBar';
import SuggestionBanner from '../../../core/ui/components/SuggestionBanner';
import Waveform from '../../../core/ui/components/Waveform';

interface ExerciseProps {
  round: Round;
  settings: Settings;
  intervals: readonly IntervalId[];
  suggestion: LevelSuggestion | null;
  audioError: boolean;
  playing: boolean;
  lit: readonly number[];
  comparing: IntervalId | null;
  stats: SessionTotals;
  /** One of the first rounds: a quiet hint uses the space kept for the result. */
  intro: boolean;
  /** Where the set is, or that the round is not scored; undefined: the session score. */
  label?: string;
  onAnswer: (id: IntervalId) => void;
  onReplay: () => void;
  /** The interval chosen and then the right one, from the same note. */
  onCompare: () => void;
  /** Another go at the two intervals on a new note, not scored. */
  onRetry: () => void;
  onNext: () => void;
  onHome: () => void;
  onAcceptSuggestion: () => void;
  onDismissSuggestion: () => void;
}

// The empty and answered cards reserve the same space, including wrapped translations.
const feedbackHeight = 'min-h-28 max-[360px]:min-h-34 short-landscape:min-h-22.5 short-landscape:[@media(height<21rem)]:min-h-18';

/** What to do with a miss, beside Next: an icon over a short label. */
const teachButton =
  'flex min-h-16 w-20 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl border border-line bg-surface px-1 text-xs leading-tight font-semibold transition-colors hover:bg-surface-2 short-landscape:min-h-13 short-landscape:gap-0';

/** Each round focuses playback. Digits answer in display order, then compare without scoring.
 * Short landscape uses display: contents on the portrait wrappers to preserve tab order. */
export default function Exercise({
  round,
  settings,
  intervals,
  suggestion,
  audioError,
  playing,
  lit,
  comparing,
  stats,
  intro,
  label,
  onAnswer,
  onReplay,
  onCompare,
  onRetry,
  onNext,
  onHome,
  onAcceptSuggestion,
  onDismissSuggestion,
}: ExerciseProps) {
  const { t } = useI18n();
  const { question, answer, played } = round;
  const nextRef = useRef<HTMLButtonElement>(null);
  const playRef = useRef<HTMLButtonElement>(null);
  const ids = sortIntervalIds(intervals);
  const answered = answer !== null;
  const pair = comparing ? comparisonQuestion(question, comparing) : question;
  const correct = answer === question.intervalId;
  const hiddenByStrip = answered ? 'invisible [@media(max-height:26rem)]:visible' : '';
  const titleStyle = 'font-display text-xl leading-tight font-bold text-balance lg:text-3xl';
  const replayLabel = played ? t('exercise.replay') : t('exercise.play');

  // Leave the user ready to advance once the verdict is shown.
  useEffect(() => {
    if (answered) nextRef.current?.focus();
  }, [answered]);

  useEffect(() => {
    playRef.current?.focus();
  }, [round.id]);

  const onKeyDown = exerciseShortcuts({
    replay: onReplay,
    next: onNext,
    answers: ids.map((id) => () => onAnswer(id)),
  });

  return (
    <section onKeyDown={onKeyDown} aria-labelledby="exercise-title" className={`flex flex-1 flex-col gap-4 py-3 lg:gap-6 lg:py-6 short-landscape:grid short-landscape:gap-x-5 short-landscape:gap-y-2 short-landscape:py-2 ${
      suggestion ? 'short-landscape:grid-rows-[auto_auto_1fr_auto]' : 'short-landscape:grid-rows-[auto_1fr_auto]'
    } ${intervals.length > 12 ? 'short-landscape:grid-cols-[minmax(0,5fr)_minmax(22rem,7fr)] short-landscape:[@media(height<21rem)]:gap-y-1.5' : 'short-landscape:grid-cols-[minmax(0,5fr)_minmax(20.75rem,7fr)]'}`}>
      <SessionBar stats={stats} label={label} onHome={onHome} />

      {suggestion !== null && (
        <div className="short-landscape:col-span-2 short-landscape:row-start-1">
          <SuggestionBanner
            beside
            key={`${suggestion.kind}${suggestion.level}`}
            suggestion={suggestion}
            message={t(suggestion.kind === 'up' ? 'exercise.levelUp' : 'exercise.suggestion', { n: suggestion.level })}
            onAccept={onAcceptSuggestion}
            onDismiss={onDismissSuggestion}
          />
        </div>
      )}

      <div className="flex flex-1 flex-col gap-4 lg:my-auto lg:grid lg:flex-none lg:grid-cols-[5fr_6fr] lg:items-start lg:gap-10 short-landscape:contents">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-3xl border border-line bg-surface px-5 py-4 max-[360px]:px-3 max-[360px]:py-2 lg:sticky lg:top-6 lg:min-h-[26rem] lg:flex-col lg:flex-nowrap lg:justify-center lg:gap-5 lg:py-10 lg:text-center short-landscape:col-start-1 short-landscape:-row-start-3 short-landscape:justify-center short-landscape:gap-1 short-landscape:px-2 short-landscape:py-2 short-landscape:max-[36rem]:py-1">
          <div className={`relative flex min-w-0 flex-1 flex-col items-start gap-2 lg:w-full lg:flex-none lg:items-center lg:gap-4 short-landscape:max-[36rem]:sr-only ${suggestion ? 'short-landscape:sr-only' : ''}`}>
            <p className={`${hiddenByStrip} inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1 text-xs font-medium text-muted lg:text-sm`}>
              {settings.level === 'custom' && <><ModeIcon mode={settings.mode} />{modeLabel(t, settings.mode)} · </>}
              {levelLabel(t, settings.level)}
            </p>
            <h2 id="exercise-title" className={answered ? 'sr-only' : titleStyle}>
              {t('exercise.question')}
            </h2>
            {answered && (
              <>
                {/* Preserve the exact height even when the translated heading wraps. */}
                <span aria-hidden="true" className={`${hiddenByStrip} ${titleStyle}`}>{t('exercise.question')}</span>
                <PianoStrip
                  start={pair.startMidi}
                  target={pair.endMidi}
                  lit={lit}
                  className="absolute inset-x-0 top-1/2 h-14 -translate-y-1/2 [@media(max-height:26rem)]:hidden"
                />
              </>
            )}
          </div>

          <button
            ref={playRef}
            aria-keyshortcuts="R"
            type="button"
            onClick={onReplay}
            aria-label={playing ? t('exercise.playing', { label: replayLabel }) : replayLabel}
            className="group flex shrink-0 flex-col items-center gap-1 rounded-3xl p-1 lg:gap-2 short-landscape:p-0"
          >
            <span
              className={`grid size-20 place-items-center rounded-full border-2 transition group-active:scale-95 lg:size-32 ${suggestion ? 'short-landscape:size-12' : 'short-landscape:size-16'} ${
                playing
                  ? 'border-transparent bg-brand text-accent-ink shadow-lg shadow-accent/30'
                  : 'border-accent/50 bg-accent-soft text-accent-text group-hover:bg-accent/20'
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
            <span className={`text-sm font-semibold text-accent-text lg:text-base ${suggestion ? 'short-landscape:sr-only' : ''}`}>{replayLabel}</span>
          </button>

          {audioError && (
            <p role="alert" className="w-full text-sm text-danger">
              {t('exercise.audioError', { label: replayLabel })}
            </p>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-4 short-landscape:contents">
          <AnswerButtons
            intervals={ids}
            comparing={comparing}
            names={settings.intervalNames}
            correct={question.intervalId}
            answer={answer}
            onAnswer={(id) => {
              onAnswer(id);
              if (answered) nextRef.current?.focus();
            }}
          />

          <div className="sticky bottom-0 -mx-4 mt-auto flex flex-col gap-3 bg-linear-to-t from-bg from-80% to-transparent px-4 pt-4 pb-[max(env(safe-area-inset-bottom),0.75rem)] lg:static lg:mx-0 lg:mt-2 lg:bg-none lg:px-0 lg:pt-2 lg:pb-0 short-landscape:static short-landscape:contents short-landscape:bg-none">
            <div className={`grid rounded-2xl border short-landscape:col-start-1 short-landscape:-row-start-2 ${feedbackHeight} ${
              !answered ? 'border-transparent' : correct ? 'border-success/50 bg-surface' : 'border-danger/50 bg-surface'
            }`}>
              {!answered && intro && (
                <p className="col-start-1 row-start-1 self-center text-center text-sm text-muted">{t('exercise.replayHint')}</p>
              )}
              <div aria-live="polite" aria-atomic="true" className="col-start-1 row-start-1 grid">
                {answered && (
                  <div className="flex animate-rise items-center gap-3 p-3 pr-4 text-ink motion-reduce:animate-none short-landscape:gap-1 short-landscape:p-1 short-landscape:text-sm">
                    <span
                      className={`grid size-9 shrink-0 short-landscape:hidden place-items-center rounded-full bg-surface-2 text-xl ${
                        correct ? 'text-success' : 'text-danger'
                      }`}
                    >
                      {correct ? <CheckIcon /> : <CrossIcon />}
                    </span>
                    <p className="leading-snug">
                      <span className="font-bold">{correct ? t('exercise.correct') : t('exercise.wrong')}</span>{' '}
                      {t('exercise.was', {
                        name: intervalName(t, question.intervalId),
                        direction: directionLabel(t, question.direction),
                      })}{' '}
                      {!correct && answer && (
                        <span className="block text-sm text-muted short-landscape:[@media(height<21rem)]:sr-only">
                          {t('exercise.chosen', { name: intervalName(t, answer) })}{' '}
                          {/* With few choices the answers already say their semitones. */}
                          {ids.length > SEMITONE_LABEL_LIMIT && t.plural('exercise.gap', getInterval(question.intervalId).semitones, { chosen: getInterval(answer).semitones })}
                        </span>
                      )}
                      {correct && intro && <span className="block text-sm text-muted short-landscape:[@media(height<21rem)]:sr-only">{t('exercise.tapToHear')}</span>}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {answered ? (
              <div className="flex gap-2 short-landscape:col-start-2 short-landscape:-row-start-2 short-landscape:self-end">
                {!correct && answer && (
                  <>
                    <button
                      type="button"
                      onClick={onCompare}
                      aria-label={t('exercise.comparePair', { a: intervalName(t, answer), b: intervalName(t, question.intervalId) })}
                      className={teachButton}
                    >
                      <SpeakerIcon className="text-xl text-accent-text short-landscape:text-base" />
                      {t('sing.compare')}
                    </button>
                    <button type="button" onClick={onRetry} className={teachButton}>
                      <ReplayIcon className="text-xl text-accent-text short-landscape:text-base" />
                      {t('sing.retry')}
                      <span className="sr-only">, {t('exercise.unscored')}</span>
                    </button>
                  </>
                )}
                <button
                  ref={nextRef}
                  type="button"
                  onClick={onNext}
                  aria-keyshortcuts="N"
                  className="inline-flex min-h-16 min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl bg-brand px-3 font-display text-xl font-bold text-accent-ink shadow-lg shadow-accent/25 transition hover:brightness-110 active:scale-[0.98] short-landscape:min-h-13"
                >
                  {t('exercise.next')} <ArrowRightIcon />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onNext}
                aria-keyshortcuts="N"
                className="inline-flex min-h-16 short-landscape:col-start-2 short-landscape:-row-start-2 short-landscape:self-end short-landscape:min-h-13 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line px-6 font-semibold text-muted transition-colors hover:border-accent hover:text-ink"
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
