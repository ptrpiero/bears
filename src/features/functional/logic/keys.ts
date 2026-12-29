/**
 * Keys of the functional domain (musicologist §2.4, §2.5; decision D2).
 *
 * - The tonic is a MIDI note in `TONIC_MIN … TONIC_MAX` (55 … 66, G3 … F♯4): exactly one register per pitch class,
 *   so a tonic MIDI number also names its key. The cadence and the question notes sit around it.
 * - Every round changes key: `pickTonic` draws uniformly from the allowed tonics, excluding the previous round's
 *   pitch class and the two a semitone away (`MIN_KEY_DISTANCE`). Distances are between pitch classes, so G (55)
 *   and F♯ (66) count as neighbours. Keys are not a learning item: no weighting.
 * - Deliberate exception to D2: when the caller's tonics (those whose question notes fit its range) leave none at
 *   least `MIN_KEY_DISTANCE` away, the rule gives way and any of them may come, so a round can always start. Only a
 *   degenerate range (e.g. a very narrow singing range) gets there; the fixed listening range never does.
 * - Singing (phase 4) chooses among tonics in any octave (those whose cadence fits the voice): `pickTonicAnyOctave`
 *   draws the pitch class by the same rule, uniformly, then one of its octaves.
 * - `degreeOfMidi` folds a note onto its degree in a key (answers are judged on degree identity).
 */
import { degreeOfSemitones, type DegreeId } from '../../../core/music/logic/degrees';
import { pick, type Rng } from './random';

export const TONIC_MIN = 55;
export const TONIC_MAX = 66;

/** Every tonic, low to high: one per pitch class. */
export const TONICS: readonly number[] = Array.from({ length: TONIC_MAX - TONIC_MIN + 1 }, (_, i) => TONIC_MIN + i);

/** The next tonic's pitch class is at least this many semitones (around the circle) from the previous one. */
export const MIN_KEY_DISTANCE = 2;

/** Distance between the pitch classes of two MIDI notes, around the circle (0–6). */
export function pitchClassDistance(a: number, b: number): number {
  const d = (((a - b) % 12) + 12) % 12;
  return Math.min(d, 12 - d);
}

/**
 * A tonic for the next round, uniformly among `tonics` (default: all 12) that are at least `MIN_KEY_DISTANCE` from
 * `previous`. `tonics` lets the caller keep only the keys whose question notes fit its range; if none of them is far
 * enough from `previous`, any of them may come (the exception to D2 in the header).
 */
export function pickTonic(previous: number | null, rng: Rng, tonics: readonly number[] = TONICS): number {
  const away = previous === null ? tonics : tonics.filter((t) => pitchClassDistance(t, previous) >= MIN_KEY_DISTANCE);
  return pick(away.length > 0 ? away : tonics, rng);
}

/**
 * `pickTonic` over tonics in any octave (singing): the pitch class first, uniformly among those of `tonics` by the same
 * rule, then one of its octaves in `tonics`, uniformly, so a key with more octaves inside the voice is not more likely.
 */
export function pickTonicAnyOctave(previous: number | null, rng: Rng, tonics: readonly number[]): number {
  const classes = tonics.filter((t, i) => tonics.findIndex((u) => pitchClassDistance(u, t) === 0) === i);
  const chosen = pickTonic(previous, rng, classes);
  return pick(
    tonics.filter((t) => pitchClassDistance(t, chosen) === 0),
    rng,
  );
}

/** The degree of a note in the key of `tonic`, octave-folded. */
export function degreeOfMidi(midi: number, tonic: number): DegreeId {
  return degreeOfSemitones(midi - tonic);
}
