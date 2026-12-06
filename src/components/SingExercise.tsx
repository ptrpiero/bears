import { useEffect, useRef, useState, type RefObject } from 'react';
import type { PitchResult } from '../audio/pitch';
import type { MicStatus } from '../audio/useMicPitch';
import { useI18n } from '../i18n';
import { intervalName } from '../i18n/labels';
import {
  evaluateAttempt,
  frequencyToSample,
  isAttemptOver,
  nearestInterval,
  NO_VOICE_HINT_MS,
  segmentNotes,
  targetOffset,
  voiceLevel,
  type AttemptResult,
  type Sample,
} from '../logic/attempt';
import { noteName } from '../logic/singing';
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
} from './icons';
import type { Round } from './Exercise';
import SessionBar, { type SessionStats } from './SessionBar';
import Waveform from './Waveform';

export type FrameHandler = (pitch: PitchResult | null, time: number, level: number) => void;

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

type DotState = 'idle' | 'active' | 'done';

const DOT_FILL: Record<DotState, string> = {
  idle: 'fill-surface stroke-line',
  active: 'fill-accent-soft stroke-accent',
  done: 'fill-accent stroke-accent',
};

/**
 * Lavagna dell'intervallo: la nota di partenza e, all'altezza giusta, quella da cantare ("?"),
 * unite da un tratteggio. I cerchi si riempiono man mano che le note vengono sentite; a tentativo
 * finito si aggiunge la linea cantata. L'anello attivo pulsa con il volume (mai con l'altezza).
 */
