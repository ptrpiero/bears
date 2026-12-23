import { useEffect, useRef, useState } from 'react';
import type { Round } from '../app/round';
import { useFrameHandler, type RegisterFrameHandler } from '../../../core/singing/app/useMicFrames';
import { useSingAttempt } from '../../../core/singing/app/useSingAttempt';
import { useI18n } from '../../../core/i18n';
import { directionLabel as nameDirection, intervalName } from '../../../core/i18n/labels';
import type { AttemptResult } from '../../../core/singing/logic/attempt';
import type { LevelSuggestion } from '../../../core/intervals/logic/mastery';
import { isMicFailure, micMessage, type MicStatus } from '../../../core/singing/logic/mic';
import type { Aid, RoundProgress } from '../../../core/intervals/logic/score';
import type { SessionTotals } from '../../../core/intervals/logic/session';
import type { Settings } from '../../../core/settings/logic/settings';
import { passingScale } from '../../../core/intervals/logic/scale';
import { effectiveTolerance, singJudge } from '../../../core/singing/logic/singing';
import { sungInterval } from '../logic/sungInterval';
import ActionButton from '../../../core/ui/components/ActionButton';
import ExerciseColumns from '../../../core/ui/components/ExerciseColumns';
import ExerciseTopRow from '../../../core/ui/components/ExerciseTopRow';
import { ArrowDownIcon, ArrowUpIcon, SpeakerIcon, StackIcon } from '../../../core/ui/components/icons';
import { exerciseShortcuts } from './exerciseShortcuts';
import KeyboardCard from './KeyboardCard';
import PianoStrip from './PianoStrip';
import SingLiveStatus from '../../../core/singing/components/SingLiveStatus';
import RecordBar from '../../../core/singing/components/RecordBar';
import SingAids, { AidCost } from '../../../core/singing/components/SingAids';
import { Stars } from '../../../core/singing/components/SingFeedback';
import SingOutcome from '../../../core/singing/components/SingOutcome';
import SingTask from '../../../core/singing/components/SingTask';
import SuggestionBanner from '../../../core/ui/components/SuggestionBanner';
import { useCentsText } from '../../../core/singing/components/useCentsText';
import { useVoiceMeters } from '../../../core/singing/components/useVoiceMeters';
import VoiceCard, { MicProblem, voiceSideClass } from '../../../core/singing/components/VoiceCard';
import { availablePoints } from '../../../core/intervals/logic/score';

interface SingExerciseProps {
  round: Round;
  settings: Settings;
  playing: boolean;
  lit: readonly number[];
  audioError: boolean;
  stats: SessionTotals;
  /** Where the set is, or null in an open session. */
  set: { question: number; total: number } | null;
  unscored: boolean;
  /** Attempts, hints and points of the current round. */
  progress: RoundProgress;
  suggestion: LevelSuggestion | null;
  mic: { status: MicStatus; start: () => Promise<boolean> };
  /** Registers the function that receives the pitches detected by the microphone (null to detach it). */
  registerFrameHandler: RegisterFrameHandler;
  /** Replays the start note (does not count as a hint). */
  onPlayReference: () => void;
  /** Hint used: passing scale, live guide or target note. */
  onAid: (aid: Aid) => void;
  /** Plays the displayed sung note followed by the target. */
  onCompare: (sungMidi: number) => void;
  /** Starts recording an attempt: playback must be stopped. */
  onRecordStart: () => void;
  /** Outcome of an attempt in which at least one note was heard. */
  onAttempt: (hit: boolean, result: AttemptResult) => void;
  /** Goes on by ear when the microphone cannot be used. */
  onListen: () => void;
  onNext: () => void;
  onHome: () => void;
  onAcceptSuggestion: () => void;
  onDismissSuggestion: () => void;
}

/**
 * A singing round. Each one focuses the start note; R toggles recording when available and N advances.
 *
 * - The task card (start note and interval), the voice's card (`VoiceCard`: live guide or volume ring), the hints with the
 *   stars still in reach, and the controls (`RecordBar`).
 * - Hints: Guide and Target are on or off for the round. The guide is free when the setting keeps it always on.
 * - After an attempt: `SingOutcome`, the notes on the keyboard and "Hear yours, then the right one" (a hint until the round
 *   is won). A miss keeps the hints and the controls; a win leaves Try again and Next.
 * - Without a microphone: why, and the ways on.
 * The attempt logic is `useSingAttempt`, the per-frame meters `useVoiceMeters` (refs only, no render per audio frame).
 */
