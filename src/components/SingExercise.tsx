import { useEffect, useRef, useState } from 'react';
import type { PitchResult } from '../audio/pitch';
import type { MicStatus } from '../audio/useMicPitch';
import { useI18n } from '../i18n';
import { intervalName } from '../i18n/labels';
import {
  evaluateAttempt,
  frequencyToSample,
  isAttemptOver,
  segmentNotes,
  type AttemptResult,
  type Sample,
} from '../logic/attempt';
import type { Settings } from '../storage';
import {
  ArrowDownIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  CheckIcon,
  MicIcon,
  PlayIcon,
  ReplayIcon,
  SpeakerIcon,
  StarIcon,
} from './icons';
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

interface Outcome {
  id: number;
  /** null: nessuna nota rilevata. */
  result: AttemptResult | null;
}

/** Dopo la fine della nota di riferimento si ignora il microfono ancora per un po'. */
const QUIET_AFTER_PLAY_MS = 300;

/** Intervallo richiesto (tratteggio) e intervallo cantato (pieno), a partire dalla prima nota. */
function IntervalTrace({ expected, sung, label }: { expected: number; sung: number; label: string }) {
  const low = Math.min(0, expected, sung) - 1.5;
  const high = Math.max(0, expected, sung) + 1.5;
  const y = (semitones: number) => 90 - ((semitones - low) / (high - low)) * 80;
  const x0 = 40;
  const x1 = 160;
  return (
    <svg viewBox="0 0 200 100" role="img" aria-label={label} className="h-28 w-full max-w-xs">
      <line x1="10" x2="190" y1={y(0)} y2={y(0)} className="stroke-line" strokeWidth="1" />
      <line
        x1={x0}
        y1={y(0)}
        x2={x1}
        y2={y(expected)}
        className="stroke-accent"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="2 7"
      />
      <line
        x1={x0}
        y1={y(0)}
        x2={x1}
        y2={y(sung)}
        className="stroke-secondary"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx={x0} cy={y(0)} r="6" className="fill-secondary" />
      <circle cx={x1} cy={y(expected)} r="7" className="fill-none stroke-accent" strokeWidth="2.5" />
      <circle cx={x1} cy={y(sung)} r="5" className="fill-secondary" />
    </svg>
  );
}

