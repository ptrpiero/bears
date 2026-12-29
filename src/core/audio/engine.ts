/**
 * Playback engine (Web Audio, no audio files): a single AudioContext created lazily, with a master gain
 * and a compressor; every sounding note is a voice in the `voices` set, so `stopAll` can silence them
 * all. `unlockAudio` must run inside a user gesture (mobile autoplay policy). Timbres are `sine`,
 * `triangle` and `piano` (the model in `piano.ts`, with fewer partials per note as polyphony grows,
 * to stay light on mobile). A note with a `slide` ignores them: it is one soft tone, a triangle (a sine is
 * nearly inaudible low on a phone), whose pitch moves. Engine unit tests use a fake context; end-to-end
 * tests run Web Audio.
 *
 * `playSchedule` plays any set of overlapping notes (a cadence's chords, then the question note) with
 * one call; the caller builds the notes, the engine knows nothing about cadences. Its notes are voices
 * from the moment they are scheduled, even those starting seconds later, so `stopAll` (Home, page
 * leave, the next playback) and the `visibilitychange` handler (background) cancel them too: a stop
 * time before a source's start means it never sounds. `stopAll` also bumps `generation`, so a playback
 * still waiting for the context to resume when it is stopped schedules nothing.
 *
 * Held keys (`startHeldNote`) share at most `MAX_KEY_VOICES` voices, unless more are down at once, so that a slide over
 * the Piano piles up neither nodes nor level.
 *
 * Gain staging: a single note peaks at `peakGain(volume, 1)` (0.9 at volume 1), then `master` (0.8) and
 * the compressor (threshold −12 dB, knee 12 dB, ratio 4:1). The caller sets the content gains; the
 * functional domain gives each voice of a four-voice chord a `gain` of 0.5 (1/√4), which sums at worst
 * (all voices in phase) to 4 · 0.5 · 0.9 · 0.8 = 1.44 (+3.2 dBFS) before the compressor. Its static curve
 * brings that to about −8 dBFS (−9 dB at the knee's end, then 3.2 dB / 4: the figure in engineering.md
 * §1.1.4, which leaves out the makeup gain); the compressor's automatic makeup gain (Web Audio spec:
 * (1 / full-range gain)^0.6, about +5.4 dB with these settings) raises it to about −3 dBFS at the output.
 * Either way, no hard clipping at volume 1. That is less than a five-finger chord on the Piano page
 * (5 · 0.45 · 0.8 = 1.8). A question note at the same 0.5 peaks at 0.36, the soprano's level. `gain` is
 * clamped to 0–1, so no note is louder than a single note.
 */
import type { Timbre } from '../settings/logic/settings';
import {
  audioIsHidden,
  getAudioContextCtor,
  needsResume,
  onContextStateChange,
  onFirstGesture,
  resumeForPlayback,
  resumeWithin,
  setAudioSession,
} from '../../shared/audio/context';
import {
  attackSchedule,
  audibleTimbre,
  ENVELOPES,
  intervalNotes,
  MAX_KEY_VOICES,
  noteRelease,
  noteSchedule,
  overlapBudget,
  partialBudget,
  scheduleTotal,
  sequenceNotes,
  playableNotes,
  type AttackSchedule,
  type PlacedNote,
  type Sound,
} from './envelope';
import { midiToFrequency } from '../../shared/audio/midi';
import { pianoVoice } from '../../shared/audio/piano';

export interface PlayOptions {
  /** 0–1 */
  volume: number;
  /** Seconds. */
  duration: number;
  timbre: Timbre;
}

export type IntervalPlayback = 'ascending' | 'descending' | 'harmonic';

/**
 * A note of `playSchedule`: onset `at` and held time `duration` (s from the schedule's start, the release
 * follows), `gain` relative to a single note, 0–1 (default 1; 0.5 per voice of a four-voice chord). Any
 * number of them may overlap (chords, sequences of chords).
 */
