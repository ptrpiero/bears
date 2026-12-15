/**
 * Vocal tuner: nearest note, cents error, smoothing of the reading and detection of a held note.
 * Pure functions for a free or fixed-reference reading, fed with the fractional MIDI pitch of each microphone frame (null = no voice).
 */

import { foldCents } from './singing';

/** The tuner has its own threshold and hysteresis, independent of singing. */
export const TUNER_IN_TUNE_CENTS = 10;
export const TUNER_LEAVE_IN_TUNE_CENTS = 13;
/** Fixed reference sustain (s), post-playback microphone mask (ms), and target release (cents). */
export const TUNER_REFERENCE_S = 2;
export const TUNER_REFERENCE_QUIET_MS = 300;
export const TUNER_REFERENCE_LEAVE_CENTS = 300;

/** Weight of the new reading in the smoothing of the displayed pitch. */
export const TUNER_SMOOTHING = 0.35;
/** A jump larger than this (cents) is a new note: the smoothing restarts from it. */
export const TUNER_JUMP_CENTS = 80;
/** After the voice stops, the last reading stays on screen for this long (ms). */
export const TUNER_HOLD_MS = 700;
/**
 * Half of the tuner chart, in cents. ±50 is half-way to the next semitone, where the nearest note
 * changes, so the whole error range of `nearestNote` fits and nothing is clipped.
 */
export const TUNER_RANGE_CENTS = 50;
/** The pitch trail shows this much of the recent past (ms). */
export const TUNER_TRAIL_MS = 4000;
/** Frames further apart than this (ms) are not joined in the trail. */
export const TUNER_TRAIL_GAP_MS = 250;
/** Screen readers: live pitch feedback (tuner, singing guide) is announced at most this often (ms). */
export const ANNOUNCE_MS = 1000;

/** The last live announcement: its text and when it was made (ms). */
export interface Announcement {
  label: string;
  at: number;
}

export const NO_ANNOUNCEMENT: Readonly<Announcement> = Object.freeze({ label: '', at: Number.NEGATIVE_INFINITY });

/**
 * Live feedback for screen readers: `label` is announced when it differs from the last announcement
 * and at least ANNOUNCE_MS have passed since it. Returns the new announcement, or null to stay quiet.
 */
export function nextAnnouncement(last: Announcement, label: string, time: number): Announcement | null {
  return label !== last.label && time - last.at >= ANNOUNCE_MS ? { label, at: time } : null;
}

export interface NearestNote {
  /** Nearest equal-tempered note (integer MIDI). */
  note: number;
  /** Error from that note, in cents (−50, 50]. */
  cents: number;
}

export function nearestNote(midi: number): NearestNote {
  let note = Math.round(midi);
  let cents = (midi - note) * 100;
  // Math.round(x.5) rounds up: keep the error in (−50, 50].
  if (cents <= -50) {
    note -= 1;
    cents += 100;
  }
  return { note, cents };
}

/** A fixed reference follows pitch class, while a free reading follows the nearest note. */
export function tunerReading(midi: number, target: number | null): NearestNote {
  return target === null ? nearestNote(midi) : { note: target, cents: foldCents((midi - target) * 100) };
}

export type TuneStatus = 'flat' | 'in' | 'sharp';

/** In tune within ±tolerance cents, otherwise flat (too low) or sharp (too high). */
export function tuneStatus(cents: number, tolerance: number): TuneStatus {
  if (Math.abs(cents) <= tolerance) return 'in';
  return cents < 0 ? 'flat' : 'sharp';
}

/** Keep the in-tune state through small excursions on the same note. */
export function tunerTuneStatus(cents: number, previous: TuneStatus | null): TuneStatus {
  // Conversion to fractional MIDI can put an exact boundary a few ulps over the limit.
  return tuneStatus(Math.round(cents * 1e9) / 1e9, previous === 'in' ? TUNER_LEAVE_IN_TUNE_CENTS : TUNER_IN_TUNE_CENTS);
}

export interface TunerState {
  /** Smoothed pitch (fractional MIDI), or null when nothing is shown. */
  midi: number | null;
  /** Time of the last frame with voice (ms). */
  lastVoiceAt: number;
}

export const EMPTY_TUNER: Readonly<TunerState> = Object.freeze({ midi: null, lastVoiceAt: Number.NEGATIVE_INFINITY });

/** Next state of the display after one frame. */
export function updateTuner(state: TunerState, midi: number | null, time: number): TunerState {
  if (midi === null) {
    if (state.midi !== null && time - state.lastVoiceAt > TUNER_HOLD_MS) return { ...EMPTY_TUNER };
    return state;
  }
  if (state.midi === null || Math.abs(midi - state.midi) * 100 > TUNER_JUMP_CENTS) return { midi, lastVoiceAt: time };
  return { midi: state.midi + TUNER_SMOOTHING * (midi - state.midi), lastVoiceAt: time };
}

