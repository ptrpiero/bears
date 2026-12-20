import { useEffect, useRef } from 'react';
import { useFrameHandler, type RegisterFrameHandler } from '../../../core/singing/app/useMicFrames';
import { useSingAttempt } from '../../../core/singing/app/useSingAttempt';
import { CadenceIcon, CheckIcon, DroneIcon, MicIcon } from '../../../core/ui/components/icons';
import SingLiveStatus from '../../../core/singing/components/SingLiveStatus';
import RecordBar from '../../../core/singing/components/RecordBar';
import SessionBar from '../../../core/ui/components/SessionBar';
import { AidButton, AidCost } from '../../../core/singing/components/SingAids';
import SuggestionBanner from '../../../core/ui/components/SuggestionBanner';
import { CentsGauge, GuideLane, Stars, VoiceRing } from '../../../core/singing/components/SingFeedback';
import { useVoiceMeters } from '../../../core/singing/components/useVoiceMeters';
import { useI18n } from '../../../core/i18n';
import { effectiveTolerance } from '../../../core/singing/logic/singing';
import type { AttemptResult } from '../../../core/singing/logic/attempt';
import { isMicFailure, micMessage, type MicStatus } from '../../../core/singing/logic/mic';
import { availablePoints, type RoundProgress } from '../../../core/singing/logic/points';
import type { Settings } from '../../../core/settings/logic/settings';
import type { FunctionalRound } from '../app/round';
import type { FunctionalSingTotals } from '../app/useFunctionalSing';
import { degreeSymbol, type DegreeId } from '../logic/degrees';
import { FUNCTIONAL_LEVELS, isFunctionalLevel } from '../logic/levels';
import type { FunctionalSuggestion } from '../logic/mastery';
import type { FunctionalQuestion } from '../logic/question';
import { sungOtherDegree } from '../logic/sing';
import type { Sounding, TimelinePart } from '../logic/timeline';
import DegreeMap from './DegreeMap';
import { PlayButton, ResolutionButton } from './FunctionalExercise';
import { Spoken } from './Spoken';
import { useSpokenDegree } from './useDegreeName';

