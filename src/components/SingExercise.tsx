import { useEffect, useRef, useState } from 'react';
import type { PitchResult } from '../audio/pitch';
import type { MicStatus } from '../audio/useMicPitch';
import { useI18n } from '../i18n';
import { intervalName } from '../i18n/labels';
import {
  centsFromTarget,
  frequencyToMidi,
  HOLD_MS,
  inTuneDuration,
  isInTune,
  noteName,
  pruneFrames,
  recentMedian,
  type Frame,
} from '../logic/singing';
import type { Settings } from '../storage';
import { ArrowRightIcon, CheckIcon, CrossIcon, InfoIcon, MicIcon, PlayIcon, ReplayIcon, SpeakerIcon } from './icons';
import type { Round } from './Exercise';
import SessionBar, { type SessionStats } from './SessionBar';
import Waveform from './Waveform';

export type FrameHandler = (pitch: PitchResult | null, time: number) => void;

interface SingExerciseProps {
  round: Round;
  settings: Settings;
  playing: boolean;
  audioError: boolean;
  stats: SessionStats;
  mic: { status: MicStatus; start: () => Promise<boolean> };
  /** Registra la funzione che riceve le altezze rilevate dal microfono (null per scollegarla). */
  registerFrameHandler: (handler: FrameHandler | null) => void;
  onPlayReference: () => void;
  onPlayAnswer: () => void;
  /** Esito del primo tentativo sul quesito (i tentativi successivi non contano). */
  onResult: (hit: boolean) => void;
  onNext: () => void;
  onHome: () => void;
}

/** Ultima lettura della voce rispetto al bersaglio. */
interface Reading {
  /** Scarto mediano recente dal bersaglio, in cent. */
  cents: number;
  /** Nota rilevata (MIDI frazionario). */
  midi: number;
}

interface Outcome {
  id: number;
  hit: boolean;
  reading: Reading | null;
}

interface LiveReading extends Reading {
  id: number;
}

/** Semi-ampiezza visibile dell'indicatore, in cent (un semitono). */
const METER_RANGE = 100;
/** Oltre questo scarto (in cent) si indica "oltre un semitono" invece del valore. */
const FAR_CENTS = 110;
/** Dopo la fine della nota di riferimento si ignora il microfono ancora per un po'. */
const QUIET_AFTER_PLAY_MS = 300;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function PitchMeter({
  cents,
  tolerance,
  label,
  valueText,
  lowLabel,
  highLabel,
}: {
  cents: number | null;
  tolerance: number;
  label: string;
  valueText: string;
  lowLabel: string;
  highLabel: string;
}) {
  const inTune = cents !== null && isInTune(cents, tolerance);
  // Il segno resta sempre interamente visibile, anche oltre il fondo scala.
  const position = cents === null ? 50 : clamp(50 + (cents / METER_RANGE) * 50, 3, 97);
  return (
    <div className="space-y-1">
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={-METER_RANGE}
        aria-valuemax={METER_RANGE}
        aria-valuenow={cents === null ? 0 : Math.round(clamp(cents, -METER_RANGE, METER_RANGE))}
        aria-valuetext={valueText}
        className="relative h-12 w-full rounded-2xl border border-line bg-surface-2"
      >
        <div
          aria-hidden="true"
          className="absolute inset-y-0 bg-success-soft"
          style={{
            left: `${50 - (tolerance / METER_RANGE) * 50}%`,
            width: `${(tolerance / METER_RANGE) * 100}%`,
          }}
        />
        <div aria-hidden="true" className="absolute inset-y-2 left-1/2 w-0.5 -translate-x-1/2 bg-line" />
        <div
          aria-hidden="true"
          className={`absolute top-1.5 bottom-1.5 w-2.5 -translate-x-1/2 rounded-full ring-2 ring-surface-2 transition-[left,opacity,background-color] duration-100 motion-reduce:transition-none ${
            cents === null ? 'opacity-0' : inTune ? 'bg-success' : 'bg-accent'
          }`}
          style={{ left: `${position}%` }}
        />
      </div>
      <div aria-hidden="true" className="flex justify-between px-1 text-xs text-muted">
        <span>♭ {lowLabel}</span>
        <span>{highLabel} ♯</span>
      </div>
    </div>
  );
}

