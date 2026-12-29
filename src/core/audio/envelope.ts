/**
 * Envelopes and timing of the synthesized notes, pure: the engine (`engine.ts`) turns them into
 * AudioParam automation, so the points and durations here are what is heard. Also the playback rules
 * that need no Web Audio: the piano's partial budget by polyphony (live, or per note of a schedule
 * planned up front), how many held keys sound at once, the notes a schedule can play, its total and the cadence timbre.
 */
import type { Timbre } from '../settings/logic/settings';
import { MAX_PIANO_PARTIALS, releaseTime } from '../../shared/audio/piano';

export interface Envelope {
  attack: number;
  decay: number;
  /** Sustain level relative to the peak (0–1). */
  sustain: number;
  release: number;
}

/** How a note sounds: a timbre of the settings, or the soft sliding tone (`PlacedNote.slide`), which nobody chooses. */
export type Sound = Timbre | 'slide';

/**
 * Short ADSR envelopes, in seconds. For the piano only the attack applies:
 * decay (per partial) and release depend on the register and live in `piano.ts`. The sliding tone swells in and fades out.
 */
export const ENVELOPES: Record<Sound, Envelope> = {
  sine: { attack: 0.015, decay: 0.12, sustain: 0.7, release: 0.12 },
  triangle: { attack: 0.012, decay: 0.12, sustain: 0.65, release: 0.12 },
  piano: { attack: 0.004, decay: 0, sustain: 1, release: 0.18 },
  slide: { attack: 0.2, decay: 0.2, sustain: 0.8, release: 0.25 },
};

/** Silence between two notes played one after the other (s). */
export const GAP_BETWEEN_NOTES = 0.12;
/** The notes of a harmonic interval last this many times the note duration. */
export const HARMONIC_LENGTH = 1.6;

/** Duration of a note's final release (s): by register for the piano. */
export function noteRelease(timbre: Sound, midi: number): number {
  return timbre === 'piano' ? releaseTime(midi) : ENVELOPES[timbre].release;
}

/** Times (s, on the audio clock) of the start of a note: from silence to the peak, then down to the sustain level. */
export interface AttackSchedule {
  start: number;
  /** The gain reaches the peak. */
  attackEnd: number;
  /**
   * The gain reaches the sustain level. Absent for the piano, whose decay is in its partials, and
   * for a note whose release starts before.
   */
  decayEnd?: number;
}

/** The whole gain schedule of a note of known duration: the level is held until `releaseStart`, then fades out by `end`. */
export interface NoteSchedule extends AttackSchedule {
  releaseStart: number;
  end: number;
}

/** The attack of a note; a held note (no `releaseStart`) always decays to the sustain level, except the piano. */
export function attackSchedule(timbre: Sound, start: number, releaseStart = Number.POSITIVE_INFINITY): AttackSchedule {
  const env = ENVELOPES[timbre];
  const attackEnd = start + env.attack;
  const decayEnd = attackEnd + env.decay;
  return timbre === 'piano' || decayEnd >= releaseStart ? { start, attackEnd } : { start, attackEnd, decayEnd };
}

/** The gain schedule of a note lasting `duration` (at least its attack), with a release of `release` seconds. */
export function noteSchedule(timbre: Sound, start: number, duration: number, release: number): NoteSchedule {
  const releaseStart = Math.max(start + ENVELOPES[timbre].attack, start + duration);
  return { ...attackSchedule(timbre, start, releaseStart), releaseStart, end: releaseStart + release };
}

/** Peak headroom for the two notes of a harmonic interval. */
const HARMONIC_HEADROOM = 1.6;

/** The same key presses drive the audio scheduler and the interval keyboard. */
export function intervalNotes(first: number, second: number, harmonic: boolean, duration: number): PlacedNote[] {
  if (!harmonic) return sequenceNotes([first, second], duration);
  return [first, second].map((midi) => ({
    midi, at: 0, duration: duration * HARMONIC_LENGTH, gain: 1 / HARMONIC_HEADROOM,
  }));
}

