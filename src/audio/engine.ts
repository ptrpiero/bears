import type { Timbre } from '../storage';
import { ENVELOPES } from './envelope';
import { midiToFrequency } from './midi';
import { MAX_PIANO_PARTIALS, pianoVoice, releaseTime } from './piano';

export interface PlayOptions {
  /** 0–1 */
  volume: number;
  /** Secondi. */
  duration: number;
  timbre: Timbre;
}

export type IntervalPlayback = 'ascending' | 'descending' | 'harmonic';

interface Voice {
  /** Sorgenti (oscillatori, rumore) da avviare e fermare insieme. */
  sources: AudioScheduledSourceNode[];
  /** Nodi intermedi da scollegare a fine nota. */
  nodes: AudioNode[];
  gain: GainNode;
  endTime: number;
}

interface VoiceSources {
  /** Da avviare con la nota. */
  sources: AudioScheduledSourceNode[];
  /** Già avviate e fermate da sé (colpo di martelletto): contano solo per pulizia e stop. */
  oneShots: AudioScheduledSourceNode[];
  nodes: AudioNode[];
}

const MIN_GAIN = 0.0001;
const GAP_BETWEEN_NOTES = 0.12;

type AudioContextCtor = typeof AudioContext;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
const voices = new Set<Voice>();
let lifecycleBound = false;
let noiseBuffer: AudioBuffer | null = null;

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
  for (const src of voice.sources) {
    src.onended = null;
    src.disconnect();
  }
  for (const node of voice.nodes) node.disconnect();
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
    for (const src of voice.sources) {
      try {
        src.stop(now + 0.04);
      } catch {
        // già fermato
      }
    }
    voice.endTime = now + 0.04;
  }
}

/** Rumore bianco condiviso per il colpo di martelletto (creato una sola volta). */
function getNoiseBuffer(context: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === context.sampleRate) return noiseBuffer;
  const length = Math.floor(context.sampleRate * 0.25);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  noiseBuffer = buffer;
  return buffer;
}

/** Riduce le parziali quando suonano molte note insieme, per contenere il carico su mobile. */
function partialBudget(): number {
  const active = voices.size;
  if (active >= 8) return 4;
  if (active >= 4) return 7;
  return MAX_PIANO_PARTIALS;
}

/**
 * Pianoforte: parziali inarmoniche con decadimento proprio (il timbro si scurisce nel tempo),
 * cori leggermente scordati sulle prime parziali e un breve colpo di martelletto.
 * L'inviluppo di `gain` gestisce solo attacco e smorzatori.
 */
function buildPianoSources(
  context: AudioContext,
  gain: GainNode,
  midi: number,
  start: number,
): VoiceSources {
  const spec = pianoVoice(midi, midiToFrequency(midi), {
    sampleRate: context.sampleRate,
    maxPartials: partialBudget(),
  });
  const sources: AudioScheduledSourceNode[] = [];
  const nodes: AudioNode[] = [];

  for (const partial of spec.partials) {
    const pg = context.createGain();
    const twin = partial.unisonDetuneCents > 0;
    const level = (spec.level * partial.gain) / (twin ? 2 : 1);
    const pgain = pg.gain;
    pgain.setValueAtTime(level, start);
    pgain.setTargetAtTime(level * partial.aftersoundLevel, start, partial.promptDecay);
    pgain.setTargetAtTime(0, start + 3 * partial.promptDecay, partial.sustainDecay);
    pg.connect(gain);
    nodes.push(pg);

    const detunes = twin ? [-partial.unisonDetuneCents, partial.unisonDetuneCents] : [0];
    for (const detune of detunes) {
      const osc = context.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = partial.frequency;
      osc.detune.value = detune;
      osc.connect(pg);
      sources.push(osc);
    }
  }

  const { hammer } = spec;
  const noise = context.createBufferSource();
  noise.buffer = getNoiseBuffer(context);
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = hammer.frequency;
  filter.Q.value = hammer.q;
  const hg = context.createGain();
  hg.gain.setValueAtTime(hammer.gain, start);
  hg.gain.setTargetAtTime(0, start, hammer.decay);
  noise.connect(filter);
  filter.connect(hg);
  hg.connect(gain);
  // il rumore si ferma da solo dopo il colpo, senza attendere la fine della nota
  noise.start(start);
  noise.stop(start + hammer.decay * 8);
  nodes.push(filter, hg);

  return { sources, oneShots: [noise], nodes };
}

/** Crea (senza avviarle) le sorgenti di una nota e le collega a `gain`. */
function buildSources(
  context: AudioContext,
  gain: GainNode,
  midi: number,
  timbre: Timbre,
  start: number,
): VoiceSources {
  if (timbre === 'piano') return buildPianoSources(context, gain, midi, start);
  const osc = context.createOscillator();
  osc.type = timbre;
  osc.frequency.value = midiToFrequency(midi);
  osc.connect(gain);
  return { sources: [osc], oneShots: [], nodes: [] };
}

/** Durata dello smorzamento finale di una nota. */
function releaseFor(timbre: Timbre, midi: number): number {
  return timbre === 'piano' ? releaseTime(midi) : ENVELOPES[timbre].release;
}

/**
 * Crea la voce, avvia le sorgenti e la libera quando tutte sono terminate.
 * Con `stopAt` null la nota resta attiva finché non viene fermata.
 */