/** Lane position of the voice, from 0 (bottom) to 1 (top), with the nearest note in the middle. */
export function tunerPosition(cents: number, range = TUNER_RANGE_CENTS): number {
  return Math.min(1, Math.max(0, 0.5 + cents / (2 * range)));
}

/* Pitch trail: the recent cents readings, drawn as a line over time. */

export interface TrailSample {
  time: number;
  /** The note the reading is relative to, or null when there was no voice. */
  note: number | null;
  cents: number;
}

/** A point of the trail: x from 0 (oldest edge) to 1 (now), y from 0 (bottom) to 1 (top). */
export interface TrailPoint {
  x: number;
  y: number;
}

/** Appends one frame (smoothed fractional MIDI, or null) and drops what has scrolled out. */
export function pushTrail(
  trail: readonly TrailSample[],
  midi: number | null,
  time: number,
  windowMs = TUNER_TRAIL_MS,
  target: number | null = null,
): TrailSample[] {
  const sample: TrailSample = midi === null ? { time, note: null, cents: 0 } : { time, ...tunerReading(midi, target) };
  // One sample older than the window is kept, so the line reaches the left edge.
  let first = 0;
  while (first + 1 < trail.length && (trail[first + 1] as TrailSample).time <= time - windowMs) first += 1;
  return [...trail.slice(first), sample];
}

/**
 * The trail as separate lines: a line breaks where the voice stops, where frames are missing and
 * where the nearest note changes (the error jumps from one edge of the chart to the other).
 */
export function trailSegments(
  trail: readonly TrailSample[],
  now: number,
  windowMs = TUNER_TRAIL_MS,
  range = TUNER_RANGE_CENTS,
): TrailPoint[][] {
  const segments: TrailPoint[][] = [];
  let current: TrailPoint[] = [];
  let previous: TrailSample | null = null;
  for (const sample of trail) {
    const joined =
      previous !== null &&
      previous.note !== null &&
      sample.note === previous.note &&
      sample.time - previous.time <= TUNER_TRAIL_GAP_MS;
    if (!joined && current.length > 0) {
      segments.push(current);
      current = [];
    }
    if (sample.note !== null) {
      current.push({ x: 1 - (now - sample.time) / windowMs, y: tunerPosition(sample.cents, range) });
    }
    previous = sample;
  }
  if (current.length > 0) segments.push(current);
  return segments;
}

/* Held note: used to measure the lowest and highest comfortable note of a voice. */

/** A note counts as held when the voice stays within ±HOLD_CENTS of it for HOLD_MS. */
export const HOLD_CENTS = 50;
export const HOLD_MS = 800;
/** Short interruptions (breath, consonants) tolerated while holding. */
export const HOLD_GAP_MS = 200;

export interface HoldState {
  samples: number[];
  start: number;
  last: number;
}

export const EMPTY_HOLD: Readonly<HoldState> = Object.freeze({ samples: [], start: 0, last: 0 });

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? (sorted[mid] as number) : ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2;
}

/**
 * Feeds one frame; `held` is the median pitch (fractional MIDI) once the voice has stayed on one
 * note long enough, otherwise null.
 */
export function updateHold(
  state: HoldState,
  midi: number | null,
  time: number,
): { state: HoldState; held: number | null } {
  if (midi === null) {
    if (state.samples.length > 0 && time - state.last > HOLD_GAP_MS)
      return { state: { ...EMPTY_HOLD, samples: [] }, held: null };
    return { state, held: null };
  }
  const continues =
    state.samples.length > 0 &&
    time - state.last <= HOLD_GAP_MS &&
    Math.abs(midi - median(state.samples)) * 100 <= HOLD_CENTS;
  const next: HoldState = continues
    ? { samples: [...state.samples, midi], start: state.start, last: time }
    : { samples: [midi], start: time, last: time };
  return { state: next, held: next.last - next.start >= HOLD_MS ? median(next.samples) : null };
}

/**
 * How far the current note is towards being held, from 0 to 1 (drawn as the range check's hold
 * ring): it grows while `updateHold` keeps the same note and goes back to 0 when it restarts (a
 * pitch jump beyond HOLD_CENTS, or a gap longer than HOLD_GAP_MS).
 */
export function holdProgress(state: HoldState): number {
  if (state.samples.length === 0) return 0;
  return Math.min(1, (state.last - state.start) / HOLD_MS);
}