export interface ScheduledNote extends PlacedNote {
  /** Replaces the call's timbre for this note (a cadence's chords: `cadenceTimbre(timbre)`). */
  timbre?: Timbre;
}

export interface ScheduleResult {
  /** How long the schedule sounds, last release included (s). */
  total: number;
  /** When its start reaches the speaker, in ms from when the promise resolves: lead plus output latency. */
  startsInMs: number;
}

interface Voice {
  /** Sources (oscillators, noise) started and stopped together. */
  sources: AudioScheduledSourceNode[];
  /** Intermediate nodes to disconnect when the note ends. */
  nodes: AudioNode[];
  gain: GainNode;
  stopped?: boolean;
  /** Only for a held key: when it starts, and whether it is still down. */
  key?: { start: number; down: boolean };
}

interface VoiceSources {
  /** Started with the note. */
  sources: AudioScheduledSourceNode[];
  /** Already started and stopping by themselves (hammer knock): they count only for cleanup and stop. */
  oneShots: AudioScheduledSourceNode[];
  nodes: AudioNode[];
}

const MIN_GAIN = 0.0001;
/** `stopAll`: the fade-out, and when the sources stop (s from now). */
const STOP_ALL_FADE = 0.03;
const STOP_ALL_END = 0.04;
/** Playback that first stops every note starts this long from now (s), after the `stopAll` fade. */
const STOPPED_LEAD = 0.06;
/**
 * `playSchedule` adds this much lead per note (s): its notes are all built before the first one starts
 * (a piano note is about 25 nodes), so a 20-note cadence starts 40 ms later, enough for a slow phone to
 * build them before the first chord's attack.
 */
const LEAD_PER_NOTE = 0.002;
/** The sources of a note stop this long after its gain has faded out (s). */
const STOP_AFTER_FADE = 0.02;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
const voices = new Set<Voice>();
/** Bumped by `stopAll`: a playback that finds it changed after waiting for the context is cancelled. */
let generation = 0;
let lifecycleBound = false;
let noiseBuffer: AudioBuffer | null = null;
let suspendedByUs = false;
let recovery = new AbortController();
let resuming: Promise<boolean> | undefined;
let cancelGesture: (() => void) | undefined;
const waitingKeys = new Set<() => void>();
const lostListeners = new Set<() => void>();

export function isAudioSupported(): boolean {
  return getAudioContextCtor() !== null;
}

/** Calls `listener` when a call or another app takes the audio while the page stays visible: what was playing is cut. Returns the way to stop. */
export function onPlaybackLost(listener: () => void): () => void {
  lostListeners.add(listener);
  return () => void lostListeners.delete(listener);
}

function clearGesture(): void {
  cancelGesture?.();
  cancelGesture = undefined;
}

function startWaitingKeys(): void {
  clearGesture();
  for (const start of waitingKeys) start();
  waitingKeys.clear();
}

/** Bounded automatic recovery, shared by the lifecycle and the Piano. */
function recover(context: AudioContext): Promise<boolean> {
  if (resuming) return resuming;
  const { signal } = recovery;
  const attempt = resumeWithin(context, undefined, signal).then((running) => {
    if (signal.aborted) return false;
    resuming = undefined;
    if (running && context.state === 'running' && !audioIsHidden()) {
      startWaitingKeys();
      return true;
    }
    if (needsResume(context) && !audioIsHidden()) armGesture(context);
    return false;
  });
  resuming = attempt;
  return attempt;
}

function armGesture(context: AudioContext): void {
  if (cancelGesture) return;
  cancelGesture = onFirstGesture(() => {
    cancelGesture = undefined;
    void resumeWithin(context, undefined, recovery.signal);
  });
}