function Slot({ n, state, label }: { n: number; state: 'idle' | 'active' | 'done'; label: string }) {
  return (
    <span className="relative grid size-16 place-items-center" role="img" aria-label={label}>
      {state === 'active' && (
        <span aria-hidden="true" className="absolute inset-0 rounded-full bg-accent/25 motion-safe:animate-ring" />
      )}
      <span
        className={`relative grid size-full place-items-center rounded-full border-2 font-display text-2xl font-bold transition-colors ${
          state === 'done'
            ? 'border-transparent bg-brand text-accent-ink'
            : state === 'active'
              ? 'border-accent bg-accent-soft text-accent-text'
              : 'border-line text-muted'
        }`}
      >
        {state === 'done' ? <CheckIcon /> : n}
      </span>
    </span>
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
  const { t } = useI18n();
  const { question } = round;
  const { tolerance } = settings;
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [heard, setHeard] = useState<{ id: number; n: number }>({ id: -1, n: 0 });
  const samples = useRef<{ id: number; items: Sample[] }>({ id: -1, items: [] });
  const quietUntil = useRef(0);
  const countedId = useRef(-1);
  const nextRef = useRef<HTMLButtonElement>(null);

  const current = outcome?.id === round.id ? outcome : null;
  const resolved = current !== null;
  const result = current?.result ?? null;
  const noteCount = heard.id === round.id ? heard.n : 0;

  useEffect(() => {
    quietUntil.current = playing ? Infinity : performance.now() + QUIET_AFTER_PLAY_MS;
  }, [playing]);

  useEffect(() => {
    if (resolved) nextRef.current?.focus();
  }, [resolved]);

  function finish(items: readonly Sample[]): void {
    const evaluated = evaluateAttempt(items, question, tolerance);
    setOutcome({ id: round.id, result: evaluated });
    // Senza voce non c'è nulla da valutare: il tentativo non conta.
    if (evaluated && countedId.current !== round.id) {
      countedId.current = round.id;
      onResult(evaluated.hit);
    }
  }

  function handleFrame(pitch: PitchResult | null, time: number): void {
    if (resolved || time < quietUntil.current) return;
    const store = samples.current;
    if (store.id !== round.id) {
      store.id = round.id;
      store.items = [];
    }
    store.items.push(frequencyToSample(time, pitch ? pitch.frequency : null));
    // Nessun valore dell'intonazione arriva allo schermo mentre si canta: solo quante note sono state sentite.
    setHeard({ id: round.id, n: Math.min(2, segmentNotes(store.items).length) });
    if (isAttemptOver(store.items, time)) finish(store.items);
  }

  useEffect(() => {
    registerFrameHandler(handleFrame);
    return () => registerFrameHandler(null);
  });

  function restart(): void {
    samples.current = { id: round.id, items: [] };
    setOutcome(null);
    setHeard({ id: round.id, n: 0 });
    onPlayReference();
  }

  async function enableMic(): Promise<void> {
    // Dopo il consenso la nota di riferimento riparte, così si può cantare subito.
    if (await mic.start()) restart();
  }

  const listening = mic.status === 'listening';
  const up = question.direction === 'ascending';
  const directionLabel = t(up ? 'sing.up' : 'sing.down');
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

  const expectedSemitones = question.endMidi - question.startMidi;
  const resultTitle = result ? t(`sing.result.${result.stars}`) : t('sing.noVoice');

  return (
    <section aria-labelledby="sing-title" className="flex flex-1 flex-col gap-3 py-3 lg:gap-6 lg:py-6">
      <SessionBar stats={stats} onHome={onHome} />

      <div className="flex flex-1 flex-col gap-3 lg:my-auto lg:grid lg:flex-none lg:grid-cols-[5fr_6fr] lg:items-start lg:gap-10">
        <div className="flex items-center justify-between gap-4 rounded-3xl border border-line bg-surface px-5 py-4 lg:sticky lg:top-6 lg:min-h-[26rem] lg:flex-col lg:justify-center lg:gap-8 lg:py-10 lg:text-center">
          <h2
            id="sing-title"
            className="flex min-w-0 items-center gap-3 font-display text-2xl leading-tight font-bold text-balance max-[360px]:text-xl lg:flex-col lg:gap-4 lg:text-4xl"
          >
            <span
              role="img"
              aria-label={directionLabel}
              className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft text-2xl text-accent-text lg:size-16 lg:text-4xl"
            >
              {up ? <ArrowUpIcon /> : <ArrowDownIcon />}
            </span>
            {intervalName(t, question.intervalId)}
          </h2>

          <button
            type="button"
            onClick={() => {
              samples.current = { id: round.id, items: [] };
              setHeard({ id: round.id, n: 0 });
              onPlayReference();
            }}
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
          </button>

          {audioError && (
            <p role="alert" className="w-full text-sm text-danger">
              {t('exercise.audioError', { label: referenceLabel })}
            </p>
          )}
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
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 rounded-3xl border border-line bg-surface p-5 lg:flex-none lg:min-h-64">
              {!current ? (
                <div className="flex items-center gap-3">
                  {[0, 1].map((i) => (
                    <div key={i} className="flex items-center gap-3">
                      {i === 1 && <span aria-hidden="true" className="h-0.5 w-8 rounded-full bg-line sm:w-12" />}
                      <Slot
                        n={i + 1}
                        label={t('sing.slot', { n: i + 1 })}
                        state={i < noteCount ? 'done' : i === noteCount && !playing ? 'active' : 'idle'}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex animate-rise flex-col items-center gap-3 motion-reduce:animate-none">
                  {result ? (
                    <>
                      <div aria-hidden="true" className="flex gap-1.5 text-4xl">
                        {[1, 2, 3].map((n) => (
                          <span
                            key={n}
                            className={`${n <= result.stars ? 'text-secondary motion-safe:animate-pop' : 'text-line'}`}
                            style={{ animationDelay: `${n * 0.12}s` }}
                          >
                            <StarIcon filled={n <= result.stars} />
                          </span>
                        ))}
                      </div>
                      <p className="font-display text-2xl font-bold">{resultTitle}</p>
                      {result.kind === 'interval' && result.sungSemitones !== null && (
                        <IntervalTrace
                          expected={expectedSemitones}
                          sung={result.sungSemitones}
                          label={t('sing.trace')}
                        />
                      )}
                    </>
                  ) : (
                    <>
                      <MicIcon className="text-4xl text-muted" />
                      <p className="font-display text-xl font-bold">{resultTitle}</p>
                    </>
                  )}
                </div>
              )}
              {/* Annuncio per gli screen reader, senza valori che cambiano di continuo. */}
              <p aria-live="polite" className="sr-only">
                {current ? resultTitle : playing ? t('sing.paused') : t('sing.listening')}
              </p>
            </div>
          )}

          <div className="sticky bottom-0 -mx-4 mt-auto flex flex-col gap-3 bg-linear-to-t from-bg from-80% to-transparent px-4 pt-4 pb-[max(env(safe-area-inset-bottom),0.75rem)] lg:static lg:mx-0 lg:mt-2 lg:bg-none lg:px-0 lg:pt-2 lg:pb-0">
            {resolved ? (
              <>
                <div className={`grid gap-3 ${result ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  {result && (
                    <button
                      type="button"
                      onClick={onPlayAnswer}
                      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line px-4 font-semibold transition-colors hover:border-accent"
                    >
                      <PlayIcon /> {t('sing.playAnswer')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={restart}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line px-4 font-semibold transition-colors hover:border-accent"
                  >
                    <ReplayIcon /> {t('sing.retry')}
                  </button>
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
                onClick={onNext}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-6 font-semibold text-muted transition-colors hover:text-ink"
              >
                {t('sing.skip')}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
