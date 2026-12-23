import { useEffect, useRef } from 'react';
import { useFrameHandler, type RegisterFrameHandler } from '../../../core/singing/app/useMicFrames';
import { useSingAttempt } from '../../../core/singing/app/useSingAttempt';
import { DroneIcon } from '../../../core/ui/components/icons';
import ExerciseColumns from '../../../core/ui/components/ExerciseColumns';
import ExerciseTopRow from '../../../core/ui/components/ExerciseTopRow';
import { cardClass } from '../../../core/ui/components/styles';
import SingLiveStatus from '../../../core/singing/components/SingLiveStatus';
import RecordBar from '../../../core/singing/components/RecordBar';
import { AidButton, AidCost } from '../../../core/singing/components/SingAids';
import SuggestionBanner from '../../../core/ui/components/SuggestionBanner';
import { CentsGauge, Stars } from '../../../core/singing/components/SingFeedback';
import SingOutcome from '../../../core/singing/components/SingOutcome';
import SingTask from '../../../core/singing/components/SingTask';
import { useCentsText } from '../../../core/singing/components/useCentsText';
import { useVoiceMeters } from '../../../core/singing/components/useVoiceMeters';
import VoiceCard, { MicProblem, voiceSideClass } from '../../../core/singing/components/VoiceCard';
import { useI18n } from '../../../core/i18n';
import { effectiveTolerance } from '../../../core/singing/logic/singing';
import { isMicFailure, micMessage, type MicStatus } from '../../../core/singing/logic/mic';
import { availablePoints, type RoundProgress } from '../../../core/singing/logic/points';
import type { Settings } from '../../../core/settings/logic/settings';
import type { FunctionalRound } from '../app/round';
import type { FunctionalSingTotals } from '../app/useFunctionalSing';
import type { DegreeId } from '../logic/degrees';
import { FUNCTIONAL_LEVELS, isFunctionalLevel } from '../logic/levels';
import type { FunctionalSuggestion } from '../logic/mastery';
import { sungOtherDegree } from '../logic/sing';
import type { Sounding, TimelinePart } from '../logic/timeline';
import DegreeMap from './DegreeMap';
import { ResolutionButton } from './ResolutionButton';
import { Spoken } from './Spoken';
import { useDegreeSymbol, useSpokenDegree } from './useDegreeName';

interface FunctionalSingExerciseProps {
  round: FunctionalRound;
  level: number;
  /** Whether the degrees are the custom set (#139): the badge then reads "Custom" instead of the level. */
  custom: boolean;
  /** The level's degrees (the slots of the picture of the key). */
  degrees: readonly DegreeId[];
  settings: Pick<Settings, 'tolerance' | 'singGuide' | 'palette'>;
  totals: FunctionalSingTotals;
  /** Attempts, hints and points of the round. */
  progress: RoundProgress;
  playing: TimelinePart | null;
  sounding: Sounding | null;
  audioError: boolean;
  mic: { status: MicStatus; start: () => Promise<boolean> };
  /** Registers the function that receives the microphone's frames (null to detach it). */
  registerFrameHandler: RegisterFrameHandler;
  onCadence: () => void;
  onResolution: () => void;
  /** Plays the tonic drone (a hint). */
  onDrone: () => void;
  /** The next level on offer once the round is hit (Sing mastery), or null. */
  suggestion: FunctionalSuggestion | null;
  onAcceptSuggestion: () => void;
  onDismissSuggestion: () => void;
  /** Goes on by ear when the microphone cannot be used. */
  onListen: () => void;
  /** A recording starts: playback must stop. */
  onRecordStart: () => void;
  /** The recording ended (evaluated, without a voice, or dropped). */
  onRecordEnd: () => void;
  /** An attempt in which a note was heard. */
  onAttempt: (hit: boolean) => void;
  onNext: () => void;
  onHome: () => void;
}

