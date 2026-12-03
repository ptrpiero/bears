import type { Timbre } from '../storage';
import { ENVELOPES, PIANO_PARTIALS, partialsGainSum } from './envelope';
import { midiToFrequency } from './midi';

export interface PlayOptions {
  /** 0–1 */
  volume: number;
  /** Secondi. */
  duration: number;
  timbre: Timbre;
}

export type IntervalPlayback = 'ascending' | 'descending' | 'harmonic';

interface Voice {
  oscillators: OscillatorNode[];
  gain: GainNode;
  endTime: number;
}

const MIN_GAIN = 0.0001;
const GAP_BETWEEN_NOTES = 0.12;
const NYQUIST_MARGIN = 0.45;

type AudioContextCtor = typeof AudioContext;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
const voices = new Set<Voice>();
let lifecycleBound = false;

interface AudioSessionLike {
  type: string;
}

function getCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const g = globalThis as typeof globalThis & {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

export function isAudioSupported(): boolean {
  return getCtor() !== null;
}

/**
 * Safari 16.4+: con audioSession "playback" il Web Audio ignora l'interruttore
 * silenzioso di iOS. Su altri browser la proprietà non esiste.
 */
function preferPlaybackSession(): void {
  try {
    const nav = navigator as Navigator & { audioSession?: AudioSessionLike };
    if (nav.audioSession && nav.audioSession.type !== 'playback') {
      nav.audioSession.type = 'playback';
    }
  } catch {
    // non supportato: nessuna azione
  }
}

function bindLifecycle(): void {
  if (lifecycleBound || typeof document === 'undefined') return;
  lifecycleBound = true;
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.visibilityState === 'hidden') {
      stopAll();
      void ctx.suspend().catch(() => undefined);
    }
    // Alla ripresa il contesto viene riattivato al primo playInterval().
  });
}

function getContext(): AudioContext {
  if (ctx) return ctx;
  const Ctor = getCtor();
  if (!Ctor) throw new Error('Web Audio API non supportata');
  preferPlaybackSession();
  ctx = new Ctor();

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -12;
  compressor.knee.value = 12;
  compressor.ratio.value = 4;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.15;

  master = ctx.createGain();
  master.gain.value = 0.8;
  master.connect(compressor);
  compressor.connect(ctx.destination);

  bindLifecycle();
  return ctx;
}

/** Riattiva il contesto se sospeso o interrotto (iOS: stato "interrupted"). */
async function ensureRunning(context: AudioContext): Promise<void> {
  if (context.state !== 'running') {
    try {
      await context.resume();
    } catch {
      // resume può fallire senza gesto utente; il prossimo tocco riproverà
    }
  }
}

/**
 * Da chiamare dentro un gestore di evento utente (tap/click): crea e sblocca
 * l'AudioContext. Su iOS riproduce anche un buffer muto per lo sblocco.
 */
export async function unlockAudio(): Promise<boolean> {
  if (!isAudioSupported()) return false;
  const context = getContext();
  try {
    const buffer = context.createBuffer(1, 1, context.sampleRate);
    const src = context.createBufferSource();
    src.buffer = buffer;
    src.connect(context.destination);
    src.onended = () => src.disconnect();
    src.start(0);
  } catch {
    // ignorato
  }
  await ensureRunning(context);
  return context.state === 'running';
}

function releaseVoice(voice: Voice): void {
  if (!voices.delete(voice)) return;
  for (const osc of voice.oscillators) {
    osc.onended = null;
    osc.disconnect();
  }
  voice.gain.disconnect();
}

/** Ferma subito tutte le note (con una breve rampa per evitare click). */
export function stopAll(): void {
  if (!ctx) return;
  const now = ctx.currentTime;
  for (const voice of [...voices]) {
    const g = voice.gain.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(Math.max(g.value, MIN_GAIN), now);
    g.exponentialRampToValueAtTime(MIN_GAIN, now + 0.03);
    for (const osc of voice.oscillators) {
      try {
        osc.stop(now + 0.04);
      } catch {
        // già fermato
      }
    }
    voice.endTime = now + 0.04;
  }
}

