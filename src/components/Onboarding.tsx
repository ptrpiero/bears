import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { PitchResult } from '../audio/pitch';
import { isMicSupported, useMicPitch, type MicStatus } from '../audio/useMicPitch';
import { useI18n } from '../i18n';
import { frequencyToMidi, noteName } from '../logic/singing';
import { EMPTY_HOLD, EMPTY_TUNER, updateHold, updateTuner, type HoldState, type TunerState } from '../logic/tuner';
import { voiceForRange, VOICE_RANGES, VOICES, type Voice } from '../logic/voices';
import type { Practice, Settings } from '../storage';
import { ArrowLeftIcon, CheckIcon, MicIcon, SpeakerIcon } from './icons';

interface OnboardingProps {
  settings: Settings;
  /** Called once, with the choices made (empty when skipped). */
  onDone: (patch: Partial<Settings>) => void;
}

type Step = 'practice' | 'voice' | 'range';
type Edge = 'low' | 'high';
type FrameHandler = (pitch: PitchResult | null, time: number) => void;

const micSupported = isMicSupported();

const cardClass = (active: boolean) =>
  `flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-3 py-3 font-semibold transition-colors ${
    active
      ? 'border-accent bg-accent-soft text-accent-text'
      : 'border-line bg-surface text-ink hover:border-accent/60'
  }`;

/**
 * First-run setup, a few taps at most and skippable at any time: what to train and, for singing,
 * which voice (picked, or measured by singing the lowest and highest comfortable note). The
 * microphone is asked for only when the user chooses to measure.
 */
export default function Onboarding({ settings, onDone }: OnboardingProps) {
  const { t } = useI18n();
  const [step, setStep] = useState<Step>('practice');
  const [voice, setVoice] = useState<Voice>(settings.voices[0] ?? 'S');
  const [measured, setMeasured] = useState<Voice | null>(null);
  // The microphone lives here so it can be started inside the tap on "Measure" (user gesture).
  const frameHandler = useRef<FrameHandler | null>(null);
  const mic = useMicPitch((pitch, time) => frameHandler.current?.(pitch, time));
  const registerFrameHandler = useCallback((handler: FrameHandler | null) => {
    frameHandler.current = handler;
  }, []);

  function goTo(next: Step): void {
    if (next !== 'range') mic.stop();
    setStep(next);
  }

  function finish(patch: Partial<Settings>): void {
    mic.stop();
    onDone(patch);
  }

  function choosePractice(practice: Practice): void {
    if (practice === 'choose') finish({ practice });
    else goTo('voice');
  }

  return (
    <section
      aria-labelledby="onboarding-title"
      className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 py-4 motion-safe:animate-rise short-landscape:max-w-2xl short-landscape:gap-1 short-landscape:py-1"
    >
      <div className="flex min-h-11 items-center justify-between">
        {step !== 'practice' ? (
          <button
            type="button"
            onClick={() => goTo(step === 'range' ? 'voice' : 'practice')}
            aria-label={t('onboarding.back')}
            className="grid size-11 place-items-center rounded-full text-xl text-muted hover:bg-surface-2 hover:text-ink"
          >
            <ArrowLeftIcon />
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={() => finish({})}
          className="min-h-11 rounded-full px-4 text-sm font-semibold text-muted hover:bg-surface-2 hover:text-ink"
        >
          {t('onboarding.skip')}
        </button>
      </div>

      {step === 'practice' && (
        <Panel title={t('onboarding.practice')}>
          <div className="grid w-full max-w-md grid-cols-2 gap-3">
            {(['choose', 'sing'] as const).map((p) => (
              <button key={p} type="button" onClick={() => choosePractice(p)} className={`${cardClass(false)} min-h-32 short-landscape:min-h-24`}>
                {p === 'sing' ? (
                  <MicIcon className="text-4xl text-accent-text" />
                ) : (
                  <SpeakerIcon className="text-4xl text-accent-text" />
                )}
                <span className="text-lg">{t(`practice.${p}`)}</span>
              </button>
            ))}
          </div>
        </Panel>
      )}

      {step === 'voice' && (
        <Panel title={t('onboarding.voice')}>
          <div role="radiogroup" aria-label={t('start.voice')} className="grid w-full grid-cols-2 gap-3 short-landscape:grid-cols-4">
            {VOICES.map((v) => {
              const active = voice === v;
              const range = VOICE_RANGES[v];
              return (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setVoice(v)}
                  className={`${cardClass(active)} relative`}
                >
                  {measured === v && (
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
              onClick={() => finish({ practice: 'sing', voices: [voice] })}
              className="mt-2 min-h-14 w-full max-w-xs rounded-2xl bg-brand short-landscape:mt-0 short-landscape:min-h-12 short-landscape:w-56 font-display text-lg font-bold text-accent-ink shadow-lg shadow-accent/30 transition hover:brightness-110 active:scale-[0.98]"
            >
              {t('start.begin')}
            </button>
          </div>
        </Panel>
      )}

      {step === 'range' && (
        <RangeCheck
          micStatus={mic.status}
          registerFrameHandler={registerFrameHandler}
          onMeasured={(low, high) => {
            const v = voiceForRange(low, high);
            setMeasured(v);
            setVoice(v);
            goTo('voice');
          }}
        />
      )}
    </section>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 pb-8 text-center short-landscape:gap-3 short-landscape:pb-1">
      <h2 id="onboarding-title" className="font-display text-3xl leading-tight font-bold text-balance short-landscape:text-2xl">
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
 * Range check: the user holds their lowest, then their highest comfortable note. The live note is
 * written through a ref (no render per audio frame); a held note is detected with `updateHold`.
 */
function RangeCheck({
  micStatus,
  registerFrameHandler,
  onMeasured,
}: {
  micStatus: MicStatus;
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
    if (result.held !== null) {
      listeningFor.current = null;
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
    <Panel title={t(edge === 'low' ? 'onboarding.low' : 'onboarding.high')}>
      <div
        className={`grid size-44 place-items-center rounded-full border-4 transition-colors short-landscape:size-28 ${
          captured !== undefined ? 'border-accent bg-accent-soft' : 'border-secondary/60 bg-surface'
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
