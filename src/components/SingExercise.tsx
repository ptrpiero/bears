import { useEffect, useId, useRef, useState } from 'react';
import type { PitchResult } from '../audio/pitch';
import type { MicStatus } from '../audio/useMicPitch';
import { useI18n } from '../i18n';
import { intervalName } from '../i18n/labels';
import {
  evaluateAttempt,
  frequencyToSample,
  guideCents,
  guidePosition,
  isAttemptOver,
  NO_VOICE_HINT_MS,
  noteProgress,
  segmentNotes,
  voiceLevel,
  type AttemptResult,
  type Sample,
} from '../logic/attempt';
import type { LevelSuggestion } from '../logic/mastery';
import { availablePoints, type RoundProgress } from '../logic/score';
import type { SessionTotals } from '../logic/session';
import { frequencyToMidi } from '../logic/singing';
import { ANNOUNCE_MS, tuneStatus } from '../logic/tuner';
import type { Settings } from '../storage';
import type { Round } from './Exercise';
import {
  ArrowDownIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  CheckIcon,
  FlagIcon,
  GuideIcon,
  MicIcon,
  PlayIcon,
  SpeakerIcon,
  StackIcon,
  StairsIcon,
  StopIcon,
} from './icons';
import SessionBar from './SessionBar';
import { setHoldRing } from './holdRing';
import { CentsGauge, GuideLane, HoldRing, KeyStrip, Stars, VoiceRing } from './SingFeedback';
import SuggestionBanner from './SuggestionBanner';
import Waveform from './Waveform';

export type FrameHandler = (pitch: PitchResult | null, time: number, level: number) => void;

export type Aid = 'scale' | 'guide' | 'target';

interface SingExerciseProps {
  round: Round;
  settings: Settings;
  playing: boolean;
  audioError: boolean;
  stats: SessionTotals;
  /** Attempts, hints and points of the current round. */
  progress: RoundProgress;
  suggestion: LevelSuggestion | null;
  mic: { status: MicStatus; start: () => Promise<boolean> };
  /** Registers the function that receives the pitches detected by the microphone (null to detach it). */
  registerFrameHandler: (handler: FrameHandler | null) => void;
  /** Replays the start note (does not count as a hint). */
  onPlayReference: () => void;
  /** Hint used: passing scale, live guide or target note. */
  onAid: (aid: Aid) => void;
  /** Plays the sung note (in the target note's octave) and right after it the right one. */
  onCompare: (sungMidi: number) => void;
  /** Starts recording an attempt: playback must be stopped. */
  onRecordStart: () => void;
  /** Outcome of an attempt in which at least one note was heard. */
  onAttempt: (hit: boolean) => void;
  onNext: () => void;
  onHome: () => void;
  onAcceptSuggestion: () => void;
  onDismissSuggestion: () => void;
}

interface Outcome {
  id: number;
  /** null: no note detected. */
  result: AttemptResult | null;
}

/** When recording starts the microphone is ignored for a moment (tail of the sound just stopped). */
const QUIET_AFTER_START_MS = 250;
/** After how much silence the guide dot disappears. */
const DOT_HIDE_MS = 200;
/** Weight of the new reading in the smoothing of the guide dot. */
const DOT_SMOOTHING = 0.45;
/** Vibration when the voice enters the target band (ms); at most one every ANNOUNCE_MS. */
const IN_BAND_VIBRATION_MS = 30;

