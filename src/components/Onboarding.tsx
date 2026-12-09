import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import type { PitchResult } from '../audio/pitch';
import { isMicSupported, useMicPitch, type MicStatus } from '../audio/useMicPitch';
import { useI18n } from '../i18n';
import { noteName } from '../i18n/format';
import { frequencyToMidi } from '../logic/singing';
import {
  EMPTY_HOLD,
  EMPTY_TUNER,
  holdProgress,
  updateHold,
  updateTuner,
  type HoldState,
  type TunerState,
} from '../logic/tuner';
import { toggleVoice, voicesForRange, VOICE_RANGES, VOICES, type Voice } from '../logic/voices';
import { EXPERIENCES, levelsForExperience } from '../logic/levels';
import type { Settings } from '../storage';
import { ArrowLeftIcon, CheckIcon, MicIcon } from './icons';
import { setHoldRing } from './holdRing';
import { HoldRing } from './SingFeedback';

interface OnboardingProps {
  settings: Settings;
  /** Called once, with the choices confirmed so far (empty when skipped at the first step). */
  onDone: (patch: Partial<Settings>) => void;
}

type Step = 'voice' | 'range' | 'level';
type Edge = 'low' | 'high';
type FrameHandler = (pitch: PitchResult | null, time: number) => void;

/** Steps shown in the progress dots; the range check is part of the voice step. */
const PROGRESS: readonly Step[] = ['voice', 'level'];
/** Vibration when the range check captures a held note (ms). */
const CAPTURE_VIBRATION_MS = 30;

const micSupported = isMicSupported();

const cardClass = (active: boolean) =>
  `flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-3 py-3 font-semibold transition-colors ${
    active
      ? 'border-accent-strong bg-accent-soft text-accent-text'
      : 'border-line bg-surface text-ink hover:border-accent/60'
  }`;

/**
 * First-run setup, the same for listening and singing, a few taps at most and skippable at any
 * time: first the voice range (one or more voices, picked, or measured by singing the lowest and
 * highest comfortable note, which chooses every voice that fits: `voicesForRange`; it sets the
 * notes of the singing exercises), then the experience, which sets the starting level of both
 * practices. The microphone is asked for only when the user chooses to measure.
 */