function watchPlayback(context: AudioContext): void {
  let wasRunning = context.state === 'running';
  onContextStateChange(context, () => {
    const lost = wasRunning && needsResume(context);
    wasRunning = context.state === 'running';
    if (suspendedByUs || audioIsHidden()) return;
    if (wasRunning) startWaitingKeys();
    if (lost) {
      stopAll();
      // They may stop sounds of their own, which would cancel a recovery under way.
      for (const listener of lostListeners) listener();
      void recover(context);
    }
  });
}

function bindLifecycle(): void {
  if (lifecycleBound || typeof document === 'undefined') return;
  lifecycleBound = true;
  document.addEventListener('visibilitychange', () => {
    const context = ctx;
    if (!context) return;
    suspendedByUs = audioIsHidden();
    if (suspendedByUs) {
      stopAll();
      // If returning before suspend settles, recover once it does.
      void context.suspend().then(() => {
        if (!audioIsHidden() && needsResume(context)) void recover(context);
      }, () => undefined);
    } else if (needsResume(context)) {
      void recover(context);
    }
  });
}

function getContext(): AudioContext {
  if (ctx) return ctx;
  const Ctor = getAudioContextCtor();
  if (!Ctor) throw new Error('Web Audio API not supported');
  // With "playback" Web Audio ignores the iOS silent switch. The tuner can already be capturing.
  setAudioSession('playback', true);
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

  watchPlayback(ctx);
  bindLifecycle();
  return ctx;
}

async function resumeUnlessStopped(context: AudioContext): Promise<'stopped' | 'ready' | 'blocked'> {
  const current = generation;
  if (audioIsHidden()) return 'stopped';
  const ready = await resumeForPlayback(context, recovery.signal);
  if (current !== generation || audioIsHidden()) return 'stopped';
  if (!ready || context.state === 'interrupted' || context.state === 'closed') {
    if (needsResume(context)) armGesture(context);
    return 'blocked';
  }
  if (context.state === 'suspended') armGesture(context);
  return 'ready';
}

/**
 * To be called inside a user event handler (tap/click): creates and unlocks
 * the AudioContext. On iOS it also plays a silent buffer to unlock it.
 */
export async function unlockAudio(): Promise<boolean> {
  if (!isAudioSupported() || audioIsHidden()) return false;
  const context = getContext();
  try {
    const buffer = context.createBuffer(1, 1, context.sampleRate);
    const src = context.createBufferSource();
    src.buffer = buffer;
    src.connect(context.destination);
    src.onended = () => src.disconnect();
    src.start(0);
  } catch {
    // ignored
  }
  return recover(context);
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

/** Fades a voice out from its current level by `end` and stops its sources at `stopAt`. */
function fadeOutVoice(voice: Voice, now: number, end: number, stopAt: number): void {
  const g = voice.gain.gain;
  g.cancelScheduledValues(now);
  g.setValueAtTime(Math.max(g.value, MIN_GAIN), now);
  g.exponentialRampToValueAtTime(MIN_GAIN, end);
  for (const src of voice.sources) {
    try {
      src.stop(stopAt);
    } catch {
      // already stopped
    }
  }
}

/** Stops every note at once (with a short ramp to avoid clicks), and any playback not scheduled yet. */
export function stopAll(): void {
  generation += 1;
  recovery.abort();
  recovery = new AbortController();
  resuming = undefined;
  clearGesture();
  waitingKeys.clear();
  if (!ctx) return;
  const now = ctx.currentTime;
  const silent = ctx.state !== 'running' || audioIsHidden();
  for (const voice of voices) {
    voice.stopped = true;
    if (silent) {
      // A suspended audio clock cannot run a fade. Disconnect before it starts moving again.
      fadeOutVoice(voice, now, now, now);
      releaseVoice(voice);
    } else {
      fadeOutVoice(voice, now, now + STOP_ALL_FADE, now + STOP_ALL_END);
    }
  }
}

/** Shared white noise for the hammer knock (created only once). */
function getNoiseBuffer(context: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === context.sampleRate) return noiseBuffer;
  const length = Math.floor(context.sampleRate * 0.25);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  noiseBuffer = buffer;
  return buffer;
}

