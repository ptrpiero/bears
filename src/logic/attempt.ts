import { foldCents, frequencyToMidi, type SingJudge } from './singing';

/** A microphone reading: pitch as fractional MIDI, or null when there is no voice. */
export interface Sample {
  /** Time in ms (monotonic). */
  time: number;
  midi: number | null;
}

/** A sung note: a stretch of stable voice. */
export interface SungNote {
  start: number;
  end: number;
  /** Median pitch (fractional MIDI). */
  midi: number;
}

/** When recording starts the microphone is ignored for this long (tail of the sound just stopped). */
export const QUIET_AFTER_START_MS = 250;
/** Minimum duration for a note to count (glides between two notes are left out). */
export const MIN_NOTE_MS = 250;
/**
 * Beyond this distance from the median pitch (cents) a new note starts. A typical vibrato
 * of ±60 cents stays in one note. Wide vibrato beyond ±80 cents may split the note.
 */
export const SPLIT_CENTS = 70;
/** Gaps (breath, consonants) tolerated within a note. */
export const MAX_GAP_MS = 150;
/** Silence that ends the attempt after a note. */
export const END_SILENCE_MS = 900;
/** The target note held this long, within the tolerance, ends the attempt at once as a hit. */
export const HIT_HOLD_MS = 2000;
/** Maximum duration of an attempt from the first useful sample. */
export const MAX_ATTEMPT_MS = 15000;
/** Up to how many times the tolerance a missed attempt counts as "close". */
export const CLOSE_FACTOR = 2;
/** Volume (RMS) below which there is no voice; above it, the ring pulses. */
export const VOICE_LEVEL_MAX = 0.12;
/** After how many ms without any voice the user is told that the microphone hears nothing. */
export const NO_VOICE_HINT_MS = 5000;

export function frequencyToSample(time: number, frequency: number | null): Sample {
  return { time, midi: frequency === null ? null : frequencyToMidi(frequency) };
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? (sorted[mid] as number) : ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2;
}

interface Run {
  start: number;
  end: number;
  midis: number[];
  vibratoCenter: number | null;
}

function toNote(run: Run): SungNote {
  return { start: run.start, end: run.end, midi: median(run.midis) };
}

/** Approximately one vibrato cycle. A partial cycle would bias the reference toward one extreme. */
const VIBRATO_WINDOW_MS = 200;

/**
 * Recognize smooth oscillation at the start of a note. The midpoint of two observed extremes
 * is a better starting pitch reference than the median of an incomplete cycle. A sharp jump,
 * monotone glide, or an excursion broader than the split threshold on each side cannot qualify.
 */
function vibratoCenter(samples: readonly Sample[], first: number, start: number, initial: number): number | null {
  let high = initial;
  let low = initial;
  let previous = initial;
  let time = start;
  let trend = 0;
  let turns = 0;
  for (let i = first + 1; i < samples.length; i++) {
    const { time: nextTime, midi } = samples[i]!;
    if (nextTime - start > VIBRATO_WINDOW_MS) break;
    if (midi === null) continue;
    if (nextTime - time > MAX_GAP_MS || Math.abs(midi - previous) * 100 > SPLIT_CENTS) return null;
    const direction = Math.sign(midi - previous);
    if (direction) {
      if (trend && trend !== direction) turns++;
      trend = direction;
    }
    previous = midi;
    time = nextTime;
    high = Math.max(high, midi);
    low = Math.min(low, midi);
  }
  const extent = (high - low) * 100;
  return turns >= 2 && extent > SPLIT_CENTS && extent <= 2 * SPLIT_CENTS ? (low + high) / 2 : null;
}

/**
 * Groups the voiced samples into runs of stable voice: a run goes on while the voice stays within
 * SPLIT_CENTS of its reference pitch and gaps last at most MAX_GAP_MS. Short runs are kept.
 */
