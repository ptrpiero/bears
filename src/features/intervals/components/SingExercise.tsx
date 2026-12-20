import PianoStrip from './PianoStrip';
import { useEffect, useRef, useState } from 'react';
import type { Round } from '../app/round';
import { useFrameHandler, type RegisterFrameHandler } from '../../../core/singing/app/useMicFrames';
import { useSingAttempt } from '../../../core/singing/app/useSingAttempt';
import { useI18n } from '../../../core/i18n';
import { directionLabel as nameDirection, intervalName } from '../../../core/i18n/labels';
import type { AttemptResult } from '../../../core/singing/logic/attempt';
import type { LevelSuggestion } from '../../../core/intervals/logic/mastery';
import { isMicFailure, micMessage, type MicStatus } from '../../../core/singing/logic/mic';
import { availablePoints, type RoundProgress } from '../../../core/intervals/logic/score';
import type { SessionTotals } from '../../../core/intervals/logic/session';
import type { Settings } from '../../../core/settings/logic/settings';
import { passingScale } from '../../../core/intervals/logic/scale';
import { effectiveTolerance, singJudge } from '../../../core/singing/logic/singing';
import { sungInterval } from '../logic/sungInterval';
import { ArrowDownIcon, ArrowUpIcon, SpeakerIcon, StackIcon } from '../../../core/ui/components/icons';
import { exerciseShortcuts } from './exerciseShortcuts';
import SingLiveStatus from '../../../core/singing/components/SingLiveStatus';
import RecordBar from '../../../core/singing/components/RecordBar';
import SessionBar from '../../../core/ui/components/SessionBar';
import SingAids, { AidCost } from '../../../core/singing/components/SingAids';
import type { Aid } from '../../../core/intervals/logic/score';
import { GuideLane, Stars, VoiceRing } from '../../../core/singing/components/SingFeedback';
import SingResult from './SingResult';
import SuggestionBanner from '../../../core/ui/components/SuggestionBanner';
import { useVoiceMeters } from '../../../core/singing/components/useVoiceMeters';
import Waveform from '../../../core/ui/components/Waveform';