export default function SingExercise({
  round,
  settings,
  playing,
  audioError,
  stats,
  mic,
  registerFrameHandler,
  onPlayReference,
  onPlayAnswer,
  onResult,
  onNext,
  onHome,
}: SingExerciseProps) {
  const { t, language } = useI18n();
  const { question } = round;
  const { tolerance } = settings;
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [live, setLive] = useState<LiveReading | null>(null);
  const frames = useRef<{ id: number; items: Frame[] }>({ id: -1, items: [] });
  const quietUntil = useRef(0);
  const countedId = useRef(-1);
  const nextRef = useRef<HTMLButtonElement>(null);

  const current = outcome?.id === round.id ? outcome : null;
  const liveNow = live?.id === round.id ? live : null;
  const resolved = current !== null;
  const reading: Reading | null = current ? current.reading : liveNow;

  useEffect(() => {
    quietUntil.current = playing ? Infinity : performance.now() + QUIET_AFTER_PLAY_MS;
  }, [playing]);

  useEffect(() => {
    if (resolved) nextRef.current?.focus();
  }, [resolved]);

  function resolve(hit: boolean, final: Reading | null): void {
    setOutcome({ id: round.id, hit, reading: final });
    if (countedId.current !== round.id) {
      countedId.current = round.id;
      onResult(hit);
    }
  }

  function handleFrame(pitch: PitchResult | null, time: number): void {
    if (resolved || time < quietUntil.current) {
      setLive(null);
      return;
    }
    const store = frames.current;
    if (store.id !== round.id) {
      store.id = round.id;
      store.items = [];
    }
    const cents = pitch ? centsFromTarget(pitch.frequency, question.endMidi) : null;
    store.items = pruneFrames([...store.items, { time, cents }], time);
    const median = recentMedian(store.items);
    const next: Reading | null =
      pitch && median !== null ? { cents: median, midi: frequencyToMidi(pitch.frequency) } : null;
    setLive(next ? { id: round.id, ...next } : null);
    if (inTuneDuration(store.items, tolerance) >= HOLD_MS) resolve(true, next);
  }

  useEffect(() => {
    registerFrameHandler(handleFrame);
    return () => registerFrameHandler(null);
  });

  async function enableMic(): Promise<void> {
    // Dopo il consenso la nota di riferimento riparte, così si può cantare subito.
    if (await mic.start()) onPlayReference();
  }

  function retry(): void {
    frames.current = { id: round.id, items: [] };
    setOutcome(null);
    setLive(null);
    onPlayReference();
  }

  const listening = mic.status === 'listening';
  const down = question.direction === 'descending';
  const directionText = t(down ? 'sing.down' : 'sing.up');
  const referenceLabel = t(round.played ? 'sing.listenAgain' : 'sing.listen');
  const meterValue = reading ? t('sing.meterValue', { value: Math.round(reading.cents) }) : t('sing.noVoice');

  function deviationText(cents: number): string {
    if (isInTune(cents, tolerance)) return t(resolved ? 'sing.centered' : 'sing.hold');
    if (Math.abs(cents) > FAR_CENTS) return t(cents > 0 ? 'sing.farSharp' : 'sing.farFlat');
    return t(cents > 0 ? 'sing.sharp' : 'sing.flat', { n: Math.round(Math.abs(cents)) });
  }

  const idleMessage = resolved ? t('sing.noVoice') : playing ? t('sing.paused') : t('sing.listening');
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

  return (
    <section aria-labelledby="sing-title" className="flex flex-1 flex-col gap-3 py-3 lg:gap-6 lg:py-6">
      <SessionBar stats={stats} onHome={onHome} />

      <div className="flex flex-1 flex-col gap-3 lg:my-auto lg:grid lg:flex-none lg:grid-cols-[5fr_6fr] lg:items-start lg:gap-10">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-3xl border border-line bg-surface px-5 py-4 lg:sticky lg:top-6 lg:min-h-[26rem] lg:flex-col lg:flex-nowrap lg:justify-center lg:gap-5 lg:py-10 lg:text-center">
          <div className="flex min-w-0 flex-1 flex-col items-start gap-1 lg:flex-none lg:items-center lg:gap-3">
            {settings.voice !== 'any' && (
              <p className="inline-flex items-center rounded-full bg-surface-2 px-3 py-1 text-xs font-medium text-muted lg:text-sm">
                {t(`voice.${settings.voice}.name`)}
              </p>
            )}
            <h2 id="sing-title" className="text-sm font-semibold text-muted max-[360px]:text-xs lg:text-lg">
              {t('sing.question')}
            </h2>
            <p className="font-display text-2xl leading-tight font-bold text-balance max-[360px]:text-xl lg:text-4xl">
              {intervalName(t, question.intervalId)}
            </p>
            <p className="text-sm font-semibold text-accent-text lg:text-base">{directionText}</p>
            <p className="text-sm text-muted lg:text-base">
              {t('sing.reference', { note: noteName(question.startMidi, language) })}
            </p>
          </div>

          <button
            type="button"
            onClick={onPlayReference}
            aria-label={playing ? t('exercise.playing', { label: referenceLabel }) : referenceLabel}
            className="group flex shrink-0 flex-col items-center gap-1 rounded-3xl p-1 lg:gap-2"
          >
            <span
              className={`grid size-16 place-items-center rounded-full border-2 max-[360px]:size-14 transition group-active:scale-95 lg:size-28 ${
                playing
                  ? 'border-transparent bg-brand text-accent-ink shadow-lg shadow-accent/30'
                  : 'border-accent/50 bg-accent-soft text-accent-text group-hover:border-accent'
              }`}
            >
              {playing ? <Waveform /> : <SpeakerIcon className="text-2xl lg:text-5xl" />}
            </span>
            <span className="text-xs font-semibold text-accent-text max-[360px]:hidden lg:text-base">{referenceLabel}</span>
          </button>

          {audioError && (
            <p role="alert" className="w-full text-sm text-danger">
              {t('exercise.audioError', { label: referenceLabel })}
            </p>
          )}
          <p className="w-full text-xs text-muted [@media(max-height:700px)]:hidden lg:[@media(max-height:700px)]:block">
            {t('sing.octaveHint')}
          </p>
        </div>

        <div className="flex flex-1 flex-col gap-3 lg:gap-4">
          {!listening ? (
            <div className="flex flex-col items-center gap-3 rounded-3xl border border-line bg-surface p-4 text-center">
              <button
                type="button"
                onClick={() => void enableMic()}
                disabled={mic.status === 'requesting' || mic.status === 'unsupported'}
                className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-brand px-6 font-display text-lg font-bold text-accent-ink shadow-lg shadow-accent/25 transition hover:brightness-110 active:scale-[0.98] disabled:opacity-50"
              >
                <MicIcon /> {t('sing.enableMic')}
              </button>
              {micMessage && (
                <p role="status" className={mic.status === 'requesting' ? 'text-sm text-muted' : 'text-sm text-danger'}>
                  {t(micMessage)}
                </p>
              )}
              <p className="flex items-start gap-2 text-left text-sm text-muted">
                <InfoIcon className="mt-0.5 shrink-0" />
                <span>{t('sing.headphones')}</span>
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2 rounded-3xl border border-line bg-surface p-4">
              <PitchMeter
                cents={reading ? reading.cents : null}
                tolerance={tolerance}
                label={t('sing.meter')}
                valueText={meterValue}
                lowLabel={t('sing.meterLow')}
                highLabel={t('sing.meterHigh')}
              />
              <div aria-hidden="true" className="flex min-h-6 items-center justify-between gap-3 text-sm tabular-nums">
                {reading ? (
                  <>
                    <span className="text-muted">{t('sing.detected', { note: noteName(reading.midi, language) })}</span>
                    <span className={isInTune(reading.cents, tolerance) ? 'font-semibold text-success-text' : 'text-muted'}>
                      {deviationText(reading.cents)}
                    </span>
                  </>
                ) : (
                  <span className="mx-auto text-muted">{idleMessage}</span>
                )}
              </div>
              {/* Annuncio per gli screen reader, senza i valori che cambiano 20 volte al secondo. */}
              <p aria-live="polite" className="sr-only">
                {resolved ? '' : playing ? t('sing.paused') : t('sing.listening')}
              </p>
            </div>
          )}

          <div className="sticky bottom-0 -mx-4 mt-auto flex flex-col gap-3 bg-linear-to-t from-bg from-80% to-transparent px-4 pt-4 pb-[max(env(safe-area-inset-bottom),0.75rem)] lg:static lg:mx-0 lg:mt-2 lg:bg-none lg:px-0 lg:pt-2 lg:pb-0">
            <div aria-live="polite" aria-atomic="true">
              {current && (
                <div
                  className={`flex animate-rise items-center gap-3 rounded-2xl p-3 pr-4 motion-reduce:animate-none ${
                    current.hit ? 'bg-success-soft text-success-text' : 'bg-danger-soft text-danger-text'
                  }`}
                >
                  <span
                    className={`grid size-9 shrink-0 place-items-center rounded-full text-xl ${
                      current.hit ? 'bg-success text-success-ink' : 'bg-danger text-white dark:text-black'
                    }`}
                  >
                    {current.hit ? <CheckIcon /> : <CrossIcon />}
                  </span>
                  <p className="leading-snug">
                    <span className="font-bold">{current.hit ? t('sing.hit') : t('sing.miss')}</span>{' '}
                    {t('sing.targetNote', { note: noteName(question.endMidi, language) })}
                  </p>
                </div>
              )}
            </div>

            {resolved ? (
              <>
                <div className={`grid gap-3 ${current.hit ? 'grid-cols-1' : 'grid-cols-2'}`}>
                  <button
                    type="button"
                    onClick={onPlayAnswer}
                    aria-label={t('sing.playAnswer')}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line px-4 font-semibold transition-colors hover:border-accent"
                  >
                    <PlayIcon /> {t(current.hit ? 'sing.playAnswer' : 'sing.playAnswerShort')}
                  </button>
                  {!current.hit && (
                    <button
                      type="button"
                      onClick={retry}
                      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line px-4 font-semibold transition-colors hover:border-accent"
                    >
                      <ReplayIcon /> {t('sing.retry')}
                    </button>
                  )}
                </div>
                <button
                  ref={nextRef}
                  type="button"
                  onClick={onNext}
                  className="inline-flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl bg-brand px-6 font-display text-xl font-bold text-accent-ink shadow-lg shadow-accent/25 transition hover:brightness-110 active:scale-[0.98]"
                >
                  {t('exercise.next')} <ArrowRightIcon />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => resolve(false, liveNow)}
                className="inline-flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line px-6 font-semibold text-muted transition-colors hover:border-accent hover:text-ink"
              >
                {t('sing.reveal')}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