/**
 * Piano: inharmonic partials with their own decay (the timbre darkens over time),
 * slightly detuned choirs on the first partials and a short hammer knock.
 * The `gain` envelope handles only the attack and the dampers. Without `maxPartials` the budget
 * follows the voices sounding now, which suits notes that start at once.
 */
function buildPianoSources(
  context: AudioContext,
  gain: GainNode,
  midi: number,
  start: number,
  maxPartials = partialBudget(voices.size),
): VoiceSources {
  const spec = pianoVoice(midi, midiToFrequency(midi), { sampleRate: context.sampleRate, maxPartials });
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
  // the noise stops by itself after the knock, without waiting for the end of the note
  noise.start(start);
  noise.stop(start + hammer.decay * 8);
  nodes.push(filter, hg);

  return { sources, oneShots: [noise], nodes };
}

/** Creates (without starting them) a note's sources and connects them to `gain`. */
function buildSources(
  context: AudioContext,
  gain: GainNode,
  midi: number,
  timbre: Sound,
  start: number,
  maxPartials?: number,
  slide?: PlacedNote['slide'],
): VoiceSources {
  if (timbre === 'piano') return buildPianoSources(context, gain, midi, start, maxPartials);
  const osc = context.createOscillator();
  osc.type = timbre === 'slide' ? 'triangle' : timbre;
  osc.frequency.value = midiToFrequency(midi);
  if (slide) {
    osc.frequency.setValueAtTime(midiToFrequency(midi), start);
    for (const point of slide) osc.frequency.exponentialRampToValueAtTime(midiToFrequency(point.midi), start + point.at);
  }
  osc.connect(gain);
  return { sources: [osc], oneShots: [], nodes: [] };
}

/**
 * Creates the voice, starts its sources and frees it when they have all ended.
 * With `stopAt` null the note stays on until it is stopped.
 */
