/**
 * Chord functions (story #143, musicologist §1.5, decisions D25, D29): the triads a chord round asks, how they are
 * written and voiced, and where each one goes after the answer.
 *
 * - A chord is named by its **root**, a `DegreeId` of the key (`1` = I, `b6` = ♭VI), so the answers sit on the degree
 *   row's slots (designer §7.4), the stored answers and statistics reuse the degree ids, and the key's `Mode` gives the
 *   quality (`CHORD_QUALITIES`): major `I ii iii IV V vi vii°`; minor `i ii° iv V ♭VI ♭VII` (harmonic-minor dominant,
 *   as in the cadences; no `♭III`, which the musicologist's minor set leaves out).
 * - `romanNumeral` writes it (upper case major, lower case minor, `°` diminished, `♭` before a lowered root): visible
 *   text only; screen readers get "chord 2, minor" from the dictionaries.
 * - Voicing (musicologist §1.5, "root position, close position, bass = root at `T-12…T-1`"): the bass is the root
 *   (`chordBass`; an inverted chord, level C4, has its third in the bass: I6, IV6, V6) between `T-12` and `T-1`, under
 *   three upper voices in close position (each chord tone once, within an octave) inside the cadence's upper span
 *   `CHORD_UPPER` (`T-1 … T+14`), every one strictly above the bass (vii° and V6 have their bass at `T-1`, so no upper
 *   voice may double it there). `closeVoicings` lists every such arrangement; the question draws one, so the top note
 *   never gives the chord away. No two notes of a chord ever share a pitch.
 * - After the answer the chord moves to its natural continuation (`CHORD_PATHS`, musicologist §1.5: "V–I or IV–I"):
 *   dominants straight home (V–I, vii°–I, ♭VII–i), subdominants by IV–I, ii through V, the tonic-function chords
 *   through IV (iii–IV–I, vi–IV–I), ♭VI by its half step to V. `voiceChordPath` voices it: the first chord as asked,
 *   every next one in root position with the upper voices nearest the chord before (smooth voice leading).
 *
 * Pure; time and randomness are injected elsewhere. Not checked by ear.
 */
import { DEGREE_SEMITONES, degreeAccidental, type DegreeId, type Mode } from '../../../core/music/logic/degrees';

export type ChordQuality = 'major' | 'minor' | 'diminished';

/** The quality of each chord a mode asks, by root, in pitch order. */
export const CHORD_QUALITIES: Readonly<Record<Mode, Readonly<Partial<Record<DegreeId, ChordQuality>>>>> = {
  major: { '1': 'major', '2': 'minor', '3': 'minor', '4': 'major', '5': 'major', '6': 'minor', '7': 'diminished' },
  minor: { '1': 'minor', '2': 'diminished', '4': 'minor', '5': 'major', b6: 'major', b7: 'major' },
};

/** The third and the fifth of a triad of each quality, in semitones above its root. */
const QUALITY_INTERVALS: Readonly<Record<ChordQuality, readonly [number, number]>> = { major: [4, 7], minor: [3, 7], diminished: [3, 6] };

/** The roots of the chords of a mode, in pitch order: the slots a chord level may ask. */
export function chordRoots(mode: Mode): DegreeId[] {
  return Object.keys(CHORD_QUALITIES[mode]) as DegreeId[];
}

/** The quality of the chord on `root` in `mode`. Throws for a root the mode has no chord on. */
export function chordQuality(mode: Mode, root: DegreeId): ChordQuality {
  const quality = CHORD_QUALITIES[mode][root];
  if (!quality) throw new Error(`No ${mode} chord on ${root}`);
  return quality;
}

const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'] as const;

/** How the chord on `root` is written: `I`, `ii`, `vii°`, `♭VI`. Visible text only. */
export function romanNumeral(mode: Mode, root: DegreeId): string {
  const quality = chordQuality(mode, root);
  const { accidental, number } = degreeAccidental(root);
  const upper = NUMERALS[Number(number) - 1] ?? '';
  const numeral = quality === 'major' ? upper : upper.toLowerCase();
  return `${accidental === 'flat' ? '♭' : accidental === 'sharp' ? '♯' : ''}${numeral}${quality === 'diminished' ? '°' : ''}`;
}

/** How a chord as asked is written: its numeral, with the figure `6` when its third is in the bass ("V6", "I6"). Visible text only. */
export function chordSymbol(mode: Mode, root: DegreeId, inverted = false): string {
  return `${romanNumeral(mode, root)}${inverted ? '6' : ''}`;
}

/** The chords asked with their third in the bass at an inversion level (I6, IV6, V6; musicologist §1.5). */
export const INVERTIBLE_ROOTS: readonly DegreeId[] = ['1', '4', '5'];

/** The span of the bass, in semitones from the tonic: `T-12 … T-1`. */
export const CHORD_BASS = { low: -12, high: -1 } as const;