export default function Onboarding({ settings, onDone }: OnboardingProps) {
  const { t } = useI18n();
  const [step, setStep] = useState<Step>('voice');
  const [voices, setVoices] = useState<Voice[]>(settings.voices);
  const [measured, setMeasured] = useState<readonly Voice[]>([]);
  // The microphone lives here so it can be started inside the tap on "Measure" (user gesture).
  const frameHandler = useRef<FrameHandler | null>(null);
  const mic = useMicPitch((pitch, time) => frameHandler.current?.(pitch, time));
  const registerFrameHandler = useCallback((handler: FrameHandler | null) => {
    frameHandler.current = handler;
  }, []);

  // The tapped button disappears with its step: move the focus to the new step's title.
  const titleRef = useRef<HTMLHeadingElement>(null);
  const firstStep = useRef(true);
  useEffect(() => {
    if (firstStep.current) {
      firstStep.current = false;
      return;
    }
    titleRef.current?.focus();
  }, [step]);

  function goTo(next: Step): void {
    if (next !== 'range') mic.stop();
    setStep(next);
  }

  function finish(patch: Partial<Settings>): void {
    mic.stop();
    onDone(patch);
  }

  // The voices count as chosen once confirmed with "Next": skipping later keeps them.
  const confirmed: Partial<Settings> = step === 'level' ? { voices } : {};
  const progress = PROGRESS.indexOf(step === 'range' ? 'voice' : step);

  return (
    <section
      aria-labelledby="onboarding-title"
      className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 py-4 motion-safe:animate-rise short-landscape:max-w-2xl short-landscape:gap-1 short-landscape:py-1"
    >
      <div className="grid min-h-11 grid-cols-[1fr_auto_1fr] items-center">
        {step !== 'voice' ? (
          <button
            type="button"
            onClick={() => goTo('voice')}
            aria-label={t('onboarding.back')}
            className="grid size-11 place-items-center rounded-full text-xl text-muted hover:bg-surface-2 hover:text-ink"
          >
            <ArrowLeftIcon />
          </button>
        ) : (
          <span />
        )}
        <span
          className="flex items-center gap-2"
          role="img"
          aria-label={t('onboarding.progress', { n: progress + 1, total: PROGRESS.length })}
        >
          {PROGRESS.map((s, i) => (
            <span
              key={s}
              className={`h-2 rounded-full transition-all ${i === progress ? 'w-6 bg-accent' : i < progress ? 'w-2 bg-accent/60' : 'w-2 bg-line'}`}
            />
          ))}
        </span>
        <button
          type="button"
          onClick={() => finish(confirmed)}
          className="min-h-11 justify-self-end rounded-full px-4 text-sm font-semibold text-muted hover:bg-surface-2 hover:text-ink"
        >
          {t('onboarding.skip')}
        </button>
      </div>

      {step === 'voice' && (
        <Panel title={t('onboarding.voice')} titleRef={titleRef}>
          <div role="group" aria-label={t('start.voice')} className="grid w-full grid-cols-2 gap-3 short-landscape:grid-cols-4">
            {VOICES.map((v) => {
              const active = voices.includes(v);
              const range = VOICE_RANGES[v];
              return (
                <button
                  key={v}
                  type="button"
                  role="checkbox"
                  aria-checked={active}
                  onClick={() => setVoices((current) => toggleVoice(current, v))}
                  className={`${cardClass(active)} relative`}
                >
                  {measured.includes(v) && (
                    <MicIcon aria-hidden="true" className="absolute top-2 left-2 text-sm text-secondary-text" />
                  )}
                  {active && <CheckIcon aria-hidden="true" className="absolute top-2 right-2 text-sm" />}
                  <span className="text-lg">{t(`voice.${v}.name`)}</span>
                  <RangeLabel low={range.low} high={range.high} />
                </button>
              );
            })}
          </div>
          <div className="flex w-full flex-col items-center gap-3 short-landscape:flex-row short-landscape:justify-center">
            {micSupported && (
              <button
                type="button"
                onClick={() => {
                  void mic.start();
                  goTo('range');
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold text-accent-text hover:border-accent"
              >
                <MicIcon /> {t('onboarding.measure')}
              </button>
            )}
            <button
              type="button"
              onClick={() => goTo('level')}
              className="mt-2 min-h-14 w-full max-w-xs rounded-2xl bg-brand short-landscape:mt-0 short-landscape:min-h-12 short-landscape:w-56 font-display text-lg font-bold text-accent-ink shadow-lg shadow-accent/30 transition hover:brightness-110 active:scale-[0.98]"
            >
              {t('onboarding.next')}
            </button>
          </div>
        </Panel>
      )}

      {step === 'range' && (
        <RangeCheck
          micStatus={mic.status}
          titleRef={titleRef}
          registerFrameHandler={registerFrameHandler}
          onMeasured={(low, high) => {
            const fitting = voicesForRange(low, high);
            setMeasured(fitting);
            setVoices(fitting);
            goTo('voice');
          }}
        />
      )}

      {step === 'level' && (
        <Panel title={t('onboarding.level')} titleRef={titleRef}>
          <div className="grid w-full max-w-sm grid-cols-1 gap-3 short-landscape:max-w-none short-landscape:grid-cols-3">
            {EXPERIENCES.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => finish({ voices, ...levelsForExperience(e) })}
                className="min-h-14 rounded-2xl border-2 border-line bg-surface px-4 py-2 text-base leading-snug font-semibold text-balance text-ink transition-colors hover:border-accent/60"
              >
                {t(`experience.${e}`)}
              </button>
            ))}
          </div>
        </Panel>
      )}
    </section>
  );
}

function Panel({
  title,
  titleRef,
  children,
}: {
  title: string;
  titleRef: RefObject<HTMLHeadingElement | null>;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 pb-8 text-center short-landscape:gap-3 short-landscape:pb-1">
      <h2
        id="onboarding-title"
        ref={titleRef}
        tabIndex={-1}
        className="font-display text-3xl leading-tight font-bold text-balance short-landscape:text-2xl focus:outline-none">
        {title}
      </h2>
      {children}
    </div>
  );
}

function RangeLabel({ low, high }: { low: number; high: number }) {
  const { t, language } = useI18n();
  return (
    <span className="text-xs font-medium text-muted">
      {t('settings.voiceRange', { low: noteName(low, language), high: noteName(high, language) })}
    </span>
  );
}

/**
 * Range check: the user holds their lowest, then their highest comfortable note. The live note and
 * the hold ring (how long the note has been held, `holdProgress`) are written through refs (no
 * render per audio frame); a held note is detected with `updateHold`.
 */
