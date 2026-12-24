/**
 * Cadences that set the key before every question (musicologist §2.1, §2.2; decision D1).
 *
 * - Each cadence starts and ends on I and contains degrees 4 and 7 (plain I–V–I is not used: without 4 the key could
 *   be Lydian). Major: `M-IVVI` I–IV–V–I and `M-iiVI` I–ii6–V–I (all 7 pitch classes), `M-V7I` I–V7–I (pitch
 *   classes 1 3 4 5 7: V7 omits its fifth). Minor (phase 2, #136): `m-ivVi` i–iv–V–i, `m-iiVi` i–ii°6–V–i, `m-V7i` i–V7–i: the same shapes with ♭3 (3 instead of 4) and ♭6 (8
 *   instead of 9). V and V7 keep the raised 7 (harmonic-minor dominant) and every cadence ends on the minor tonic chord
 *   (no Picardy third). Pitch classes: 1 2 ♭3 4 5 ♭6 7 (i–V7–i: 1 ♭3 4 5 7).
 * - Four voices per chord: a bass and three upper voices in close keyboard position, as semitone offsets from the
 *   tonic `T`. Bass `T-12 … T-5`, upper voices `T-1 … T+14`.
 * - Two voicing positions per cadence, so the last soprano note varies: `A` ends on 1 (`T+12`), `B` on 5 (`T+7`).
 *   This keeps "interval from the last top note" from mapping to one degree.
 * - `pickCadence` draws the cadence and the position uniformly; a round keeps them for every replay.
 * - Singing (phase 4, musicologist §1.6): `fittingCadences` lists the cadences and positions whose upper voices all lie
 *   inside the voice range in a given key (the bass is not sung and may lie below it), so the question generator draws
 *   among them. The bass is bounded from below instead (`MIN_BASS_MIDI` in `question.ts`, through `LOWEST_BASS_OFFSET`).
 */
import type { Mode } from '../../../core/music/logic/degrees';
import { pick, type Rng } from './random';

export const CADENCE_IDS = ['M-IVVI', 'M-iiVI', 'M-V7I', 'm-ivVi', 'm-iiVi', 'm-V7i'] as const;

export type CadenceId = (typeof CADENCE_IDS)[number];

export const CADENCE_POSITIONS = ['A', 'B'] as const;

/** `A`: final soprano note 1 (`T+12`); `B`: final soprano note 5 (`T+7`). */
export type CadencePosition = (typeof CADENCE_POSITIONS)[number];

/** A chord as semitone offsets from the tonic: the bass, then the upper voices low to high. */
export interface ChordShape {
  bass: number;
  upper: readonly [number, number, number];
}

export interface Cadence {
  id: CadenceId;
  mode: Mode;
  /** The chords of each position, first to last (the last is the final tonic chord). */
  positions: Readonly<Record<CadencePosition, readonly ChordShape[]>>;
}

const chord = (bass: number, ...upper: [number, number, number]): ChordShape => ({ bass, upper });

const I_A = chord(-12, 4, 7, 12);
const I_B = chord(-12, 0, 4, 7);
const V_A = chord(-5, 2, 7, 11);
const V_B = chord(-5, -1, 2, 7);
const MINOR_I_A = chord(-12, 3, 7, 12);
const MINOR_I_B = chord(-12, 0, 3, 7);

/** The major and minor cadences, voiced as in musicologist §2.2. */
export const CADENCES: readonly Cadence[] = [
  {
    id: 'M-IVVI',
    mode: 'major',
    positions: { A: [I_A, chord(-7, 5, 9, 12), V_A, I_A], B: [I_B, chord(-7, 0, 5, 9), V_B, I_B] },
  },
  {
    id: 'M-iiVI',
    mode: 'major',
    positions: { A: [I_A, chord(-7, 5, 9, 14), V_A, I_A], B: [I_B, chord(-7, 2, 5, 9), V_B, I_B] },
  },
  {
    id: 'M-V7I',
    mode: 'major',
    positions: { A: [I_A, chord(-5, 5, 7, 11), I_A], B: [I_B, chord(-5, -1, 5, 7), I_B] },
  },
  {
    id: 'm-ivVi',
    mode: 'minor',
    positions: {
      A: [MINOR_I_A, chord(-7, 5, 8, 12), V_A, MINOR_I_A],
      B: [MINOR_I_B, chord(-7, 0, 5, 8), V_B, MINOR_I_B],
    },
  },
  {
    id: 'm-iiVi',
    mode: 'minor',
    positions: {
      A: [MINOR_I_A, chord(-7, 5, 8, 14), V_A, MINOR_I_A],
      B: [MINOR_I_B, chord(-7, 2, 5, 8), V_B, MINOR_I_B],
    },
  },
  {
    id: 'm-V7i',
    mode: 'minor',
    positions: { A: [MINOR_I_A, chord(-5, 5, 7, 11), MINOR_I_A], B: [MINOR_I_B, chord(-5, -1, 5, 7), MINOR_I_B] },
  },
];

/** The lowest bass of every cadence, as an offset from the tonic (`T-12`: every cadence starts on I in root position). */
export const LOWEST_BASS_OFFSET = Math.min(...CADENCES.flatMap(({ positions }) => CADENCE_POSITIONS.flatMap((p) => positions[p].map(({ bass }) => bass))));

export function getCadence(id: CadenceId): Cadence {
  const cadence = CADENCES.find((c) => c.id === id);
  if (!cadence) throw new Error(`Unknown cadence ${id}`);
  return cadence;
}

/** The cadences of a mode. */
export function cadencesOf(mode: Mode): readonly Cadence[] {
  return CADENCES.filter((c) => c.mode === mode);
}

/** A cadence of `mode` and one of its positions, both uniform. */
export function pickCadence(mode: Mode, rng: Rng): { cadenceId: CadenceId; position: CadencePosition } {
  return { cadenceId: pick(cadencesOf(mode), rng).id, position: pick(CADENCE_POSITIONS, rng) };
}

/** The cadence's chords as MIDI notes in the key of `tonic`: each chord bass first, then the upper voices low to high. */
export function voiceCadence(id: CadenceId, position: CadencePosition, tonic: number): number[][] {
  return getCadence(id).positions[position].map(({ bass, upper }) => [bass, ...upper].map((offset) => tonic + offset));
}

/** The cadences of `mode`, each in the positions whose upper voices all lie inside `range` (both ends included) in the key of `tonic`. */
export function fittingCadences(
  mode: Mode,
  tonic: number,
  range: { low: number; high: number },
): { cadenceId: CadenceId; position: CadencePosition }[] {
  const fits = (offset: number) => tonic + offset >= range.low && tonic + offset <= range.high;
  return cadencesOf(mode).flatMap(({ id, positions }) =>
    CADENCE_POSITIONS.filter((position) => positions[position].every(({ upper }) => upper.every(fits))).map((position) => ({ cadenceId: id, position })),
  );
}