export default function SingExercise({
  round,
  settings,
  set,
  unscored,
  playing,
  lit,
  audioError,
  stats,
  progress,
  suggestion,
  mic,
  registerFrameHandler,
  onPlayReference,
  onAid,
  onCompare,
  onRecordStart,
  onAttempt,
  onListen,
  onNext,
  onHome,
  onAcceptSuggestion,
  onDismissSuggestion,
}: SingExerciseProps) {
  const { t, noteName } = useI18n();
  const centsText = useCentsText();
  const { question } = round;
  const tolerance = effectiveTolerance(settings.tolerance, settings.singLevel);
  const judge = singJudge(settings.singLevel);
  const offerScale = passingScale(question.intervalId, question.startMidi, question.endMidi) !== null;
  /** Guide and Target as chosen in this round; a new round starts from the setting, and without the target. */
  const [choice, setChoice] = useState<{ round: number; guide?: boolean; target?: boolean }>({ round: round.id });
  const chosen = choice.round === round.id ? choice : { round: round.id };
  const referenceRef = useRef<HTMLButtonElement>(null);
  const canRecord = mic.status !== 'requesting' && mic.status !== 'unsupported';
  const resolved = progress.points !== null;
  const guide = chosen.guide ?? settings.singGuide;
  const target = chosen.target ?? false;

  const { ringRef, voiceRingRef, holdRingRef, dotRef, liveRef, trailRef, statusRef, update, reset } = useVoiceMeters({
    targetMidi: question.endMidi,
    tolerance,
    guide,
    judge,
  });
  const attempt = useSingAttempt({
    roundId: round.id,
    targetMidi: question.endMidi,
    tolerance,
    judgeOptions: judge === 'exact' ? { judge, startMidi: question.startMidi } : { judge },
    mic,
    onRecordStart,
    onAttempt,
    onFrame: update,
    onReset: reset,
  });
  const { recording, finished, result } = attempt;
  useFrameHandler(registerFrameHandler, attempt.handleFrame);

  useEffect(() => {
    referenceRef.current?.focus();
  }, [round.id]);

  const toggle = () => void attempt.toggle();
  const onKeyDown = exerciseShortcuts({ replay: canRecord ? toggle : undefined, next: onNext });

  function toggleGuide(): void {
    setChoice({ ...chosen, guide: !guide });
    if (guide) return;
    // The lane replaces the previous result at once, ready for the next attempt.
    attempt.clearResult();
    if (!settings.singGuide) onAid('guide');
  }

  function toggleTarget(): void {
    setChoice({ ...chosen, target: !target });
    if (!target) onAid('target');
  }

  const unison = question.startMidi === question.endMidi;
  const up = question.direction === 'ascending';
  const directionLabel = t(unison ? 'sing.same' : up ? 'sing.up' : 'sing.down');
  const referenceLabel = t('sing.listen');
  const resultTitle = result ? t(`sing.${result.grade}`) : t('sing.noVoice');
  let resultDetail = '';
  if (result && !result.hit) {
    if (result.placement !== 'ok') {
      resultDetail = t(`sing.${result.placement}`);
    } else {
      const sung = sungInterval(result.note.midi, question.startMidi, tolerance);
      if (sung) {
        const name = intervalName(t, sung.intervalId);
        const direction = sung.direction;
        resultDetail = judge === 'exact' && !unison && direction && direction !== question.direction
          ? t('sing.sungDirection', { name, direction: nameDirection(t, direction) })
          : t('sing.sung', { name });
      }
    }
  }
  const outcome = finished && !recording ? result : null;
  const micFailed = isMicFailure(mic.status) && !resolved && !recording;
  const micNotice = micMessage(mic.status);
  const title = (
    <>
      <span role="img" aria-label={directionLabel} className="shrink-0">
        {unison ? <StackIcon /> : up ? <ArrowUpIcon /> : <ArrowDownIcon />}
      </span>
      {intervalName(t, question.intervalId)}
    </>
  );
  const strip = lit.length > 0 && <PianoStrip start={question.startMidi} also={[question.endMidi]} lit={lit} boxed className="h-24 max-w-xs px-4 short-landscape:h-20" />;
  const aids = (
    <>
      <SingAids offerScale={offerScale} guide={guide} target={target} disabled={recording} onScale={() => onAid('scale')} onGuide={toggleGuide} onTarget={toggleTarget} />
      {!outcome && (
        <div className="flex items-center justify-center gap-2.5">
          <Stars value={availablePoints(progress)} earned={resolved} className="text-xl" />
          <AidCost progress={progress} />
        </div>
      )}
    </>
  );

  return (
    <section onKeyDown={onKeyDown} aria-labelledby="sing-title" className={`flex flex-1 flex-col ${suggestion ? '[--offer:3.75rem]' : ''}`}>
      <ExerciseTopRow palette={settings.palette} onHome={onHome} onSkip={onNext} shortcut set={set} unscored={unscored} score={stats} stars />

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
        even
        top={
          <>
            {outcome ? (
              <SingOutcome progress={progress} hit={outcome.hit} title={resultTitle} task={<h2 id="sing-title" className="flex items-center gap-1.5">{title}</h2>}>
                {resultDetail && <p>{resultDetail}</p>}
                {outcome.placement === 'ok' && <p>{centsText(outcome.errorCents, noteName(question.endMidi))}</p>}
              </SingOutcome>
            ) : (
              <SingTask
                titleId="sing-title"
                buttonRef={referenceRef}
                note={noteName(question.startMidi)}
                label={referenceLabel}
                playing={playing}
                disabled={recording}
                onPlay={onPlayReference}
                prompt={t('sing.prompt')}
              >
                {title}
              </SingTask>
            )}
            {outcome && resolved && <h2 id="sing-title" className="sr-only">{title}</h2>}
            {audioError && (
              <p role="alert" className="text-center text-sm text-danger">
                {t('exercise.audioError', { label: referenceLabel })}
              </p>
            )}
            <SingLiveStatus
              micStatus={mic.status}
              recording={recording}
              noVoice={attempt.noVoice}
              result={finished ? [resultTitle, resultDetail].filter(Boolean).join(' ') : ''}
              guideRef={liveRef}
              resultStatus={Boolean(result && result.placement !== 'ok')}
            />
          </>
        }
        sideClassName={outcome ? 'lg:self-center' : micFailed ? 'flex flex-col items-center gap-4' : voiceSideClass}
        side={
          outcome ? (
            <div className="flex flex-col gap-3 short-landscape:gap-2">
              <KeyboardCard start={question.startMidi} target={question.endMidi} sung={outcome.displayMidi} lit={lit} />
              <ActionButton icon={<SpeakerIcon />} onClick={() => onCompare(outcome.displayMidi)}>{t('sing.compareLabel')}</ActionButton>
            </div>
          ) : micFailed ? (
            <>
              {micNotice && <MicProblem message={t(micNotice.key)} alert={mic.status === 'denied' || mic.status === 'unsupported'} />}
              {strip}
            </>
          ) : (
            <VoiceCard
              guide={guide}
              recording={recording}
              tolerance={tolerance}
              target={target ? noteName(question.endMidi) : null}
              dotRef={dotRef}
              trailRef={trailRef}
              voiceRingRef={voiceRingRef}
              statusRef={statusRef}
              notice={micNotice ? t(micNotice.key) : attempt.noVoice ? t('sing.quiet') : finished ? t('sing.noVoice') : null}
              rest={t('sing.task')}
            >
              {strip}
            </VoiceCard>
          )
        }
        bottom={
          <>
            {!micFailed && !(outcome && resolved) && aids}
            <RecordBar
              shortcuts
              micFailed={micFailed}
              canRetry={mic.status !== 'unsupported'}
              resolved={resolved}
              recording={recording}
              canRecord={canRecord}
              ringRef={ringRef}
              holdRingRef={holdRingRef}
              onReplay={onPlayReference}
              onAnswer={() => onAid('target')}
              onListen={onListen}
              onToggle={toggle}
              onNext={onNext}
            />
          </>
        }
      />
    </section>
  );
}
