import { useEffect, useRef, useState } from 'react';
import { useMicPitch } from '../audio/useMicPitch';
import { useI18n } from '../i18n';
import { intervalName } from '../i18n/labels';
import {
  centsFromTarget,
  foldCents,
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
import { ArrowRightIcon, CheckIcon, CrossIcon, InfoIcon, MicIcon, PlayIcon, ReplayIcon } from './icons';
import { ModeIcon } from './ModeIcon';
import type { Round } from './Exercise';
import SessionBar, { type SessionStats } from './SessionBar';

interface SingExerciseProps {
  round: Round;
  settings: Settings;
  playing: boolean;
  audioError: boolean;
  stats: SessionStats;
  onPlayReference: () => void;
  onPlayAnswer: () => void;
  /** Esito del primo tentativo sul quesito (i tentativi successivi non contano). */
  onResult: (hit: boolean) => void;
  onNext: () => void;
  onHome: () => void;
}

interface Outcome {
  id: number;
  hit: boolean;
}

interface Live {
  id: number;
  /** Scarto mediano recente dal bersaglio, in cent. */
  cents: number;
  /** Nota rilevata, per la visualizzazione. */
  midi: number;
}

/** Semi-ampiezza visibile dell'indicatore, in cent. */
const METER_RANGE = 100;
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
}: {
  cents: number | null;
  tolerance: number;
  label: string;
  valueText: string;
}) {
  const inTune = cents !== null && isInTune(cents, tolerance);
  const position = cents === null ? 50 : ((clamp(cents, -METER_RANGE, METER_RANGE) + METER_RANGE) / (2 * METER_RANGE)) * 100;
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={-METER_RANGE}
      aria-valuemax={METER_RANGE}
      aria-valuenow={cents === null ? 0 : Math.round(clamp(cents, -METER_RANGE, METER_RANGE))}
      aria-valuetext={valueText}
      className="relative h-14 w-full overflow-hidden rounded-2xl border border-line bg-surface-2"
    >
      <div
        aria-hidden="true"
        className="absolute inset-y-0 bg-success-soft"
        style={{
          left: `${((METER_RANGE - tolerance) / (2 * METER_RANGE)) * 100}%`,
          width: `${(tolerance / METER_RANGE) * 100}%`,
        }}
      />
      <div aria-hidden="true" className="absolute inset-y-2 left-1/2 w-0.5 -translate-x-1/2 bg-line" />
      <div
        aria-hidden="true"
        className={`absolute top-1.5 bottom-1.5 w-2 -translate-x-1/2 rounded-full transition-[left,opacity,background-color] duration-100 motion-reduce:transition-none ${
          cents === null ? 'opacity-0' : inTune ? 'bg-success' : 'bg-accent'
        }`}
        style={{ left: `${position}%` }}
      />
    </div>
  );
}