export default function SingExercise({
  round,
  settings,
  playing,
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
  onNext,
  onHome,
  onAcceptSuggestion,
  onDismissSuggestion,
}: SingExerciseProps) {
  const { t } = useI18n();
  const { question } = round;
  const { tolerance } = settings;
  const [recordingId, setRecordingId] = useState(-1);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [quietId, setQuietId] = useState(-1);
  const [guideId, setGuideId] = useState(-1);
  const recordingRef = useRef(-1);
  const samples = useRef<Sample[]>([]);
  const quietUntil = useRef(0);
  const ring = useRef<HTMLSpanElement>(null);
  const voiceRing = useRef<HTMLSpanElement>(null);
  const holdRing = useRef<SVGSVGElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  const dotState = useRef<{ pos: number | null; lastVoice: number }>({ pos: null, lastVoice: 0 });
  const nextRef = useRef<HTMLButtonElement>(null);
  const referenceRef = useRef<HTMLButtonElement>(null);
  const waiting = !round.played && !settings.autoPlay;
  const voiceLive = useRef<HTMLParagraphElement>(null);
  const cue = useRef({ label: '', at: Number.NEGATIVE_INFINITY, inBand: false, buzzAt: Number.NEGATIVE_INFINITY });
  const compareHint = useId();

  const recording = recordingId === round.id;
  const current = outcome?.id === round.id ? outcome : null;
  const result = current?.result ?? null;
  const resolved = progress.points !== null;
  const guide = settings.singGuide || guideId === round.id;
  const noVoice = recording && quietId === round.id;

  useEffect(() => {
    if (resolved) nextRef.current?.focus();
  }, [resolved]);

  // Without autoplay a new question waits for the start note: its button gets the focus.
  useEffect(() => {
    if (waiting) referenceRef.current?.focus();
  }, [round.id, waiting]);

  function resetMeters(): void {
    if (ring.current) ring.current.style.transform = '';
    if (voiceRing.current) voiceRing.current.style.transform = '';
    setHoldRing(holdRing.current, 0);
    if (dot.current) dot.current.style.opacity = '0';
    dotState.current = { pos: null, lastVoice: 0 };
    cue.current = { label: '', at: Number.NEGATIVE_INFINITY, inBand: false, buzzAt: Number.NEGATIVE_INFINITY };
    if (voiceLive.current) voiceLive.current.textContent = '';
  }

  function finish(items: readonly Sample[]): void {
    if (recordingRef.current !== round.id) return;
    recordingRef.current = -1;
    const evaluated = evaluateAttempt(items, question.endMidi, tolerance);
    setRecordingId(-1);
    setOutcome({ id: round.id, result: evaluated });
    resetMeters();
    // Without a voice there is nothing to evaluate: the attempt does not count.
    if (evaluated) onAttempt(evaluated.hit);
  }

  function moveDot(pitch: PitchResult | null, time: number): void {
    const el = dot.current;
    if (!el) return;
    const state = dotState.current;
    if (!pitch) {
      if (state.pos !== null && time - state.lastVoice > DOT_HIDE_MS) {
        state.pos = null;
        el.style.opacity = '0';
      }
      return;
    }
    const target = guidePosition(frequencyToMidi(pitch.frequency), question.endMidi);
    state.pos = state.pos === null ? target : state.pos + DOT_SMOOTHING * (target - state.pos);
    state.lastVoice = time;
    el.style.top = `${(1 - state.pos) * 100}%`;
    el.style.opacity = '1';
  }

  /**
   * The guide without sight: where the voice is against the target band, announced politely on a
   * change and at most every ANNOUNCE_MS, plus a short vibration when the voice enters the band.
   * Read from the smoothed dot, so it says what the lane shows.
   */
  function describeVoice(time: number): void {
    const { pos, lastVoice } = dotState.current;
    if (pos === null || lastVoice !== time) return;
    const status = tuneStatus(guideCents(pos), tolerance);
    const state = cue.current;
    const inBand = status === 'in';
    if (inBand && !state.inBand && time - state.buzzAt >= ANNOUNCE_MS) {
      state.buzzAt = time;
      navigator.vibrate?.(IN_BAND_VIBRATION_MS);
    }
    state.inBand = inBand;
    const label = t(inBand ? 'sing.inTune' : status === 'flat' ? 'sing.higher' : 'sing.lower');
    if (voiceLive.current && label !== state.label && time - state.at >= ANNOUNCE_MS) {
      state.label = label;
      state.at = time;
      voiceLive.current.textContent = label;
    }
  }

  function handleFrame(pitch: PitchResult | null, time: number, level: number): void {
    if (recordingRef.current !== round.id || time < quietUntil.current) return;
    const items = samples.current;
    items.push(frequencyToSample(time, pitch ? pitch.frequency : null));
    // The ring follows the volume and updates without re-rendering.
    const volume = voiceLevel(level);
    if (ring.current) ring.current.style.transform = `scale(${1 + 0.5 * volume})`;
    if (voiceRing.current) voiceRing.current.style.transform = `scale(${1 + 0.6 * volume})`;
    // How long the note has been held, whatever its pitch: the ring gives nothing away.
    setHoldRing(holdRing.current, noteProgress(items, time));
    moveDot(pitch, time);
    if (guide) describeVoice(time);
    const first = items[0];
    if (first && time - first.time >= NO_VOICE_HINT_MS && quietId !== round.id && segmentNotes(items).length === 0) {
      setQuietId(round.id);
    }
    if (isAttemptOver(items, time, question.endMidi, tolerance)) finish(items);
  }

  useEffect(() => {
    registerFrameHandler(handleFrame);
    return () => registerFrameHandler(null);
  });

  // The microphone stopped during a recording (app in the background, device lost): no more frames
  // will come, so the attempt is dropped without evaluating it and does not cost an attempt.
  const micStatus = mic.status;
  useEffect(() => {
    if (micStatus === 'listening' || recordingRef.current === -1) return;
    recordingRef.current = -1;
    samples.current = [];
    setRecordingId(-1);
    resetMeters();
  }, [micStatus]);

  async function toggleRecording(): Promise<void> {
    if (recording) {
      finish(samples.current);
      return;
    }
    if (mic.status !== 'listening' && !(await mic.start())) return;
    onRecordStart();
    samples.current = [];
    quietUntil.current = performance.now() + QUIET_AFTER_START_MS;
    recordingRef.current = round.id;
    resetMeters();
    setRecordingId(round.id);
    setQuietId(-1);
    setOutcome(null);
    navigator.vibrate?.(25);
  }

  function takeAid(aid: Aid): void {
    if (aid === 'guide') {
      // The lane replaces the previous result at once, ready for the next attempt.
      setGuideId(round.id);
      setOutcome(null);
    }
    onAid(aid);
  }

  const unison = question.startMidi === question.endMidi;
  const up = question.direction === 'ascending';
  const directionLabel = t(unison ? 'sing.same' : up ? 'sing.up' : 'sing.down');
  const referenceLabel = t('sing.listen');
  const micMessage =
    mic.status === 'requesting'
      ? 'sing.micRequesting'
      : mic.status === 'denied'
        ? 'sing.micDenied'
        : mic.status === 'unsupported'
          ? 'sing.micUnsupported'
          : mic.status === 'error'
            ? 'sing.micError'
            : null;
  const resultTitle = result ? t(`sing.${result.grade}`) : t('sing.noVoice');
  const showLane = guide && (recording || !current);
  // Icon and a short visible label (touch has no tooltip); the accessible name is the longer form.
  const aidClass =
    'group flex w-13 flex-col items-center gap-1 text-xs leading-none font-semibold text-muted disabled:opacity-40';
  const aidIconClass = (active = false) =>
    `grid size-11 place-items-center rounded-full border text-xl transition-colors ${
      active
        ? 'border-accent-strong bg-accent-soft text-accent-text'
        : 'border-line bg-surface text-accent-text group-enabled:group-hover:border-accent'
    }`;

  return (
    <section aria-labelledby="sing-title" className="flex flex-1 flex-col gap-3 py-3 lg:gap-6 lg:py-6">
      <SessionBar stats={stats} stars onHome={onHome} />

      {suggestion !== null && (
        <SuggestionBanner
          key={`${suggestion.kind}${suggestion.level}`}
          suggestion={suggestion}
          message={t(suggestion.kind === 'up' ? 'exercise.levelUp' : 'exercise.suggestion', { n: suggestion.level })}
          onAccept={onAcceptSuggestion}
          onDismiss={onDismissSuggestion}
        />
      )}

      <div className="flex flex-1 flex-col gap-3 lg:my-auto lg:grid lg:flex-none lg:grid-cols-[5fr_6fr] lg:items-start lg:gap-10 short-landscape:grid short-landscape:grid-cols-2 short-landscape:items-start short-landscape:gap-4">
        <div className="flex flex-col gap-3 rounded-3xl border border-line bg-surface px-5 py-4 lg:sticky lg:top-6 lg:min-h-[26rem] lg:items-center lg:justify-center lg:gap-8 lg:py-10 lg:text-center">
          <div className="flex items-center justify-between gap-4 lg:flex-col lg:gap-8">
            <h2
              id="sing-title"
              className="flex min-w-0 items-center gap-3 font-display text-2xl leading-tight font-bold text-balance max-[360px]:text-xl lg:flex-col lg:gap-4 lg:text-4xl"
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

            <button
              ref={referenceRef}
              type="button"
              onClick={onPlayReference}
              disabled={recording}
              aria-label={playing ? t('exercise.playing', { label: referenceLabel }) : referenceLabel}
              className="group flex shrink-0 rounded-full p-1 disabled:opacity-40"
            >
              <span
                className={`grid size-16 place-items-center rounded-full border-2 transition group-active:scale-95 max-[360px]:size-14 lg:size-28 ${
                  playing
                    ? 'border-transparent bg-brand text-accent-ink shadow-lg shadow-accent/30'
                    : 'border-accent/50 bg-accent-soft text-accent-text group-hover:border-accent'
                }`}
              >
                {playing ? <Waveform /> : <SpeakerIcon className="text-2xl lg:text-5xl" />}
              </span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-line pt-3 lg:w-full lg:max-w-xs lg:flex-col lg:gap-5 lg:border-t-0 lg:pt-0">
            <Stars value={availablePoints(progress)} earned={resolved} className="text-2xl lg:text-3xl" />
            <div role="group" aria-label={t('sing.aids')} className="flex gap-1">
              <button
                type="button"
                onClick={() => takeAid('scale')}
                disabled={recording}
                aria-label={t('sing.aidScale')}
                className={aidClass}
              >
                <span className={aidIconClass()}>
                  <StairsIcon />
                </span>
                {t('sing.aidScaleShort')}
              </button>
              {!settings.singGuide && (
                <button
                  type="button"
                  onClick={() => takeAid('guide')}
                  disabled={recording || guide}
                  aria-label={t('sing.aidGuide')}
                  aria-pressed={guide}
                  className={aidClass}
                >
                  <span className={aidIconClass(guide)}>
                    <GuideIcon />
                  </span>
                  {t('sing.aidGuideShort')}
                </button>
              )}
              <button
                type="button"
                onClick={() => takeAid('target')}
                disabled={recording}
                aria-label={t('sing.aidTarget')}
                className={aidClass}
              >
                <span className={aidIconClass()}>
                  <FlagIcon />
                </span>
                {t('sing.aidTargetShort')}
              </button>
            </div>
          </div>

          {audioError && (
            <p role="alert" className="w-full text-sm text-danger">
              {t('exercise.audioError', { label: referenceLabel })}
            </p>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-3 lg:gap-4">
          {showLane && (
            <div className="flex max-h-96 flex-1 justify-center py-1 lg:h-80 lg:flex-none">
              <GuideLane tolerance={tolerance} dotRef={dot} active={recording} />
            </div>
          )}

          {recording && !guide && (
            <div className="flex flex-1 items-center justify-center lg:h-80 lg:flex-none">
              <VoiceRing ringRef={voiceRing} />
            </div>
          )}

          {!recording && current && (
            <div
              className={`flex flex-1 animate-rise flex-col items-center justify-center gap-4 rounded-3xl border border-line bg-surface p-5 motion-reduce:animate-none lg:min-h-64 lg:flex-none short-landscape:gap-2 short-landscape:p-3 ${
                // Short landscape: Compare beside the title, so the card clears the sticky record bar.
                result ? 'short-landscape:grid short-landscape:grid-cols-[1fr_auto] short-landscape:content-center' : ''
              }`}
            >
              {result ? (
                <>
                  <p
                    className={`flex items-center gap-2 font-display text-2xl font-bold ${
                      result.hit ? 'text-success-text' : ''
                    }`}
                  >
                    {result.hit && <CheckIcon aria-hidden="true" />}
                    {resultTitle}
                  </p>
                  <div className="flex w-full flex-col items-center gap-4 short-landscape:col-span-2 short-landscape:gap-2">
                    <CentsGauge errorCents={result.errorCents} tolerance={tolerance} />
                    <KeyStrip start={question.startMidi} target={question.endMidi} sung={result.foldedMidi} />
                  </div>
                  <button
                    type="button"
                    onClick={() => onCompare(result.foldedMidi)}
                    aria-describedby={compareHint}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent-soft px-4 text-sm font-semibold text-accent-text hover:bg-accent/20 short-landscape:col-start-2 short-landscape:row-start-1"
                  >
                    <PlayIcon /> {t('sing.compare')}
                  </button>
                  <span id={compareHint} hidden>
                    {t('sing.compareLabel')}
                  </span>
                </>
              ) : (
                <>
                  <MicIcon className="text-3xl text-muted" />
                  <p className="font-display text-xl font-bold">{resultTitle}</p>
                </>
              )}
            </div>
          )}

          {/* Screen readers: state and result, without values that change all the time. */}
          <p aria-live="polite" className="sr-only">
            {recording ? t('sing.listening') : current ? resultTitle : ''}
          </p>
          {/* Screen readers, guided recording: the voice against the band (written by describeVoice). */}
          <p ref={voiceLive} aria-live="polite" className="sr-only" />

          <div className="sticky bottom-0 -mx-4 mt-auto flex flex-col gap-2 bg-linear-to-t from-bg from-80% to-transparent px-4 pt-4 pb-[max(env(safe-area-inset-bottom),0.75rem)] lg:static lg:mx-0 lg:mt-2 lg:bg-none lg:px-0 lg:pt-2 lg:pb-0">
            {(micMessage || noVoice) && (
              <p
                role="status"
                className={`flex items-center justify-center gap-2 text-center text-sm ${
                  micMessage && mic.status !== 'requesting' ? 'text-danger' : 'text-muted'
                }`}
              >
                {noVoice && <MicIcon />}
                {t(micMessage ?? 'sing.quiet')}
              </p>
            )}

            {resolved && !recording ? (
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => void toggleRecording()}
                  aria-label={t('sing.retry')}
                  title={t('sing.retry')}
                  className="grid size-16 shrink-0 place-items-center rounded-2xl border border-line text-2xl text-accent-text transition-colors hover:border-accent"
                >
                  <MicIcon />
                </button>
                <button
                  ref={nextRef}
                  type="button"
                  onClick={onNext}
                  className="inline-flex min-h-16 flex-1 items-center justify-center gap-2 rounded-2xl bg-brand px-6 font-display text-xl font-bold text-accent-ink shadow-lg shadow-accent/25 transition hover:brightness-110 active:scale-[0.98]"
                >
                  {t('exercise.next')} <ArrowRightIcon />
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                <span aria-hidden="true" />
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => void toggleRecording()}
                    disabled={mic.status === 'requesting' || mic.status === 'unsupported'}
                    aria-label={recording ? t('sing.stop') : t('sing.record')}
                    className="group relative grid size-20 place-items-center rounded-full disabled:opacity-50"
                  >
                    <span
                      ref={ring}
                      aria-hidden="true"
                      className={`absolute inset-0 rounded-full transition-transform duration-100 ${
                        recording ? 'bg-accent/30' : 'bg-transparent'
                      }`}
                    />
                    <span
                      className={`relative grid size-full place-items-center rounded-full text-3xl shadow-lg transition group-active:scale-95 ${
                        recording
                          ? 'bg-surface text-accent-text shadow-accent/20 ring-2 ring-accent-strong'
                          : 'bg-brand text-accent-ink shadow-accent/30 group-hover:brightness-110'
                      }`}
                    >
                      {recording ? <StopIcon /> : <MicIcon />}
                    </span>
                  </button>
                  {recording && <HoldRing ringRef={holdRing} className="absolute -inset-2" />}
                </div>
                <button
                  type="button"
                  onClick={onNext}
                  className="inline-flex min-h-12 items-center justify-center gap-1 justify-self-end rounded-2xl px-3 font-semibold text-muted transition-colors hover:text-ink"
                >
                  {t('sing.skip')} <ArrowRightIcon />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