function startVoice(
  { sources, oneShots, nodes }: VoiceSources,
  gain: GainNode,
  start: number,
  stopAt: number | null,
): Voice {
  const voice: Voice = { sources: [...sources, ...oneShots], nodes, gain, endTime: stopAt ?? Infinity };
  voices.add(voice);
  let remaining = voice.sources.length;
  for (const src of voice.sources) {
    src.onended = () => {
      remaining -= 1;
      if (remaining <= 0) releaseVoice(voice);
    };
  }
  for (const src of sources) {
    src.start(start);
    if (stopAt !== null) src.stop(stopAt);
  }
  return voice;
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
  const gain = context.createGain();
  const g = gain.gain;

  const attackEnd = start + env.attack;
  const decayEnd = attackEnd + env.decay;
  const releaseStart = Math.max(attackEnd, start + duration);
  const end = releaseStart + releaseFor(timbre, midi);

  g.setValueAtTime(MIN_GAIN, start);
  g.exponentialRampToValueAtTime(peak, attackEnd);
  if (timbre === 'piano') {
    // il decadimento naturale è nelle parziali; qui solo il tasto tenuto e gli smorzatori
    g.setValueAtTime(peak, releaseStart);
  } else if (decayEnd < releaseStart) {
    g.exponentialRampToValueAtTime(Math.max(peak * env.sustain, MIN_GAIN), decayEnd);
    g.setValueAtTime(Math.max(peak * env.sustain, MIN_GAIN), releaseStart);
  }
  g.exponentialRampToValueAtTime(MIN_GAIN, end);
  gain.connect(destination);

  startVoice(buildSources(context, gain, midi, timbre, start), gain, start, end + 0.02);
}

/** Riproduce una singola nota. Restituisce la durata totale in secondi. */
export async function playNote(midi: number, options: PlayOptions): Promise<number> {
  const context = getContext();
  await ensureRunning(context);
  if (!master) return 0;
  const start = context.currentTime + 0.03;
  scheduleNote(context, master, midi, start, options.duration, peakGain(options.volume, 1), options.timbre);
  return options.duration + releaseFor(options.timbre, midi);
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
  const release = Math.max(releaseFor(timbre, firstMidi), releaseFor(timbre, secondMidi));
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

/**
 * Riproduce una sequenza di note una dopo l'altra (scala di passaggio, confronto tra nota cantata e
 * nota giusta). Interrompe eventuali note in corso. Restituisce la durata totale in secondi.
 */
export async function playSequence(midis: readonly number[], options: PlayOptions): Promise<number> {
  const context = getContext();
  stopAll();
  await ensureRunning(context);
  const last = midis[midis.length - 1];
  if (!master || last === undefined) return 0;

  const { duration, timbre, volume } = options;
  const peak = peakGain(volume, 1);
  const t0 = context.currentTime + 0.06;
  midis.forEach((midi, i) => {
    scheduleNote(context, master as GainNode, midi, t0 + i * (duration + GAP_BETWEEN_NOTES), duration, peak, timbre);
  });
  return midis.length * (duration + GAP_BETWEEN_NOTES) - GAP_BETWEEN_NOTES + releaseFor(timbre, last);
}

/** Nota tenuta finché non viene rilasciata (tastiera del pianoforte). */
export interface HeldNote {
  /** Idempotente. */
  release(): void;
}

/** Margine di dinamica per accordi di più dita. */
const HELD_HEADROOM = 2;
/** Durata minima (s) dal tocco prima di rilasciare: un tap brevissimo suona comunque abbastanza a lungo. */
const HELD_RELEASE = 0.35;
const HELD_MIN_SOUND = 0.45;

/**
 * Avvia una nota che suona finché non si chiama `release()`. Da usare da un gestore di evento utente.
 * Restituisce null se Web Audio non è disponibile.
 */
export function startHeldNote(midi: number, options: Pick<PlayOptions, 'volume' | 'timbre'>): HeldNote | null {
  if (!isAudioSupported()) return null;
  const context = getContext();
  if (context.state !== 'running') void ensureRunning(context);
  if (!master) return null;

  const { timbre } = options;
  const env = ENVELOPES[timbre];
  const peak = peakGain(options.volume, HELD_HEADROOM);
  const start = context.currentTime + 0.01;
  const attackEnd = start + env.attack;
  const decayEnd = attackEnd + env.decay;

  const gain = context.createGain();
  const g = gain.gain;
  g.setValueAtTime(MIN_GAIN, start);
  g.exponentialRampToValueAtTime(peak, attackEnd);
  // pianoforte: il suono si smorza da solo nelle parziali anche a tasto premuto
  if (timbre !== 'piano') g.exponentialRampToValueAtTime(Math.max(peak * env.sustain, MIN_GAIN), decayEnd);
  gain.connect(master);

  const voice = startVoice(buildSources(context, gain, midi, timbre, start), gain, start, null);

  let released = false;
  const doRelease = (): void => {
    const now = context.currentTime;
    const end = now + Math.max(releaseFor(timbre, midi), HELD_RELEASE);
    g.cancelScheduledValues(now);
    g.setValueAtTime(Math.max(g.value, MIN_GAIN), now);
    g.exponentialRampToValueAtTime(MIN_GAIN, end);
    for (const src of voice.sources) {
      try {
        src.stop(end + 0.02);
      } catch {
        // già fermato
      }
    }
    voice.endTime = end;
  };

  return {
    release() {
      if (released) return;
      released = true;
      // Un tocco brevissimo lascia comunque suonare la nota per un tempo minimo, altrimenti non si sentirebbe.
      const wait = (start + HELD_MIN_SOUND - context.currentTime) * 1000;
      if (wait > 0) window.setTimeout(doRelease, wait);
      else doRelease();
    },
  };
}