interface SingExerciseProps {
  round: Round;
  settings: Settings;
  playing: boolean;
  lit: readonly number[];
  audioError: boolean;
  stats: SessionTotals;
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
 * Each round focuses the start note. R toggles recording when available and N advances.
 * A singing round: the interval and its start note, the hints, the live guide or voice ring while
 * recording, the outcome of the last attempt and the record bar. In short landscape the right
 * column shares its height between the meter or result and the controls. The attempt logic is
 * `useSingAttempt`, the per-frame meters `useVoiceMeters` (refs only, no render per audio frame).
 */
export default function SingExercise({
  round,
  settings,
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
  const { t } = useI18n();
  const { question } = round;
  const tolerance = effectiveTolerance(settings.tolerance, settings.singLevel);
  const judge = singJudge(settings.singLevel);
  const offerScale = passingScale(question.intervalId, question.startMidi, question.endMidi) !== null;
  const [guideId, setGuideId] = useState(-1);
  const referenceRef = useRef<HTMLButtonElement>(null);
  const canRecord = mic.status !== 'requesting' && mic.status !== 'unsupported';
  const resolved = progress.points !== null;
  const guide = settings.singGuide || guideId === round.id;

  const { ringRef, voiceRingRef, holdRingRef, dotRef, liveRef, update, reset } = useVoiceMeters({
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

  function takeAid(aid: Aid): void {
    if (aid === 'guide') {
      // The lane replaces the previous result at once, ready for the next attempt.
      setGuideId(round.id);
      attempt.clearResult();
    }
    onAid(aid);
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
  const showLane = guide && (recording || !finished);

  return (
    <section onKeyDown={onKeyDown} aria-labelledby="sing-title" className="flex flex-1 flex-col gap-3 py-3 lg:gap-6 lg:py-6 short-landscape:gap-2 short-landscape:py-2">
      <SessionBar stats={stats} stars onHome={onHome} />

      {suggestion !== null && (
        <SuggestionBanner
          beside
          key={`${suggestion.kind}${suggestion.level}`}
          suggestion={suggestion}
          message={t(suggestion.kind === 'up' ? 'exercise.levelUp' : 'exercise.suggestion', { n: suggestion.level })}
          onAccept={onAcceptSuggestion}
          onDismiss={onDismissSuggestion}
        />
      )}

      <div className="flex flex-1 flex-col gap-3 lg:my-auto lg:grid lg:flex-none lg:grid-cols-[5fr_6fr] lg:items-start lg:gap-10 short-landscape:grid short-landscape:grid-cols-2 short-landscape:gap-x-4">
        <div className="flex flex-col gap-3 rounded-3xl border border-line bg-surface px-5 py-4 lg:sticky lg:top-6 lg:min-h-[26rem] lg:items-center lg:justify-center lg:gap-8 lg:py-10 lg:text-center short-landscape:self-start short-landscape:gap-2 short-landscape:px-3 short-landscape:py-3">
          <div className="flex items-center justify-between gap-4 short-landscape:gap-1 lg:flex-col lg:gap-8">
            <div className="flex min-w-0 flex-col gap-1 short-landscape:gap-0 lg:items-center lg:gap-3">
              <h2
                id="sing-title"
                className="flex min-w-0 items-center gap-3 font-display text-2xl leading-tight font-bold text-balance max-[360px]:text-xl short-landscape:text-xl short-landscape:gap-1 lg:flex-col lg:gap-4 lg:text-4xl"
              >
                <span
                  role="img"
                  aria-label={directionLabel}
                  className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft text-2xl text-accent-text lg:size-16 lg:text-4xl"
                >
                  {unison ? <StackIcon /> : up ? <ArrowUpIcon /> : <ArrowDownIcon />}
                </span>
                {intervalName(t, question.intervalId)}
              </h2>
              <p className="text-sm font-semibold text-muted short-landscape:text-xs short-landscape:leading-4 lg:text-base">{t('sing.task')}</p>
            </div>

            <button
              ref={referenceRef}
              type="button"
              onClick={onPlayReference}
              disabled={recording}
              aria-label={playing ? t('exercise.playing', { label: referenceLabel }) : referenceLabel}
              className="group flex shrink-0 rounded-full p-1 disabled:opacity-40"
            >
              <span
                className={`grid size-16 place-items-center rounded-full border-2 transition group-active:scale-95 max-[360px]:size-14 short-landscape:size-14 lg:size-28 ${
                  playing
                    ? 'border-transparent bg-brand text-accent-ink shadow-lg shadow-accent/30'
                    : 'border-accent/50 bg-accent-soft text-accent-text group-hover:border-accent'
                }`}
              >
                {playing ? <Waveform /> : <SpeakerIcon className="text-2xl lg:text-5xl" />}
              </span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-line pt-3 short-landscape:pt-2 short-landscape:gap-1 lg:w-full lg:max-w-xs lg:flex-col lg:gap-5 lg:border-t-0 lg:pt-0">
            <div className="flex flex-col lg:items-center">
              <Stars value={availablePoints(progress)} earned={resolved} className="text-2xl lg:text-3xl" />
              <AidCost progress={progress} />
            </div>
            <SingAids offerScale={offerScale} offerGuide={!settings.singGuide} guide={guide} disabled={recording} onAid={takeAid} />
          </div>

          {audioError && (
            <p role="alert" className="w-full text-sm text-danger">
              {t('exercise.audioError', { label: referenceLabel })}
            </p>
          )}
        </div>

        <div className="relative flex flex-1 flex-col gap-3 lg:gap-4 short-landscape:gap-2">
          {!finished && lit.length > 0 && (
            <PianoStrip
              start={question.startMidi}
              lit={lit}
              className={`absolute inset-x-0 top-1/4 z-10 mx-auto h-14 max-w-xs [@media(max-height:26rem)]:hidden ${
                // The ways on take this space on a short phone.
                isMicFailure(mic.status) ? 'short-portrait:hidden' : ''
              }`}
            />
          )}
          {showLane && (
            <div className="flex max-h-96 flex-1 justify-center py-1 short-landscape:py-0 lg:h-80 lg:flex-none">
              <GuideLane tolerance={tolerance} dotRef={dotRef} active={recording} />
            </div>
          )}

          {recording && !guide && (
            <div className="flex flex-1 items-center justify-center lg:h-80 lg:flex-none">
              <VoiceRing ringRef={voiceRingRef} />
            </div>
          )}

          {!recording && finished && (
            <SingResult
              lit={lit}
              hasOffer={suggestion !== null}
              result={result}
              title={resultTitle}
              detail={resultDetail}
              startMidi={question.startMidi}
              targetMidi={question.endMidi}
              tolerance={tolerance}
              onCompare={onCompare}
            />
          )}

          <SingLiveStatus
            micStatus={mic.status}
            recording={recording}
            noVoice={attempt.noVoice}
            result={finished ? [resultTitle, resultDetail].filter(Boolean).join(' ') : ''}
            guideRef={liveRef}
            resultStatus={Boolean(result && result.placement !== 'ok')}
          />

          <RecordBar
            notice={micMessage(mic.status)}
            noVoice={attempt.noVoice}
            resolved={resolved}
            recording={recording}
            canRecord={canRecord}
            shortcuts
            compactResult={Boolean(resultDetail)}
            ringRef={ringRef}
            holdRingRef={holdRingRef}
            recovery={{ onListen, onHear: () => onAid('target') }}
            onToggle={toggle}
            onNext={onNext}
          />
        </div>
      </div>
    </section>
  );
}