/**
 * The In key sing exercise (phase 4, story #144; layout of issue #293): after the cadence the user sings the degree asked.
 * State and handlers come from `useFunctionalSing` through `App`; the attempt runs in the neutral `useSingAttempt` and the
 * live meters in `useVoiceMeters`, on the same pieces as the interval singing exercise (frames through refs, never state).
 *
 * - The level offer (`SuggestionBanner`, story #145) under the top row once the round is hit and the level is mastered in
 *   Sing.
 * - The task card (`SingTask`): the button with the tonic's name plays the cadence (disabled while recording, so the
 *   microphone never hears it), then the key and "Sing degree 5". The degree itself is never played before the answer.
 * - The voice's card (`VoiceCard`): at rest the picture of the key (`DegreeMap`); while recording the live guide, with the
 *   `singGuide` setting, else the volume ring.
 * - The hint (the tonic drone, story #145), the stars still in reach, and `RecordBar`: Replay is the cadence, Answer the
 *   resolution, a hint until the round is hit.
 * - After an attempt: `SingOutcome` (stars, grade, the degree sung when it is another one, `sungOtherDegree`, or the cents),
 *   `CentsGauge` over the picture of the key and, once hit, the resolution. A polite live region says "Listening" and the
 *   result; a second one, written by the meters, says where the guided voice is.
 * - Focus: the cadence on every new round, Next once the round is hit.
 */
