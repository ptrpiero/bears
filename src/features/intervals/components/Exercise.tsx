import { comparisonQuestion } from '../../../core/intervals/logic/question';
import { useEffect, useRef } from 'react';
import type { Round } from '../app/round';
import { useI18n } from '../../../core/i18n';
import { directionLabel, intervalName, levelLabel, modeLabel } from '../../../core/i18n/labels';
import { getInterval, sortIntervalIds, type IntervalId } from '../../../core/intervals/logic/intervals';
import type { LevelSuggestion } from '../../../core/intervals/logic/mastery';
import type { SessionTotals } from '../../../core/intervals/logic/session';
import type { Settings } from '../../../core/settings/logic/settings';
import { exerciseShortcuts } from './exerciseShortcuts';
import KeyboardCard from './KeyboardCard';
import AnswerButtons from '../../../core/intervals/components/AnswerButtons';
import ActionButton from '../../../core/ui/components/ActionButton';
import ExerciseColumns, { actionBarClass } from '../../../core/ui/components/ExerciseColumns';
import ExerciseTopRow from '../../../core/ui/components/ExerciseTopRow';
import { CompareIcon, PlayIcon, ReplayIcon, SpeakerIcon } from '../../../core/ui/components/icons';
import NextButton from '../../../core/ui/components/NextButton';
import OutcomeCard from '../../../core/ui/components/OutcomeCard';
import PlayStage from '../../../core/ui/components/PlayStage';
import { questionClass } from '../../../core/ui/components/styles';
import SuggestionBanner from '../../../core/ui/components/SuggestionBanner';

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
  /** One of the first rounds: a quiet line of help before and after the answer. */
  intro: boolean;
  /** Where the set is, or null in an open session. */
  set: { question: number; total: number } | null;
  unscored: boolean;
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

/** The halo of the play button fits the height that the answers leave. */
const STAGE_FEW =
  '[--play:clamp(6.5rem,100dvh-35rem,13.5rem)] short-landscape:[--play:clamp(5rem,100dvh-13rem,10rem)] lg:[--play:clamp(9rem,100dvh-32rem,15rem)]';
const STAGE_MANY = '[--play:clamp(5.5rem,100dvh-39rem,11rem)] short-landscape:[--play:clamp(5rem,100dvh-13rem,10rem)] lg:[--play:clamp(9rem,100dvh-32rem,15rem)]';

/**
 * An interval listening round. The question, a big play button and the answers; once answered, the outcome, the two notes
 * on the keyboard (`KeyboardCard`, with the answers under it: a tap plays one on the same note) and Next. After a miss
 * Compare plays the interval chosen and then the right one, and Try again asks one of the two on a new note; neither is
 * scored. Each round focuses playback, the answer moves the focus to Next. Digits answer in display order, then compare.
 */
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
  set,
  unscored,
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
  const correct = answer === question.intervalId;
  const missed = answered && !correct;
  const pair = comparing ? comparisonQuestion(question, comparing) : question;
  const chosen = missed ? comparisonQuestion(question, answer) : question;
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

  const outcome = !answered ? null : {
    right: correct,
    title: t(correct ? 'exercise.correct' : 'exercise.wrong'),
    detail: (
      <>
        <p>
          {t('exercise.was', { name: intervalName(t, question.intervalId), direction: directionLabel(t, question.direction) })}
          {missed && <> {t('exercise.chosen', { name: intervalName(t, answer) })}</>}
        </p>
        {missed && <p>{t.plural('exercise.gap', getInterval(question.intervalId).semitones, { chosen: getInterval(answer).semitones })}</p>}
        {correct && intro && <p className="text-sm">{t('exercise.tapToHear')}</p>}
      </>
    ),
  };
  const answers = (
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
  );

  return (
    <section onKeyDown={onKeyDown} aria-labelledby="exercise-title" className={`flex flex-1 flex-col ${suggestion ? '[--offer:3.75rem]' : ''}`}>
      <ExerciseTopRow palette={settings.palette} onHome={onHome} onSkip={onNext} shortcut set={set} unscored={unscored} score={stats} />

      {suggestion !== null && (
        <div className="pb-3 short-landscape:pb-1.5">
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

      <ExerciseColumns
        stage={!answered}
        top={
          <>
            {!answered && (
              <p className="rounded-full bg-accent-soft px-3 py-1 text-sm text-muted max-lg:sr-only">
                {settings.level === 'custom' && `${modeLabel(t, settings.mode)} · `}
                {levelLabel(t, settings.level)}
              </p>
            )}
            <h2 id="exercise-title" className={answered ? 'sr-only' : questionClass}>{t('exercise.question')}</h2>
            <OutcomeCard outcome={outcome} />
            {!answered && (
              <>
                <PlayStage
                  buttonRef={playRef}
                  shortcut="R"
                  label={replayLabel}
                  icon={played ? <SpeakerIcon /> : <PlayIcon className="ml-[4%]" />}
                  playing={playing}
                  onClick={onReplay}
                  className={ids.length <= 6 ? STAGE_FEW : STAGE_MANY}
                />
                {/* Keeps its line before the first play, so nothing moves. */}
                <p className="min-h-5 text-center text-[0.8125rem] text-muted">{played && t(intro ? 'exercise.replayHint' : 'exercise.tapToReplay')}</p>
              </>
            )}
            {audioError && (
              <p role="alert" className="text-center text-sm text-danger">
                {t('exercise.audioError', { label: replayLabel })}
              </p>
            )}
          </>
        }
        sideClassName={
          answered
            ? 'lg:self-center'
            : 'mt-auto pb-[max(env(safe-area-inset-bottom),1.5rem)] short-portrait:pb-[max(env(safe-area-inset-bottom),0.75rem)] short-landscape:mt-0 short-landscape:flex short-landscape:items-center short-landscape:pb-[max(env(safe-area-inset-bottom),0.5rem)] lg:mt-0 lg:self-center lg:pb-0'
        }
        side={
          answered ? (
            <KeyboardCard start={pair.startMidi} target={question.endMidi} also={[question.startMidi, chosen.endMidi, pair.endMidi]} lit={lit} low={ids.length > 10}>
              {answers}
            </KeyboardCard>
          ) : answers
        }
        bottom={
          answered && (
            <>
              {missed && (
                <div className="flex flex-col gap-2">
                  <div className="grid grid-cols-2 gap-3 short-landscape:gap-2">
                    <ActionButton
                      icon={<CompareIcon />}
                      label={t('exercise.comparePair', { a: intervalName(t, answer), b: intervalName(t, question.intervalId) })}
                      onClick={onCompare}
                    >
                      {t('sing.compare')}
                    </ActionButton>
                    <ActionButton icon={<ReplayIcon />} onClick={onRetry}>
                      {t('sing.retry')}
                      <span className="sr-only">, {t('exercise.unscored')}</span>
                    </ActionButton>
                  </div>
                  <p className={`text-center text-xs text-muted ${suggestion ? 'short-landscape:hidden' : 'short-landscape:[@media(height<22rem)]:hidden'}`}>{t('exercise.practiceUnscored')}</p>
                </div>
              )}
              <div className={actionBarClass}>
                <NextButton buttonRef={nextRef} onClick={onNext} shortcut />
              </div>
            </>
          )
        }
      />
    </section>
  );
}