function IntervalBoard({
  expected,
  sung,
  startLabel,
  start,
  target,
  ringRef,
  label,
}: {
  expected: number;
  /** Intervallo cantato in semitoni, a tentativo finito. */
  sung: number | null;
  startLabel: string;
  start: DotState;
  target: DotState;
  ringRef: RefObject<SVGCircleElement | null>;
  label: string;
}) {
  const low = Math.min(0, expected, sung ?? 0) - 2.5;
  const high = Math.max(0, expected, sung ?? 0) + 2.5;
  const y = (semitones: number) => 175 - ((semitones - low) / (high - low)) * 150;
  const x0 = 56;
  const x1 = 204;
  const r = 28;
  const dots = [
    { x: x0, cy: y(0), state: start },
    { x: x1, cy: y(expected), state: target },
  ];
  return (
    <svg viewBox="0 0 260 200" role="img" aria-label={label} className="h-48 w-full max-w-xs">
      <line x1="10" x2="250" y1={y(0)} y2={y(0)} className="stroke-line" strokeWidth="1" />
      <line
        x1={x0}
        y1={y(0)}
        x2={x1}
        y2={y(expected)}
        className="stroke-accent/60"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="1 8"
      />
      {sung !== null && (
        <line
          x1={x0}
          y1={y(0)}
          x2={x1}
          y2={y(sung)}
          className="stroke-secondary motion-safe:animate-rise"
          strokeWidth="5"
          strokeLinecap="round"
        />
      )}
      {dots.map((d, i) => (
        <g key={i}>
          {d.state === 'active' && (
            // Segnale "tocca a te": due onde che si allargano quando il cerchio si accende.
            <circle
              cx={d.x}
              cy={d.cy}
              r={r}
              className="fill-none stroke-accent opacity-0 motion-safe:animate-cue"
              strokeWidth="3"
              style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
            />
          )}
          {d.state === 'active' && (
            <circle
              ref={ringRef}
              cx={d.x}
              cy={d.cy}
              r={r}
              className="fill-accent/30"
              style={{ transformBox: 'fill-box', transformOrigin: 'center', transition: 'transform 0.1s' }}
            />
          )}
          <circle cx={d.x} cy={d.cy} r={r} strokeWidth="2.5" className={`${DOT_FILL[d.state]} transition-colors`} />
          <text
            x={d.x}
            y={d.cy}
            textAnchor="middle"
            dominantBaseline="central"
            className={`font-display text-[17px] font-bold ${d.state === 'done' ? 'fill-accent-ink' : 'fill-ink'}`}
          >
            {i === 0 ? startLabel : d.state === 'done' ? '✓' : '?'}
          </text>
        </g>
      ))}
      {sung !== null && target !== 'done' && <circle cx={x1} cy={y(sung)} r="8" className="fill-secondary stroke-surface" strokeWidth="2" />}
    </svg>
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
  const [heard, setHeard] = useState<{ id: number; n: number }>({ id: -1, n: 0 });
  const [quiet, setQuiet] = useState<number>(-1);
  const samples = useRef<{ id: number; items: Sample[] }>({ id: -1, items: [] });
  const ring = useRef<SVGCircleElement>(null);
  const lastCount = useRef(0);
  const quietUntil = useRef(0);
  const countedId = useRef(-1);
  const nextRef = useRef<HTMLButtonElement>(null);

  const current = outcome?.id === round.id ? outcome : null;
  const resolved = current !== null;
  const result = current?.result ?? null;
  const noteCount = heard.id === round.id ? heard.n : 0;
  const noVoice = quiet === round.id && noteCount === 0;

  const wasPlaying = useRef(false);
  useEffect(() => {
    quietUntil.current = playing ? Infinity : performance.now() + QUIET_AFTER_PLAY_MS;
    // Fine della nota di riferimento: una breve vibrazione dice che tocca a chi canta.
    if (wasPlaying.current && !playing && mic.status === 'listening') navigator.vibrate?.(40);
    wasPlaying.current = playing;
  }, [playing, mic.status]);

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

  function handleFrame(pitch: PitchResult | null, time: number, level: number): void {
    if (resolved || time < quietUntil.current) return;
    const store = samples.current;
    if (store.id !== round.id) {
      store.id = round.id;
      store.items = [];
      lastCount.current = 0;
    }
    store.items.push(frequencyToSample(time, pitch ? pitch.frequency : null));
    // L'anello segue il volume, non l'intonazione, e si aggiorna senza rifare il rendering.
    if (ring.current) ring.current.style.transform = `scale(${1 + 0.45 * voiceLevel(level)})`;
    // Mentre si canta arriva allo schermo solo quante note sono state sentite, mai la loro altezza.
    const count = Math.min(2, segmentNotes(store.items).length);
    if (count > lastCount.current) navigator.vibrate?.(25);
    lastCount.current = count;
    setHeard({ id: round.id, n: count });
    const first = store.items[0];
    if (count === 0 && first && time - first.time >= NO_VOICE_HINT_MS) setQuiet(round.id);
    if (isAttemptOver(store.items, time)) finish(store.items);
  }

  useEffect(() => {
    registerFrameHandler(handleFrame);
    return () => registerFrameHandler(null);
  });

  function restart(): void {
    samples.current = { id: round.id, items: [] };
    lastCount.current = 0;
    setQuiet(-1);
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
  const resultTitle = result ? t(`sing.${result.grade}`) : t('sing.noVoice');
  // Se l'intervallo cantato arrotondato coincide con quello richiesto non c'è nulla da correggere a parole.
  const sungInterval =
    result && result.kind === 'interval' && result.sungSemitones !== null && !result.hit
      ? nearestInterval(result.sungSemitones)
      : null;
  const sungDiffers = result?.sungSemitones != null && Math.round(result.sungSemitones) !== expectedSemitones;
  // Intervallo giusto a meno del semitono ma non abbastanza intonato: si dice solo da che parte correggere.
  const offset = result && !(sungInterval && sungDiffers) ? targetOffset(result, question.direction) : null;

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
              lastCount.current = 0;
              setQuiet(-1);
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
              {current && (
                <div className="flex animate-rise flex-col items-center gap-2 motion-reduce:animate-none">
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
                      {sungInterval && sungDiffers && (
                        <p className="flex items-center gap-2 text-muted">
                          {t('sing.sung', { name: intervalName(t, sungInterval.id) })}
                          {sungInterval.direction === 'ascending' ? <ArrowUpIcon /> : <ArrowDownIcon />}
                        </p>
                      )}
                      {offset && (
                        <p className="flex items-center gap-2 text-muted">
                          {t(offset === 'high' ? 'sing.high' : 'sing.low')}
                          {offset === 'high' ? <ArrowUpIcon /> : <ArrowDownIcon />}
                        </p>
                      )}
                    </>
                  ) : (
                    <>
                      <MicIcon className="text-3xl text-muted" />
                      <p className="font-display text-xl font-bold">{resultTitle}</p>
                    </>
                  )}
                </div>
              )}
              <IntervalBoard
                expected={expectedSemitones}
                sung={result && result.kind === 'interval' ? result.sungSemitones : null}
                startLabel={noteName(question.startMidi, language)}
                ringRef={ring}
                label={t('sing.trace')}
                start={resolved ? (result ? 'done' : 'idle') : noteCount > 0 ? 'done' : playing ? 'idle' : 'active'}
                target={
                  resolved
                    ? result?.hit
                      ? 'done'
                      : 'idle'
                    : noteCount > 1
                      ? 'done'
                      : noteCount === 1 && !playing
                        ? 'active'
                        : 'idle'
                }
              />
              {!current && (
                <p
                  aria-hidden={!noVoice}
                  className={`flex min-h-6 items-center gap-2 text-sm text-muted transition-opacity ${noVoice ? 'opacity-100' : 'opacity-0'}`}
                >
                  <MicIcon /> {t('sing.quiet')}
                </p>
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