export default function FunctionalSingExercise({
  round,
  level,
  custom,
  degrees,
  settings,
  totals,
  progress,
  playing,
  sounding,
  audioError,
  mic,
  registerFrameHandler,
  onCadence,
  onResolution,
  onDrone,
  suggestion,
  onAcceptSuggestion,
  onDismissSuggestion,
  onListen,
  onRecordStart,
  onRecordEnd,
  onAttempt,
  onNext,
  onHome,
}: FunctionalSingExerciseProps) {
  const { t, keyNote } = useI18n();
  const centsText = useCentsText();
  const symbol = useDegreeSymbol();
  const spokenDegree = useSpokenDegree();
  const { question } = round;
  const { singGuide: guide } = settings;
  const tolerance = effectiveTolerance(settings.tolerance);
  const cadenceRef = useRef<HTMLButtonElement>(null);
  const resolved = progress.points !== null;
  const cadenceLabel = t('functional.cadence');
  const droneLabel = t('functional.drone');
  // An offer that changes the mode names it ("ready for level 7 (Major)?"), as in Listen.
  const offered = isFunctionalLevel(suggestion?.level) ? FUNCTIONAL_LEVELS[suggestion.level] : null;
  const suggestionMessage =
    suggestion === null
      ? ''
      : offered && offered.mode !== question.mode
        ? t('exercise.levelUpMode', { n: suggestion.level, mode: t(`functional.mode.${offered.mode}`) })
        : t('exercise.levelUp', { n: suggestion.level });
  const levelName = custom ? t('level.custom') : t('level.n', { n: level });
  const key = keyNote(question.tonic, question.mode);

  const { ringRef, voiceRingRef, holdRingRef, dotRef, liveRef, trailRef, statusRef, update, reset } = useVoiceMeters({ targetMidi: question.midi, tolerance, guide });
  const attempt = useSingAttempt({
    roundId: round.id,
    targetMidi: question.midi,
    tolerance,
    mic,
    onRecordStart,
    onAttempt,
    onFrame: update,
    onReset: reset,
  });
  const { recording, finished, result } = attempt;
  useFrameHandler(registerFrameHandler, attempt.handleFrame);

  useEffect(() => {
    cadenceRef.current?.focus();
  }, [round.id]);

  // However the recording ends, the hook learns it (it refuses hints while one runs).
  useEffect(() => {
    if (!recording) onRecordEnd();
  }, [recording, onRecordEnd]);

  const resultTitle = result ? t(`sing.${result.grade}`) : t('sing.noVoice');
  const sung = result && !result.hit ? sungOtherDegree(result.foldedMidi, question.tonic, question.degree) : null;
  const resultText = sung ? `${resultTitle} ${t('functional.sung', { degree: spokenDegree(sung) })}` : resultTitle;

  const outcome = finished && !recording ? result : null;
  const micFailed = isMicFailure(mic.status) && !resolved && !recording;
  const micNotice = micMessage(mic.status);
  const title = <Spoken visible={t('functional.sing', { degree: symbol(question.degree) })} spoken={t('functional.sing', { degree: spokenDegree(question.degree) })} />;
  const map = <DegreeMap degrees={degrees} target={question.degree} sounding={sounding?.degree ?? null} large={!finished && !micFailed} />;

  return (
    <section aria-labelledby="functional-sing-title" className="flex flex-1 flex-col">
      <ExerciseTopRow palette={settings.palette} onHome={onHome} onSkip={onNext} score={totals} stars />

      {suggestion !== null && (
        <div className="pb-3 short-landscape:pb-1.5">
          <SuggestionBanner
            key={suggestion.level}
            suggestion={suggestion}
            message={suggestionMessage}
            beside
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
              <SingOutcome
                progress={progress}
                hit={outcome.hit}
                title={resultTitle}
                task={<h2 id="functional-sing-title">{title}</h2>}
              >
                {sung ? (
                  <p><Spoken visible={t('functional.sung', { degree: symbol(sung) })} spoken={t('functional.sung', { degree: spokenDegree(sung) })} /></p>
                ) : (
                  <p><Spoken visible={centsText(outcome.errorCents, symbol(question.degree))} spoken={centsText(outcome.errorCents, spokenDegree(question.degree))} /></p>
                )}
              </SingOutcome>
            ) : (
              <SingTask
                titleId="functional-sing-title"
                buttonRef={cadenceRef}
                note={key.name}
                label={`${cadenceLabel}: ${t(`functional.key.${question.mode}`, { note: key.spoken })}`}
                playing={playing === 'cadence'}
                disabled={recording}
                onPlay={onCadence}
                prompt={<>{t(`functional.key.${question.mode}`, { note: key.name })}<span className="max-lg:sr-only"> · {levelName}</span></>}
              >
                {title}
              </SingTask>
            )}
            {outcome && resolved && <h2 id="functional-sing-title" className="sr-only">{title}</h2>}
            {audioError && (
              <p role="alert" className="text-center text-sm text-danger">
                {t('exercise.audioError', { label: cadenceLabel })}
              </p>
            )}
            <SingLiveStatus
              micStatus={mic.status}
              recording={recording}
              noVoice={attempt.noVoice}
              result={finished ? resultText : ''}
              guideRef={liveRef}
            />
          </>
        }
        sideClassName={outcome ? 'lg:self-center' : micFailed ? 'flex flex-col items-center gap-4' : voiceSideClass}
        side={
          outcome ? (
            <div className="flex flex-col gap-3 short-landscape:gap-2">
              <div className={`${cardClass} flex flex-col items-center gap-4 px-3.5 py-4 short-landscape:gap-3 short-landscape:py-3 lg:p-6`}>
                <CentsGauge errorCents={outcome.errorCents} tolerance={tolerance} />
                {map}
              </div>
              <ResolutionButton question={question} playing={playing === 'resolution'} onClick={onResolution} />
            </div>
          ) : micFailed ? (
            <>
              {micNotice && <MicProblem message={t(micNotice.key)} alert={mic.status === 'denied' || mic.status === 'unsupported'} />}
              {map}
            </>
          ) : (
            <VoiceCard
              guide={guide && recording}
              recording={recording}
              tolerance={tolerance}
              target={null}
              dotRef={dotRef}
              trailRef={trailRef}
              voiceRingRef={voiceRingRef}
              statusRef={statusRef}
              notice={micNotice ? t(micNotice.key) : attempt.noVoice ? t('sing.quiet') : finished ? t('sing.noVoice') : null}
              rest={null}
            >
              <div className="flex w-full justify-center px-3.5 py-3">{map}</div>
            </VoiceCard>
          )
        }
        bottom={
          <>
            {!micFailed && !(outcome && resolved) && (
              <div className="flex items-center gap-3">
                <AidButton
                  label={playing === 'drone' ? t('exercise.playing', { label: droneLabel }) : droneLabel}
                  short={t('functional.droneShort')}
                  icon={<DroneIcon />}
                  active={playing === 'drone'}
                  disabled={recording}
                  onClick={onDrone}
                />
                {!outcome && (
                  <div className="flex flex-1 flex-col items-center gap-1">
                    <Stars value={availablePoints(progress)} earned={resolved} className="text-2xl" />
                    <AidCost progress={progress} />
                  </div>
                )}
              </div>
            )}
            <RecordBar
              micFailed={micFailed}
              canRetry={mic.status !== 'unsupported'}
              resolved={resolved}
              recording={recording}
              canRecord={mic.status !== 'requesting' && mic.status !== 'unsupported'}
              ringRef={ringRef}
              holdRingRef={holdRingRef}
              onReplay={onCadence}
              onAnswer={onResolution}
              onListen={onListen}
              onToggle={() => void attempt.toggle()}
              onNext={onNext}
            />
          </>
        }
      />
    </section>
  );
}