function scheduleNote(
  context: AudioContext,
  destination: AudioNode,
  midi: number,
  start: number,
  duration: number,
  peak: number,
  timbre: Timbre,
): void {
  const env = ENVELOPES[timbre];
  const frequency = midiToFrequency(midi);
  const gain = context.createGain();
  const g = gain.gain;

  const attackEnd = start + env.attack;
  const decayEnd = attackEnd + env.decay;
  const releaseStart = Math.max(attackEnd, start + duration);
  const end = releaseStart + env.release;

  g.setValueAtTime(MIN_GAIN, start);
  g.exponentialRampToValueAtTime(peak, attackEnd);
  if (decayEnd < releaseStart) {
    g.exponentialRampToValueAtTime(Math.max(peak * env.sustain, MIN_GAIN), decayEnd);
    if (timbre === 'piano') {
      // il pianoforte continua a smorzarsi durante il sustain
      g.exponentialRampToValueAtTime(Math.max(peak * env.sustain * 0.45, MIN_GAIN), releaseStart);
    } else {
      g.setValueAtTime(Math.max(peak * env.sustain, MIN_GAIN), releaseStart);
    }
  }
  g.exponentialRampToValueAtTime(MIN_GAIN, end);
  gain.connect(destination);

  const oscillators: OscillatorNode[] = [];
  const nyquist = context.sampleRate * NYQUIST_MARGIN;

  if (timbre === 'piano') {
    const norm = partialsGainSum(PIANO_PARTIALS);
    for (const partial of PIANO_PARTIALS) {
      const f = frequency * partial.ratio;
      if (f >= nyquist) continue;
      const osc = context.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const pg = context.createGain();
      pg.gain.value = partial.gain / norm;
      osc.connect(pg);
      pg.connect(gain);
      oscillators.push(osc);
      // pg viene scollegato insieme all'oscillatore
      osc.addEventListener('ended', () => pg.disconnect(), { once: true });
    }
  } else {
    const osc = context.createOscillator();
    osc.type = timbre;
    osc.frequency.value = frequency;
    osc.connect(gain);
    oscillators.push(osc);
  }

  const voice: Voice = { oscillators, gain, endTime: end };
  voices.add(voice);

  let remaining = oscillators.length;
  for (const osc of oscillators) {
    osc.onended = () => {
      remaining -= 1;
      if (remaining <= 0) releaseVoice(voice);
    };
    osc.start(start);
    osc.stop(end + 0.02);
  }
}

/** Riproduce una singola nota. Restituisce la durata totale in secondi. */
export async function playNote(midi: number, options: PlayOptions): Promise<number> {
  const context = getContext();
  await ensureRunning(context);
  if (!master) return 0;
  const start = context.currentTime + 0.03;
  scheduleNote(context, master, midi, start, options.duration, peakGain(options.volume, 1), options.timbre);
  return options.duration + ENVELOPES[options.timbre].release;
}

function peakGain(volume: number, simultaneous: number): number {
  // curva percettiva semplice + riserva per note simultanee
  const v = Math.min(1, Math.max(0, volume));
  return Math.max(MIN_GAIN, (v * v * 0.9) / simultaneous);
}

/**
 * Riproduce un intervallo. Interrompe eventuali note in corso.
 * Restituisce la durata totale in secondi.
 */
export async function playInterval(
  firstMidi: number,
  secondMidi: number,
  playback: IntervalPlayback,
  options: PlayOptions,
): Promise<number> {
  const context = getContext();
  stopAll();
  await ensureRunning(context);
  if (!master) return 0;

  const { duration, timbre, volume } = options;
  const release = ENVELOPES[timbre].release;
  const t0 = context.currentTime + 0.06;

  if (playback === 'harmonic') {
    const length = duration * 1.6;
    const peak = peakGain(volume, 1.6);
    scheduleNote(context, master, firstMidi, t0, length, peak, timbre);
    scheduleNote(context, master, secondMidi, t0, length, peak, timbre);
    return length + release;
  }

  const peak = peakGain(volume, 1);
  const second = t0 + duration + GAP_BETWEEN_NOTES;
  scheduleNote(context, master, firstMidi, t0, duration, peak, timbre);
  scheduleNote(context, master, secondMidi, second, duration, peak, timbre);
  return duration * 2 + GAP_BETWEEN_NOTES + release;
}