/** The span of the upper voices, in semitones from the tonic: the cadence's, `T-1 … T+14`. */
export const CHORD_UPPER = { low: -1, high: 14 } as const;

const pitchClass = (semitones: number) => ((semitones % 12) + 12) % 12;

/** The chord's tones as semitones above the tonic (root, third, fifth), the root within the octave. */
export function chordTones(mode: Mode, root: DegreeId): [number, number, number] {
  const r = DEGREE_SEMITONES[root];
  const [third, fifth] = QUALITY_INTERVALS[chordQuality(mode, root)];
  return [r, r + third, r + fifth];
}

/** The bass of the chord, in semitones from the tonic inside `CHORD_BASS`: its root, or its third when `inverted`. */
export function chordBass(mode: Mode, root: DegreeId, inverted = false): number {
  const [r, third] = chordTones(mode, root);
  return pitchClass(inverted ? third : r) + CHORD_BASS.low;
}

/**
 * Every close-position arrangement of the chord's three tones inside `CHORD_UPPER` and strictly above `bass` (offsets
 * from the tonic), low to high: each starts on a chord tone and adds the next two chord tones above it (root position,
 * first and second inversion of the upper voices, and an octave of one of them when it fits). Every chord has at least
 * two above any of its basses.
 */
export function closeVoicings(mode: Mode, root: DegreeId, bass: number): number[][] {
  const classes = new Set(chordTones(mode, root).map(pitchClass));
  const voicings: number[][] = [];
  for (let low = Math.max(CHORD_UPPER.low, bass + 1); low <= CHORD_UPPER.high; low++) {
    if (!classes.has(pitchClass(low))) continue;
    const voicing = [low];
    for (let n = low + 1; voicing.length < 3; n++) if (classes.has(pitchClass(n))) voicing.push(n);
    if ((voicing.at(-1) ?? Infinity) <= CHORD_UPPER.high) voicings.push(voicing);
  }
  return voicings;
}

/** Where each chord goes after the answer: the roots of the progression, the chord itself first, ending on the tonic. */
export const CHORD_PATHS: Readonly<Record<Mode, Readonly<Partial<Record<DegreeId, readonly DegreeId[]>>>>> = {
  major: { '1': ['1'], '2': ['2', '5', '1'], '3': ['3', '4', '1'], '4': ['4', '1'], '5': ['5', '1'], '6': ['6', '4', '1'], '7': ['7', '1'] },
  minor: { '1': ['1'], '2': ['2', '5', '1'], '4': ['4', '1'], '5': ['5', '1'], b6: ['b6', '5', '1'], b7: ['b7', '1'] },
};

/** The roots of the continuation of the chord on `root` in `mode`, itself first. Throws for a root the mode has no chord on. */
export function chordPath(mode: Mode, root: DegreeId): readonly DegreeId[] {
  const path = CHORD_PATHS[mode][root];
  if (!path) throw new Error(`No ${mode} chord path from ${root}`);
  return path;
}

/** A chord of a progression: its root and its MIDI notes, the bass first, then the upper voices low to high. */
export interface VoicedChord {
  root: DegreeId;
  notes: readonly number[];
}

/** The close voicing of `root` in root position whose upper voices move least from `from` (semitones summed; on a tie, the lower one). */
export function nearestVoicing(mode: Mode, root: DegreeId, from: readonly number[]): number[] {
  const distance = (voicing: readonly number[]) => voicing.reduce((sum, offset, i) => sum + Math.abs(offset - (from[i] ?? offset)), 0);
  const voicings = closeVoicings(mode, root, chordBass(mode, root));
  return voicings.reduce((best, v) => (distance(v) < distance(best) ? v : best), voicings[0] ?? []);
}

/**
 * The chord on `root` in the key of `tonic`, in root position, with the upper voices nearest `from` (offsets from the
 * tonic of a chord before it): how the continuation and a chord compared after the answer are voiced.
 */
export function voiceNear(mode: Mode, root: DegreeId, tonic: number, from: readonly number[]): VoicedChord {
  return { root, notes: [chordBass(mode, root), ...nearestVoicing(mode, root, from)].map((offset) => tonic + offset) };
}

/**
 * A progression voiced in the key of `tonic`: `first` as it was asked (its MIDI notes, bass first), then every other root
 * of `roots` in root position, its upper voices nearest the chord before.
 */
export function voiceChordPath(mode: Mode, tonic: number, roots: readonly DegreeId[], first: readonly number[]): VoicedChord[] {
  const chords: VoicedChord[] = [];
  let upper = first.slice(1).map((midi) => midi - tonic);
  roots.forEach((root, i) => {
    const chord = i === 0 ? { root, notes: first } : voiceNear(mode, root, tonic, upper);
    upper = chord.notes.slice(1).map((midi) => midi - tonic);
    chords.push(chord);
  });
  return chords;
}