/** Sequential attacks are spaced by the held duration plus the gap, regardless of release. */
export function sequenceNotes(midis: readonly number[], duration: number): PlacedNote[] {
  return midis.map((midi, i) => ({ midi, at: i * (duration + GAP_BETWEEN_NOTES), duration }));
}

/**
 * Piano partials for a note that starts while `sounding` other notes sound: all 10, 7 from 4 other
 * notes, 4 from 8, to stay light on mobile.
 */
export function partialBudget(sounding: number): number {
  if (sounding >= 8) return 4;
  if (sounding >= 4) return 7;
  return MAX_PIANO_PARTIALS;
}

/**
 * Held keys that sound together. A quick slide leaves many short notes behind it, each with its minimum duration and release:
 * past this number the oldest key already released is cut off, never one that is still down.
 */
export const MAX_KEY_VOICES = 8;

/**
 * A note placed in a schedule: onset `at` and held time `duration` (s from the schedule's start; the
 * release follows), `gain` relative to a single note.
 */
export interface PlacedNote {
  midi: number;
  at: number;
  duration: number;
  gain?: number;
  /**
   * The pitch slides from `midi` through these points (`at`: s from the onset), evenly in pitch between two of them, as one
   * soft tone in place of the timbre.
   */
  slide?: readonly { midi: number; at: number }[];
}

/** Times closer than this (s) are the same instant: sums of seconds are not exact. */
const SAME_INSTANT = 1e-6;

/** The notes that can be scheduled: finite pitch, gain, onset and held time, the last two not negative. */
export function playableNotes<N extends PlacedNote>(notes: readonly N[]): N[] {
  return notes.filter(
    ({ midi, at, duration, gain = 1 }) =>
      Number.isFinite(midi) && Number.isFinite(gain) && [at, duration].every((t) => Number.isFinite(t) && t >= 0),
  );
}

/**
 * When each note of a schedule has finished sounding (s from the schedule's start), as the engine plays
 * it (`noteSchedule`: held at least for its attack, then its release).
 */
function noteEnds<N extends PlacedNote>(notes: readonly N[], timbreOf: (note: N) => Sound): number[] {
  return notes.map((note) => {
    const timbre = timbreOf(note);
    return noteSchedule(timbre, note.at, note.duration, noteRelease(timbre, note.midi)).end;
  });
}

/**
 * The partial budget of each note of a schedule built up front: the other notes sounding at its onset
 * (release tails included; one that ends then, within `SAME_INSTANT`, does not count), mapped by
 * `partialBudget`. Counting voices as they are created would also count every later note of the
 * schedule, so a cadence would starve its last chords. Notes starting together count each other,
 * whatever their order.
 */
export function overlapBudget<N extends PlacedNote>(notes: readonly N[], timbreOf: (note: N) => Sound): number[] {
  const ends = noteEnds(notes, timbreOf);
  return notes.map((note, i) => {
    const sounding = notes.filter(
      (other, j) => j !== i && other.at <= note.at + SAME_INSTANT && note.at < (ends[j] ?? 0) - SAME_INSTANT,
    ).length;
    return partialBudget(sounding);
  });
}

/** How long a schedule sounds, from its start to the end of its last release (s; 0 when empty). */
export function scheduleTotal<N extends PlacedNote>(notes: readonly N[], timbreOf: (note: N) => Sound): number {
  return Math.max(0, ...noteEnds(notes, timbreOf));
}

/** G3 is the lowest note that keeps the sine timbre in an Intervals question (D15). */
export const AUDIBLE_MIN_MIDI = 55;

export function audibleTimbre(timbre: Timbre, lowestMidi: number): Timbre {
  return timbre === 'sine' && lowestMidi < AUDIBLE_MIN_MIDI ? 'triangle' : timbre;
}

/**
 * The timbre of a cadence's chords (decision D15): a sine bass (G2–C♯4) is nearly inaudible on phone
 * speakers, so sine plays as triangle, whose harmonics carry it; piano and triangle stay. Only the
 * cadence: the question note and every other note keep the user's timbre.
 */
export function cadenceTimbre(timbre: Timbre): Timbre {
  return timbre === 'sine' ? 'triangle' : timbre;
}