function stableRuns(samples: readonly Sample[]): Run[] {
  const runs: Run[] = [];
  let run: Run | null = null;
  for (let i = 0; i < samples.length; i++) {
    const { time, midi } = samples[i]!;
    if (midi === null) continue;
    if (run && time - run.end <= MAX_GAP_MS && Math.abs(midi - (run.vibratoCenter ?? median(run.midis))) * 100 <= SPLIT_CENTS) {
      run.end = time;
      run.midis.push(midi);
    } else {
      run = { start: time, end: time, midis: [midi], vibratoCenter: vibratoCenter(samples, i, time, midi) };
      runs.push(run);
    }
  }
  return runs;
}

const isNote = (run: Run): boolean => run.end - run.start >= MIN_NOTE_MS;

/**
 * Groups the samples into stable notes (`stableRuns`). Notes shorter than MIN_NOTE_MS (glides,
 * noise) are discarded.
 */
export function segmentNotes(samples: readonly Sample[]): SungNote[] {
  return stableRuns(samples).filter(isNote).map(toNote);
}

/**
 * How far the note being sung is towards counting as a note, from 0 to 1 (drawn as the hold ring
 * around the record button). Pitch-neutral, so it tells nothing about the target: it grows with the
 * current stretch of stable voice (the same rule as `segmentNotes`) and is 1 once that stretch has
 * lasted MIN_NOTE_MS. A new note (a jump beyond SPLIT_CENTS, a gap longer than MAX_GAP_MS) starts
 * again from 0; once the voice stops, it stays at 1 if a note was captured (the attempt will
 * evaluate it), else it is 0.
 */
export function noteProgress(samples: readonly Sample[], now: number): number {
  const runs = stableRuns(samples);
  const current = runs[runs.length - 1];
  if (!current) return 0;
  if (now - current.end <= MAX_GAP_MS) return Math.min(1, (current.end - current.start) / MIN_NOTE_MS);
  return runs.some(isNote) ? 1 : 0;
}

/** Time of the last voiced sample, or null if there was never any voice. */
export function lastVoicedTime(samples: readonly Sample[]): number | null {
  for (let i = samples.length - 1; i >= 0; i--) {
    const s = samples[i] as Sample;
    if (s.midi !== null) return s.time;
  }
  return null;
}

export type Placement = 'ok' | 'octaveBelow' | 'octaveAbove' | 'otherDirection';

export type JudgeOptions = { judge: 'class' } | { judge: 'exact'; startMidi: number };

export interface AttemptResult {
  /** Hit: error within the tolerance. */
  hit: boolean;
  /** Hit, close or miss. */
  grade: 'hit' | 'close' | 'miss';
  /** Octave-folded error from the target note, in cents, in (−600, 600] (positive = too high). */
  errorCents: number;
  /** The sung note evaluated (the last stable note), in the octave it was sung in. */
  note: SungNote;
  /** The sung note moved into the target note's octave (fractional MIDI). */
  foldedMidi: number;
  /** Octaves between the target and the sung note after removing the folded error. */
  octaveOffset: number;
  placement: Placement;
  /** The pitch used in the result and comparison. Exact judgment keeps the octave actually sung. */
  displayMidi: number;
}