interface FunctionalSingExerciseProps {
  round: FunctionalRound;
  level: number;
  /** Whether the degrees are the custom set (#139): the badge then reads "Custom" instead of the level. */
  custom: boolean;
  /** The level's degrees (the slots of the picture of the key). */
  degrees: readonly DegreeId[];
  settings: Pick<Settings, 'tolerance' | 'singGuide'>;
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
 * The outcome of the last attempt: its grade, the error against the tolerance (`CentsGauge`), on a miss the degree
 * the voice sang when it is another degree ("You sang 4.", `sungOtherDegree`: not under a miss by a few cents), and the resolution replay (the path home from the degree asked); or,
 * when no note was heard, a note saying so.
 */
function SingDegreeResult({
  result,
  title,
  sung,
  question,
  tolerance,
  playing,
  onResolution,
}: {
  result: AttemptResult | null;
  title: string;
  /** The degree sung, on a miss to another degree (`sungOtherDegree`); null on a hit or a miss that rounds to the target. */
  sung: DegreeId | null;
  question: FunctionalQuestion;
  tolerance: number;
  playing: boolean;
  onResolution: () => void;
}) {
  const { t } = useI18n();
  const spokenDegree = useSpokenDegree();
  if (!result) {
    return (
      <div className="flex flex-1 animate-rise flex-col items-center justify-center gap-3 rounded-3xl border border-line bg-surface p-5 motion-reduce:animate-none">
        <MicIcon className="text-3xl text-muted" />
        <p className="font-display text-xl font-bold">{title}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-1 animate-rise flex-col items-center justify-center gap-4 rounded-3xl border border-line bg-surface p-5 motion-reduce:animate-none lg:min-h-64 lg:flex-none short-landscape:gap-2 short-landscape:p-3">
      <div className="flex w-full max-w-xs items-center justify-between gap-3">
        <div className="min-w-0">
          <p className={`flex items-center gap-2 font-display text-2xl font-bold ${result.hit ? 'text-success-text' : ''}`}>
            {result.hit && <CheckIcon aria-hidden="true" />}
            {title}
          </p>
          {sung && (
            <p className="text-sm text-muted">
              <Spoken visible={t('functional.sung', { degree: degreeSymbol(sung) })} spoken={t('functional.sung', { degree: spokenDegree(sung) })} />
            </p>
          )}
        </div>
        <ResolutionButton question={question} playing={playing} onClick={onResolution} />
      </div>
      <CentsGauge errorCents={result.errorCents} tolerance={tolerance} />
    </div>
  );
}

/**
 * The Degrees sing exercise (phase 4, story #144): after the cadence the user sings the degree asked. State and handlers
 * come from `useFunctionalSing` through `App`; the attempt runs in the neutral `useSingAttempt` and the live meters in
 * `useVoiceMeters`, as in the interval singing exercise (frames through refs, never React state).
 *
 * - The level offer (`SuggestionBanner`, `secondary`, story #145) under the session bar once the round is hit and the
 *   level is mastered in Sing (as in interval singing).
 * - The question card: the level badge (with the mode word in minor), "Sing degree 5" (the ♭ glyph visible, said in
 *   words to screen readers), the Cadence replay (disabled while recording, so the microphone never hears it; no Note
 *   button: the degree is never played before the answer); under them, as in interval singing, the stars still
 *   available (`Stars`, `secondary`) and the hint: the tonic drone (`AidButton`, short label "Tonic", story #145),
 *   disabled while recording for the same reason (a drone under the voice would be what the microphone hears); then
 *   the picture of the key (`DegreeMap`: the degree to sing in `accent`, the resolution steps and the drone's tonic lit
 *   as they sound).
 * - While recording: the live guide lane only with the `singGuide` setting, else the voice ring; the record button's
 *   hold ring (#116) shows how long the note has been held, pitch-neutral.
 * - After an attempt: `SingDegreeResult` (grade, cents, the degree sung on a miss, the resolution replay, which is a hint
 *   until the round is hit). A polite live region says "Listening" and the result; a second one, written by the meters,
 *   says where the guided voice is.
 * - `RecordBar` (sticky at the bottom, so the record button is always in view, short landscape included): the
 *   microphone's status (`micMessage`), record disabled while the permission is pending or without a microphone,
 *   Skip; once the round is hit, Try again and Next, which gets the focus.
 * - Focus: Cadence on every new round. Layout: one column on phones; two in short landscape and on wide screens (the
 *   card on the left, the attempt and the record bar on the right).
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
  const { t } = useI18n();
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
  const levelBadge = question.mode === 'minor' ? t('functional.levelBadge', { mode: t('functional.mode.minor'), level: levelName }) : levelName;

  const { ringRef, voiceRingRef, holdRingRef, dotRef, liveRef, update, reset } = useVoiceMeters({ targetMidi: question.midi, tolerance, guide });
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

  return (
    <section aria-labelledby="functional-sing-title" className="flex flex-1 flex-col gap-3 py-3 lg:gap-6 lg:py-6">
      <SessionBar stats={totals} stars onHome={onHome} />

      {suggestion !== null && (
        <SuggestionBanner
          key={suggestion.level}
          suggestion={suggestion}
          message={suggestionMessage}
          beside
          onAccept={onAcceptSuggestion}
          onDismiss={onDismissSuggestion}
        />
      )}

      <div className="flex flex-1 flex-col gap-3 lg:my-auto lg:grid lg:flex-none lg:grid-cols-[5fr_6fr] lg:items-start lg:gap-10 short-landscape:grid short-landscape:grid-cols-2 short-landscape:items-start short-landscape:gap-4">
        <div className="flex flex-col gap-3 rounded-3xl border border-line bg-surface px-5 py-4 lg:gap-6 lg:py-8 short-landscape:gap-2 short-landscape:py-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 flex-col items-start gap-2">
              <p className="rounded-full bg-surface-2 px-3 py-1 text-xs font-medium text-muted lg:text-sm">{levelBadge}</p>
              <h2 id="functional-sing-title" className="font-display text-2xl leading-tight font-bold text-balance max-[360px]:text-xl lg:text-3xl">
                <Spoken
                  visible={t('functional.sing', { degree: degreeSymbol(question.degree) })}
                  spoken={t('functional.sing', { degree: spokenDegree(question.degree) })}
                />
              </h2>
            </div>
            <PlayButton
              buttonRef={cadenceRef}
              label={cadenceLabel}
              icon={<CadenceIcon />}
              playing={playing === 'cadence'}
              large={false}
              disabled={recording}
              onClick={onCadence}
            />
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-line pt-3 short-landscape:pt-2">
            <div className="flex flex-col">
              <Stars value={availablePoints(progress)} earned={resolved} className="text-2xl lg:text-3xl" />
              <AidCost progress={progress} />
            </div>
            <AidButton
              label={playing === 'drone' ? t('exercise.playing', { label: droneLabel }) : droneLabel}
              short={t('functional.droneShort')}
              icon={<DroneIcon />}
              active={playing === 'drone'}
              disabled={recording}
              onClick={onDrone}
            />
          </div>

          {/* The ways on take this space on a short phone. */}
          <div className={isMicFailure(mic.status) ? 'short-portrait:hidden' : undefined}>
            <DegreeMap degrees={degrees} target={question.degree} sounding={sounding?.degree ?? null} />
          </div>

          {audioError && (
            <p role="alert" className="text-sm text-danger">
              {t('exercise.audioError', { label: cadenceLabel })}
            </p>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-3 lg:gap-4">
          {guide && (recording || !finished) && (
            <div className="flex max-h-96 flex-1 justify-center py-1 lg:h-80 lg:flex-none">
              <GuideLane tolerance={tolerance} dotRef={dotRef} active={recording} />
            </div>
          )}

          {recording && !guide && (
            <div className="flex flex-1 items-center justify-center lg:h-80 lg:flex-none">
              <VoiceRing ringRef={voiceRingRef} />
            </div>
          )}

          {!recording && finished && (
            <SingDegreeResult
              result={result}
              title={resultTitle}
              sung={sung}
              question={question}
              tolerance={tolerance}
              playing={playing === 'resolution'}
              onResolution={onResolution}
            />
          )}

          <SingLiveStatus
            micStatus={mic.status}
            recording={recording}
            noVoice={attempt.noVoice}
            result={finished ? resultText : ''}
            guideRef={liveRef}
          />

          <RecordBar
            notice={micMessage(mic.status)}
            noVoice={attempt.noVoice}
            resolved={resolved}
            recording={recording}
            canRecord={mic.status !== 'requesting' && mic.status !== 'unsupported'}
            ringRef={ringRef}
            holdRingRef={holdRingRef}
            recovery={{ onListen, onHear: onResolution }}
            onToggle={() => void attempt.toggle()}
            onNext={onNext}
          />
        </div>
      </div>
    </section>
  );
}