function RangeCheck({
  micStatus,
  titleRef,
  registerFrameHandler,
  onMeasured,
}: {
  micStatus: MicStatus;
  titleRef: RefObject<HTMLHeadingElement | null>;
  registerFrameHandler: (handler: FrameHandler | null) => void;
  onMeasured: (low: number, high: number) => void;
}) {
  const { t, language } = useI18n();
  const [edge, setEdge] = useState<Edge>('low');
  const [notes, setNotes] = useState<Partial<Record<Edge, number>>>({});
  const captured = notes[edge];
  const listeningFor = useRef<Edge | null>('low');
  const hold = useRef<HoldState>({ ...EMPTY_HOLD });
  const tuner = useRef<TunerState>({ ...EMPTY_TUNER });
  const liveEl = useRef<HTMLSpanElement>(null);
  const holdRing = useRef<SVGSVGElement>(null);

  const onFrame: FrameHandler = (pitch, time) => {
    const target = listeningFor.current;
    if (target === null) return;
    const midi = pitch ? frequencyToMidi(pitch.frequency) : null;
    tuner.current = updateTuner(tuner.current, midi, time);
    if (liveEl.current) {
      liveEl.current.textContent = tuner.current.midi === null ? '–' : noteName(tuner.current.midi, language);
    }
    const result = updateHold(hold.current, midi, time);
    hold.current = result.state;
    setHoldRing(holdRing.current, holdProgress(result.state));
    if (result.held !== null) {
      listeningFor.current = null;
      navigator.vibrate?.(CAPTURE_VIBRATION_MS);
      const note = Math.round(result.held);
      setNotes((prev) => ({ ...prev, [target]: note }));
    }
  };

  // Frames arrive through a registered handler: no render per audio frame.
  const handler = useRef(onFrame);
  useEffect(() => {
    handler.current = onFrame;
  });
  useEffect(() => {
    registerFrameHandler((pitch, time) => handler.current(pitch, time));
    return () => registerFrameHandler(null);
  }, [registerFrameHandler]);

  function listen(next: Edge): void {
    hold.current = { ...EMPTY_HOLD };
    tuner.current = { ...EMPTY_TUNER };
    setHoldRing(holdRing.current, 0);
    listeningFor.current = next;
    setEdge(next);
    setNotes((prev) => ({ ...prev, [next]: undefined }));
  }

  function next(): void {
    if (edge === 'low') listen('high');
    else if (notes.low !== undefined && notes.high !== undefined) onMeasured(notes.low, notes.high);
  }

  const error =
    micStatus === 'denied' ? t('sing.micDenied') : micStatus === 'error' ? t('sing.micError') : null;

  return (
    <Panel title={t(edge === 'low' ? 'onboarding.low' : 'onboarding.high')} titleRef={titleRef}>
      <div className="relative">
        <HoldRing ringRef={holdRing} className="absolute -inset-2.5 short-landscape:-inset-2" />
        <div
          className={`grid size-44 place-items-center rounded-full border-4 transition-colors short-landscape:size-28 ${
            captured !== undefined ? 'border-accent-strong bg-accent-soft' : 'border-secondary/60 bg-surface'
          }`}
        >
          {captured !== undefined ? (
            <span className="flex flex-col items-center gap-1">
              <CheckIcon className="text-2xl text-accent-text" />
              <span className="font-display text-5xl font-bold tabular-nums">{noteName(captured, language)}</span>
            </span>
          ) : (
            <span ref={liveEl} aria-hidden="true" className="font-display text-5xl font-bold tabular-nums text-secondary-text">
              –
            </span>
          )}
        </div>
      </div>
      {micStatus === 'requesting' && <p className="text-sm text-muted">{t('sing.micRequesting')}</p>}
      {error && (
        <p role="alert" className="max-w-xs text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex min-h-14 flex-wrap justify-center gap-2">
        {captured !== undefined && (
          <>
            <button
              type="button"
              onClick={() => listen(edge)}
              className="min-h-12 rounded-2xl border border-line bg-surface px-5 font-semibold hover:border-accent"
            >
              {t('sing.retry')}
            </button>
            <button
              type="button"
              onClick={next}
              className="min-h-12 rounded-2xl bg-accent px-6 font-semibold text-accent-ink hover:bg-accent-hover"
            >
              {t('onboarding.next')}
            </button>
          </>
        )}
      </div>
    </Panel>
  );
}