/** Grade from the pitch error alone: the chosen tolerance is what really counts. */
export function gradeForError(errorCents: number, tolerance: number): 'hit' | 'close' | 'miss' {
  const error = Math.abs(errorCents);
  if (error <= tolerance) return 'hit';
  return error <= CLOSE_FACTOR * tolerance ? 'close' : 'miss';
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Level 0–1 for the ring that pulses with the voice. */
export function voiceLevel(rmsValue: number): number {
  return clamp01(rmsValue / VOICE_LEVEL_MAX);
}

function evaluateNote(note: SungNote, targetMidi: number, tolerance: number, options?: JudgeOptions): AttemptResult {
  const difference = (note.midi - targetMidi) * 100;
  const errorCents = foldCents(difference);
  const octaveOffset = Math.round((difference - errorCents) / 1200);
  const foldedMidi = targetMidi + errorCents / 100;
  let grade = gradeForError(errorCents, tolerance);
  let placement: Placement = 'ok';
  if (options?.judge === 'exact' && octaveOffset !== 0) {
    if (Math.abs(octaveOffset) === 1 && grade === 'hit') {
      grade = 'close';
      const asked = Math.sign(targetMidi - options.startMidi);
      const sung = Math.sign(Math.round(note.midi) - options.startMidi);
      placement = asked * sung === -1 ? 'otherDirection' : octaveOffset > 0 ? 'octaveAbove' : 'octaveBelow';
    } else {
      grade = 'miss';
    }
  }
  return {
    hit: grade === 'hit', grade, errorCents, note, foldedMidi, octaveOffset, placement,
    displayMidi: options?.judge === 'exact' ? note.midi : foldedMidi,
  };
}

/**
 * Evaluates an attempt: only the target note is sung. The last stable note is compared with
 * the target note by pitch class or exact octave, as requested. Any earlier notes (for example the start note,
 * sung to find one's bearings) are ignored. Returns null if there is no note.
 */
export function evaluateAttempt(
  samples: readonly Sample[],
  targetMidi: number,
  tolerance: number,
  options?: JudgeOptions,
): AttemptResult | null {
  const notes = segmentNotes(samples);
  const note = notes[notes.length - 1];
  return note ? evaluateNote(note, targetMidi, tolerance, options) : null;
}

/**
 * The attempt is over: time is up, a note was followed by END_SILENCE_MS of silence, or the
 * last note has lasted HIT_HOLD_MS and is a hit (the user need not stop singing to get the result).
 * Ending on a held hit evaluates the same last note, so `evaluateAttempt` then returns a hit.
 */
export function isAttemptOver(
  samples: readonly Sample[],
  now: number,
  targetMidi: number,
  tolerance: number,
  options?: JudgeOptions,
): boolean {
  const first = samples[0];
  if (!first) return false;
  if (now - first.time >= MAX_ATTEMPT_MS) return true;
  const notes = segmentNotes(samples);
  const last = notes[notes.length - 1];
  if (!last) return false;
  if (last.end - last.start >= HIT_HOLD_MS && evaluateNote(last, targetMidi, tolerance, options).hit) return true;
  const lastVoice = lastVoicedTime(samples);
  return lastVoice !== null && now - lastVoice >= END_SILENCE_MS;
}

/** Extent (cents) of the live guide lane above and below the target note. */
export const GUIDE_RANGE_CENTS = 300;

/**
 * Vertical position in the guide lane, from 0 (bottom) to 1 (top), with the target note
 * in the middle. Class judgment follows the octave being sung. Exact judgment uses the full difference.
 * Beyond GUIDE_RANGE_CENTS the dot stays at the edge.
 */
export function guidePosition(sungMidi: number, targetMidi: number, range = GUIDE_RANGE_CENTS, judge: SingJudge = 'class'): number {
  const difference = (sungMidi - targetMidi) * 100;
  const cents = judge === 'class' ? foldCents(difference) : difference;
  return clamp01(0.5 + cents / (2 * range));
}

/**
 * Inverse of `guidePosition`: the error (cents) a position in the guide lane stands
 * for, clamped to ±range at the edges. Used to describe the guide dot without sight.
 */
export function guideCents(position: number, range = GUIDE_RANGE_CENTS): number {
  return (position - 0.5) * 2 * range;
}

/** Extent of the error gauge, in multiples of the tolerance on each side. */
export const GAUGE_TOLERANCES = 4;

/** Position (0–1, right note in the middle) of the error on the result's horizontal gauge. */
export function gaugePosition(errorCents: number, tolerance: number): number {
  return clamp01(0.5 + errorCents / (2 * GAUGE_TOLERANCES * tolerance));
}