export default function SingExercise({
  round,
  settings,
  playing,
  audioError,
  stats,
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
  const [live, setLive] = useState<Live | null>(null);
  const frames = useRef<{ id: number; items: Frame[] }>({ id: -1, items: [] });
  const quietUntil = useRef(0);
  const countedId = useRef(-1);
  const nextRef = useRef<HTMLButtonElement>(null);

  const current = outcome?.id === round.id ? outcome : null;
  const liveNow = live?.id === round.id ? live : null;
  const resolved = current !== null;

  useEffect(() => {
    quietUntil.current = playing ? Infinity : performance.now() + QUIET_AFTER_PLAY_MS;
  }, [playing]);

  useEffect(() => {
    if (resolved) nextRef.current?.focus();
  }, [resolved]);

  function resolve(hit: boolean): void {
    setOutcome({ id: round.id, hit });
    if (countedId.current !== round.id) {
      countedId.current = round.id;
      onResult(hit);
    }
  }

  const mic = useMicPitch((pitch, time) => {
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
    setLive(
      pitch && median !== null
        ? { id: round.id, cents: median, midi: frequencyToMidi(pitch.frequency) }
        : null,
    );
    if (inTuneDuration(store.items, tolerance) >= HOLD_MS) resolve(true);
  });

  function retry(): void {
    frames.current = { id: round.id, items: [] };
    setOutcome(null);
    setLive(null);
    onPlayReference();
  }

  const listening = mic.status === 'listening';
  const down = question.direction === 'descending';
  const centsText = (cents: number): string => {
    const n = Math.round(Math.abs(foldCents(cents)));
    if (isInTune(cents, tolerance)) return t('sing.centered');
    return t(cents > 0 ? 'sing.sharp' : 'sing.flat', { n });
  };
  const meterValue = liveNow ? t('sing.meterValue', { value: Math.round(liveNow.cents) }) : t('sing.noVoice');
  const targetName = noteName(question.endMidi, language);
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
  const referenceLabel = t(round.played ? 'sing.listenAgain' : 'sing.listen');

  return (
    <section aria-labelledby="sing-title" className="flex flex-1 flex-col gap-4 py-3 lg:gap-6 lg:py-6">
      <SessionBar stats={stats} onHome={onHome} />

      <div className="flex flex-1 flex-col gap-4 lg:my-auto lg:grid lg:flex-none lg:grid-cols-[5fr_6fr] lg:items-start lg:gap-10">
        <div className="flex flex-col items-center gap-4 rounded-3xl border border-line bg-surface px-5 py-5 text-center lg:sticky lg:top-6 lg:min-h-[26rem] lg:justify-center lg:gap-5 lg:py-10">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1 text-xs font-medium text-muted lg:text-sm">
            <ModeIcon mode={down ? 'descending' : 'ascending'} />
            {settings.voice === 'any' ? t('voice.any') : t(`voice.${settings.voice}.name`)}
          </p>
          <h2 id="sing-title" className="font-display text-xl leading-tight font-bold text-balance lg:text-3xl">
            {t('sing.question')}
          </h2>
          <p className="rounded-2xl bg-accent-soft px-4 py-2 font-display text-lg font-bold text-accent-text lg:text-2xl">
            {intervalName(t, question.intervalId)} · {t(down ? 'sing.down' : 'sing.up')}
          </p>
          <p className="text-muted">
            <span className="font-semibold text-ink">{t('sing.reference', { note: noteName(question.startMidi, language) })}</span>
          </p>

          <button
            type="button"
            onClick={onPlayReference}
            aria-label={referenceLabel}
            className="group flex flex-col items-center gap-1 rounded-3xl p-1 lg:gap-2"
          >
            <span
              className={`grid size-20 place-items-center rounded-full border-2 transition group-active:scale-95 lg:size-28 ${
                playing
                  ? 'border-transparent bg-brand text-accent-ink shadow-lg shadow-accent/30'
                  : 'border-accent/50 bg-accent-soft text-accent-text group-hover:border-accent'
              }`}
            >
              {round.played ? (
                <ReplayIcon className="text-3xl lg:text-5xl" />
              ) : (
                <PlayIcon className="ml-1 text-3xl lg:text-5xl" />
              )}
            </span>
            <span className="text-sm font-semibold text-accent-text lg:text-base">{referenceLabel}</span>
          </button>

          {audioError && (
            <p role="alert" className="text-sm text-danger">
              {t('exercise.audioError', { label: referenceLabel })}
            </p>
          )}
          <p className="text-xs text-muted">{t('sing.octaveHint')}</p>
        </div>

        <div className="flex flex-1 flex-col gap-4">
          {!listening ? (
            <div className="flex flex-col items-center gap-3 rounded-3xl border border-line bg-surface p-5 text-center">
              <button
                type="button"
                onClick={() => void mic.start()}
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
            <div className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5">
              <PitchMeter
                cents={resolved ? null : (liveNow?.cents ?? null)}
                tolerance={tolerance}
                label={t('sing.meter')}
                valueText={meterValue}
              />
              <div aria-hidden="true" className="flex min-h-7 items-center justify-between text-sm tabular-nums text-muted">
                <span>{liveNow && !resolved ? t('sing.detected', { note: noteName(liveNow.midi, language) }) : ''}</span>
                <span className={liveNow && isInTune(liveNow.cents, tolerance) ? 'font-semibold text-success-text' : ''}>
                  {liveNow && !resolved ? centsText(liveNow.cents) : ''}
                </span>
              </div>
              <p aria-live="polite" className="min-h-6 text-center text-sm text-muted">
                {resolved
                  ? ''
                  : playing
                    ? t('sing.paused')
                    : liveNow && isInTune(liveNow.cents, tolerance)
                      ? t('sing.hold')
                      : liveNow
                        ? ''
                        : t('sing.listening')}
              </p>
            </div>
          )}

          <div className="mt-auto flex flex-col gap-3 lg:mt-2">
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
                    {t('sing.target', {
                      note: targetName,
                      name: intervalName(t, question.intervalId),
                      direction: t(down ? 'sing.down' : 'sing.up'),
                    })}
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
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line px-4 font-semibold transition-colors hover:border-accent"
                  >
                    <PlayIcon /> {t('sing.playAnswer')}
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
                onClick={() => resolve(false)}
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