function startVoice(
  { sources, oneShots, nodes }: VoiceSources,
  gain: GainNode,
  start: number,
  stopAt: number | null,
): Voice {
  const voice: Voice = { sources: [...sources, ...oneShots], nodes, gain };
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

/** Silence → peak → (sustain level), as scheduled by `attackSchedule`. */
function applyAttack(g: AudioParam, schedule: AttackSchedule, peak: number, sustain: number): void {
  g.setValueAtTime(MIN_GAIN, schedule.start);
  g.exponentialRampToValueAtTime(peak, schedule.attackEnd);
  if (schedule.decayEnd !== undefined) g.exponentialRampToValueAtTime(Math.max(peak * sustain, MIN_GAIN), schedule.decayEnd);
}

function scheduleNote(
  context: AudioContext,
  destination: AudioNode,
  midi: number,
  start: number,
  duration: number,
  peak: number,
  timbre: Sound,
  maxPartials?: number,
  slide?: PlacedNote['slide'],
): Voice {
  const { sustain } = ENVELOPES[timbre];
  const gain = context.createGain();
  const g = gain.gain;
  const schedule = noteSchedule(timbre, start, duration, noteRelease(timbre, midi));

  applyAttack(g, schedule, peak, sustain);
  if (timbre === 'piano') {
    // the natural decay is in the partials; here only the held key and the dampers
    g.setValueAtTime(peak, schedule.releaseStart);
  } else if (schedule.decayEnd !== undefined) {
    g.setValueAtTime(Math.max(peak * sustain, MIN_GAIN), schedule.releaseStart);
  }
  g.exponentialRampToValueAtTime(MIN_GAIN, schedule.end);
  gain.connect(destination);

  return startVoice(buildSources(context, gain, midi, timbre, start, maxPartials, slide), gain, start, schedule.end + STOP_AFTER_FADE);
}

/** Single notes use the same lead, cancellation and speaker clock as intervals. */
export function playNote(midi: number, options: PlayOptions): Promise<ScheduleResult> {
  return playSchedule([{ midi, at: 0, duration: options.duration }], options);
}

function peakGain(volume: number, simultaneous: number): number {
  // simple perceptual curve + headroom for simultaneous notes
  const v = Math.min(1, Math.max(0, volume));
  return Math.max(MIN_GAIN, (v * v * 0.9) / simultaneous);
}

/**
 * Shared scheduler adds 2 ms of preparation per note (4 ms per interval) and budgets
 * piano partials by overlap. The returned speaker delay includes this lead.
 */
export function playInterval(
  firstMidi: number,
  secondMidi: number,
  playback: IntervalPlayback,
  options: PlayOptions,
): Promise<ScheduleResult> {
  const timbre = audibleTimbre(options.timbre, Math.min(firstMidi, secondMidi));
  return playSchedule(intervalNotes(firstMidi, secondMidi, playback === 'harmonic', options.duration), { ...options, timbre });
}

/** Passing scale or sung comparison, with the same speaker clock as an interval. */
export function playSequence(midis: readonly number[], options: PlayOptions): Promise<ScheduleResult> {
  return playSchedule(sequenceNotes(midis, options.duration), options);
}

/**
 * Seconds from the audio clock to the speaker: `outputLatency` where the browser reports it, else
 * `baseLatency`; 0 counts as unreported.
 */
function outputLatency(context: AudioContext): number {
  const { outputLatency: output, baseLatency: base } = context as Partial<Pick<AudioContext, 'outputLatency' | 'baseLatency'>>;
  const latency = output || base || 0;
  return Number.isFinite(latency) && latency > 0 ? latency : 0;
}

/**
 * Plays any set of notes, overlapping or not (chords, sequences of chords), scheduled up front from one
 * start. Stops any notes already playing. Each note gets its own piano partial budget from the notes
 * sounding at its onset (`overlapBudget`), so the last chords of a long schedule are not starved. Notes
 * with a non-finite or negative time, or a non-finite pitch or gain, are skipped (`playableNotes`).
 */
export async function playSchedule(
  notes: readonly ScheduledNote[],
  options: Pick<PlayOptions, 'volume' | 'timbre'>,
): Promise<ScheduleResult> {
  if (audioIsHidden()) return { total: 0, startsInMs: 0 };
  const context = getContext();
  stopAll();
  const destination = master;
  const playable = playableNotes(notes);
  if (!destination || playable.length === 0) return { total: 0, startsInMs: 0 };
  const readiness = await resumeUnlessStopped(context);
  if (readiness === 'stopped') return { total: 0, startsInMs: 0 };
  if (readiness === 'blocked') throw new Error('audio-blocked');

  const timbreOf = (note: ScheduledNote): Sound => (note.slide ? 'slide' : note.timbre ?? options.timbre);
  const budgets = overlapBudget(playable, timbreOf);
  const peak = peakGain(options.volume, 1);
  const t0 = context.currentTime + STOPPED_LEAD + LEAD_PER_NOTE * playable.length;
  playable.forEach((note, i) => {
    const notePeak = Math.max(MIN_GAIN, peak * Math.min(1, Math.max(0, note.gain ?? 1)));
    scheduleNote(context, destination, note.midi, t0 + note.at, note.duration, notePeak, timbreOf(note), budgets[i], note.slide);
  });
  return {
    total: scheduleTotal(playable, timbreOf),
    startsInMs: (t0 - context.currentTime + outputLatency(context)) * 1000,
  };
}

/** A note that can be released before or after it starts. */
export interface HeldNote {
  /** Idempotent. */
  release(): void;
}

interface TimedHold {
  /** Sustain in seconds, before the timbre's release. */
  duration: number;
  /** Speaker timing once scheduled, or null if recovery fails. */
  onScheduled: (timing: ScheduleResult | null) => void;
}

/** Dynamic headroom for multi-finger chords. */
const HELD_HEADROOM = 2;
/** Minimum duration (s) from the touch before releasing: a very short tap still sounds long enough. */
const HELD_RELEASE = 0.35;
const HELD_MIN_SOUND = 0.45;
/** Makes room for one more key (`MAX_KEY_VOICES`). */
function cutOldestKeys(now: number): void {
  const keys = [...voices].filter((voice) => voice.key && !voice.stopped);
  const excess = Math.max(0, keys.length + 1 - MAX_KEY_VOICES);
  for (const voice of keys.filter(({ key }) => !key?.down).slice(0, excess)) {
    voice.stopped = true;
    if (voice.key && voice.key.start <= now) {
      fadeOutVoice(voice, now, now + STOP_ALL_FADE, now + STOP_ALL_END);
    } else {
      // Its gain has no automation yet to fade from: it would click.
      fadeOutVoice(voice, now, now, now);
      releaseVoice(voice);
    }
  }
}

/**
 * Starts a held key or a fixed reference note. To be used from a user event handler.
 * Returns null if Web Audio is not available.
 */
export function startHeldNote(
  midi: number,
  options: Pick<PlayOptions, 'volume' | 'timbre'>,
  fixed?: TimedHold,
): HeldNote | null {
  if (!isAudioSupported() || audioIsHidden()) return null;
  const context = getContext();
  const destination = master;
  if (!destination) return null;

  const { timbre } = options;
  let voice: Voice | undefined;
  let start = 0;
  let released = false;
  const begin = (): void => {
    start = context.currentTime + 0.01;
    const peak = peakGain(options.volume, HELD_HEADROOM);
    if (fixed) {
      voice = scheduleNote(context, destination, midi, start, fixed.duration, peak, timbre);
      fixed.onScheduled({
        total: Math.max(fixed.duration, ENVELOPES[timbre].attack) + noteRelease(timbre, midi),
        startsInMs: (start - context.currentTime + outputLatency(context)) * 1000,
      });
      return;
    }
    cutOldestKeys(context.currentTime);
    const gain = context.createGain();
    // The piano decays by itself in the partials even while the key is held (no decayEnd).
    applyAttack(gain.gain, attackSchedule(timbre, start), peak, ENVELOPES[timbre].sustain);
    gain.connect(destination);
    voice = startVoice(buildSources(context, gain, midi, timbre, start), gain, start, null);
    voice.key = { start, down: true };
  };
  if (context.state === 'running') begin();
  else {
    waitingKeys.add(begin);
    void recover(context).then((running) => {
      if (running || !fixed || released || voice) return;
      waitingKeys.delete(begin);
      fixed.onScheduled(null);
    });
  }

  const doRelease = (): void => {
    if (!voice || voice.stopped || !voices.has(voice)) return;
    const now = context.currentTime;
    const end = now + Math.max(noteRelease(timbre, midi), HELD_RELEASE);
    fadeOutVoice(voice, now, end, end + STOP_AFTER_FADE);
  };

  return {
    release() {
      if (released) return;
      released = true;
      waitingKeys.delete(begin);
      if (!voice || voice.stopped || !voices.has(voice)) return;
      if (fixed) {
        voice.stopped = true;
        const now = context.currentTime;
        const fade = now >= start && context.state === 'running' && !audioIsHidden();
        fadeOutVoice(voice, now, fade ? now + STOP_ALL_FADE : now, fade ? now + STOP_ALL_END : now);
        if (!fade) releaseVoice(voice);
        return;
      }
      if (voice.key) voice.key.down = false;
      // A very short touch still lets the note sound for a minimum time.
      const wait = (start + HELD_MIN_SOUND - context.currentTime) * 1000;
      if (wait > 0) window.setTimeout(doRelease, wait);
      else doRelease();
    },
  };
}
