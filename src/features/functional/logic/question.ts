/**
 * Question generation of the functional domain (musicologist §3; decisions D1, D2, D4).
 *
 * A round is a `FunctionalQuestion`: a key (`tonic`, `mode`, the level's: minor at levels 5–6), the cadence that sets it (`cadenceId`, `position`), and
 * one note (`midi`) whose `degree` the user names. The question is fixed for the whole round: replaying the cadence
 * or the note reuses it.
 *
 * `generateFunctionalQuestion` draws, with the injected `Rng`:
 * - the tonic, never the previous one nor a semitone away from it (`pickTonic`), among the tonics that leave at least
 *   one question note inside `range`;
 * - the degree, among the level's degrees, at most `MAX_DEGREE_REPEATS` times in a row (`recent`): uniformly, or, with a
 *   `selection` (phase 2, `adaptive.ts`), by its `weigh` probabilities over the degrees on offer; its `forced` list
 *   (scheduled confusions, most urgent first) overrides that with the first degree that can be asked at all, in a tonic
 *   that has it, the others being ignored;
 * - its position in the level's register (uniform among the positions: the two of a narrow degree, every octave of
 *   a wide one inside `WIDE_BAND`, so low and high positions both come), inside `range` and never the previous MIDI note;
 * - the cadence (of the level's mode) and its voicing position, uniformly (`pickCadence`).
 *
 * The repeat rules (same MIDI note, degree run) give way, like the key rule in `pickTonic`, when no note inside
 * `range` satisfies them: only a degenerate range (a single note, a very narrow singing range) gets there. The
 * generator throws only when no note of the level fits `range` at all.
 *
 * `level` is a numbered level or, for a custom degree set (#139, D33), its spec (`customSpec`): `LevelRef`.
 *
 * `range` bounds the question notes: listening passes `listeningRange(register)` (`NARROW_RANGE` or `WIDE_RANGE`:
 * the register of every tonic, so no note is ever excluded). Singing (phase 4, musicologist §1.6) passes the voice range
 * with `singing`: it then bounds the cadence's upper voices too, so the tonic may lie in any octave (`tonicsForRange`:
 * a key is possible when one of the level's cadences, in one of its positions, and one of its question notes fit the
 * voice), drawn by pitch class with the same rule, then by octave (`pickTonicAnyOctave`), and the cadence and its
 * position are drawn among those whose upper voices fit (`fittingCadences`). The question note is the target the user
 * sings, judged octave-folded. The selection only changes how often a degree of the level comes up, never the pool.
 *
 * Melodies (#142, decision D23) are `MelodyQuestion`s: the same key and cadence, then 2–3 notes (`melody`, in order)
 * whose degrees the user names in order. `generateMelodyQuestion` draws the tonic as above (listening tonics), then one of
 * the level's melodies under the melody level's contour rules (`melodyContours`: every sequence of the level's degrees in
 * their narrow positions, consecutive notes 1 … `maxLeap` semitones apart, ending on the tonic triad at `M1`; a custom set with none keeps the note count and
 * drops the triad ending first, then the leap limit), never the
 * previous round's degrees again (unless nothing else exists), then the cadence. With a `selection` a melody's weight is
 * the sum of its notes' degree probabilities, so a weak degree comes up more often in any slot; the confusion schedule
 * (`forced`) is not used. A melody question's `degree` and `midi` are its last note: the reference of compare (D8).
 *
 * Chord functions (#143, decisions D25, D29) are `ChordQuestion`s: the same key and cadence (of the chord level's mode),
 * then one chord (`chord`: MIDI notes, bass first) whose function the user names by its root (`degree`, `chords.ts`).
 * `generateChordQuestion` draws the tonic as above (listening tonics), the root uniformly among the chord level's (at
 * most `MAX_DEGREE_REPEATS` times in a row, like a degree), at an inversion level I, IV and V with their third in the
 * bass half the time (`inverted`), and the upper voices among the chord's close voicings above that bass
 * (`closeVoicings`), so the top note varies. The question keeps its `chordLevel`. No adaptive selection: the scores and confusions are about single degrees. `midi` is the chord's top note.
 *
 * `retryQuestion` is the unscored round of Try again: after a miss, one of the two degrees mixed up, in the same key.
 */
import { chordBass, closeVoicings, INVERTIBLE_ROOTS } from './chords';
import { fittingCadences, LOWEST_BASS_OFFSET, pickCadence, type CadenceId, type CadencePosition } from './cadences';
import type { DegreeId, Mode } from '../../../core/music/logic/degrees';
import { degreeOfMidi, pickTonic, pickTonicAnyOctave, TONIC_MAX, TONIC_MIN, TONICS } from './keys';
import {
  CHORD_LEVELS,
  degreePositions,
  MELODY_LEVELS,
  NARROW_POSITIONS,
  registerPositions,
  specOf,
  TRIAD_DEGREES,
  WIDE_BAND,
  type ChordLevel,
  type LevelRef,
  type MelodyLevel,
  type Register,
} from './levels';
import { pick, pickWeighted, type Rng } from './random';
import { nearestNote } from './resolution';

/** A MIDI range, both ends included. */
export interface NoteRange {
  low: number;
  high: number;
}

const levelLabel = (level: LevelRef) => (typeof level === 'number' ? level : 'custom');

const narrowOffsets = Object.values(NARROW_POSITIONS).flat();

/** The fixed listening bounds: every narrow position of every tonic (`T-5 … T+12`), MIDI 50 … 78, D3 … F♯5. */
export const NARROW_RANGE: NoteRange = { low: TONIC_MIN + Math.min(...narrowOffsets), high: TONIC_MAX + Math.max(...narrowOffsets) };

/** The wide register's bounds: `WIDE_BAND`, MIDI 48 … 79, C3 … G5, for every tonic. */
export const WIDE_RANGE: NoteRange = WIDE_BAND;

/** The listening bounds of a register (the singing voice range replaces them in phase 4). */
export function listeningRange(register: Register): NoteRange {
  return register === 'wide' ? WIDE_RANGE : NARROW_RANGE;
}

/** The same degree is asked at most this many times in a row. */
export const MAX_DEGREE_REPEATS = 2;

/** One note of a melody: its degree and the MIDI note played. */
export interface MelodyNote {
  degree: DegreeId;
  midi: number;
}

interface QuestionBase {
  mode: Mode;
  /** MIDI note of the tonic, in `TONIC_MIN … TONIC_MAX` (singing: in any octave, `tonicsForRange`). */
  tonic: number;
  cadenceId: CadenceId;
  position: CadencePosition;
  /** The degree asked: the answer (a melody: its last note; a chord: its root). */
  degree: DegreeId;
  /** MIDI note played as the question, `degree` in one of its positions (a melody: its last note; a chord: its top note). */
  midi: number;
}

/** One degree to name. */
export interface DegreeQuestion extends QuestionBase {
  kind: 'degree';
}

/** A melody of 2–3 notes whose degrees are named in order (#142); `degree` and `midi` repeat its last note. */
export interface MelodyQuestion extends QuestionBase {
  kind: 'melody';
  melody: readonly MelodyNote[];
}

/** A chord whose function the user names by its root (#143): `degree` is the root, `midi` the top note. */
export interface ChordQuestion extends QuestionBase {
  kind: 'chord';
  /** The chord's MIDI notes: the bass, then the three upper voices low to high. */
  chord: readonly number[];
  /** Whether the bass is the chord's third (I6, IV6, V6) rather than its root. */
  inverted: boolean;
  /** The chord level it was asked at (what its answer is recorded at). */
  chordLevel: ChordLevel;
}

export type FunctionalQuestion = DegreeQuestion | MelodyQuestion | ChordQuestion;

export interface FunctionalQuestionOptions {
  /** The level, or a custom set's spec (#139). */
  level: LevelRef;
  /** The previous round's question (its tonic and note are not repeated), or `null` for the first round. */
  previous: FunctionalQuestion | null;
  /** Degrees asked in the latest rounds, oldest first (at least the last `MAX_DEGREE_REPEATS`); `[]` at the start. */
  recent: readonly DegreeId[];
  /** Bounds of the question notes. */
  range: NoteRange;
  rng: Rng;
  /** Adaptive selection (`adaptive.ts`); without it the degree is uniform. */
  selection?: DegreeSelection;
  /** Singing: `range` is the voice range and bounds the cadence's upper voices too (tonic in any octave, `tonicsForRange`). */
  singing?: boolean;
}

/** How the adaptive layer steers the degree of a question; the pool stays the level's. */
export interface DegreeSelection {
  /** Probabilities (summing to 1, in the same order) of the degrees on offer. */
  weigh: (degrees: readonly DegreeId[]) => number[];
  /** Degrees to ask now when possible (scheduled confusions), most urgent first; the first one that can be asked is. */
  forced: readonly DegreeId[];
}

/** The notes of `degree` in `register` for the key of `tonic`, inside `range`. */
function notesInRange(degree: DegreeId, register: Register, tonic: number, range: NoteRange): number[] {
  return registerPositions(degree, register, tonic)
    .map((offset) => tonic + offset)
    .filter((midi) => midi >= range.low && midi <= range.high);
}

/**
 * Singing: the cadence's bass never goes below this note (MIDI 36, C2): lower, phone speakers barely play it. It is not
 * sung, so the voice range does not bound it; `tonicsForRange` raises the tonic floor to `MIN_BASS_MIDI - LOWEST_BASS_OFFSET`
 * (MIDI 48, C3) instead (D21). Listening tonics (`TONICS`) are always above it.
 */
export const MIN_BASS_MIDI = 36;

/** Singing: the lowest tonic, whose cadence bass (`T-12`) is `MIN_BASS_MIDI`. */
export const MIN_SING_TONIC = MIN_BASS_MIDI - LOWEST_BASS_OFFSET;

/**
 * Singing: the tonics, in any octave, low to high, whose key fits the voice `range`: at least one cadence of the level's
 * mode has all its upper voices inside it in one of its positions, and at least one question note of the level lies
 * inside it. Upper voices span `T-1 … T+14`, so every tonic that can fit is within an octave of the range. The tonic
 * is at least `MIN_SING_TONIC`, so the bass stays audible (with Bass alone: tonics C3 … F3 instead of F2 … F3).
 */
export function tonicsForRange(range: NoteRange, level: LevelRef): number[] {
  const { mode, degrees, register } = specOf(level);
  const tonics: number[] = [];
  for (let tonic = Math.max(range.low - 12, MIN_SING_TONIC); tonic <= range.high + 12; tonic++) {
    if (fittingCadences(mode, tonic, range).length === 0) continue;
    if (degrees.some((degree) => notesInRange(degree, register, tonic, range).length > 0)) tonics.push(tonic);
  }
  return tonics;
}

/** Throws when no note of the level fits `range` in any key. */
export function generateFunctionalQuestion({ level, previous, recent, range, rng, selection, singing = false }: FunctionalQuestionOptions): FunctionalQuestion {
  const { mode, degrees, register } = specOf(level);
  const lastDegrees = recent.slice(-MAX_DEGREE_REPEATS);
  const tooMany = lastDegrees.length === MAX_DEGREE_REPEATS && lastDegrees.every((d) => d === lastDegrees[0]) ? lastDegrees[0] : null;

  /** The keys with at least one note to ask, each with its degrees and their notes; `strict` applies the repeat rules. */
  const fittingTonics = singing ? tonicsForRange(range, level) : TONICS;
  // A short or very low custom range may fit sung notes but no four-part voicing. Keep its
  // targets in range and use an audible cadence outside it only in that case.
  const separateCadence = singing && fittingTonics.length === 0;
  const tonics = separateCadence ? TONICS : fittingTonics;
  const possibleNotes = (degree: DegreeId, tonic: number): number[] => separateCadence
    ? Array.from({ length: range.high - range.low + 1 }, (_, i) => range.low + i)
      .filter((midi) => degreeOfMidi(midi, tonic) === degree)
    : notesInRange(degree, register, tonic, range);
  const keys = (strict: boolean) =>
    tonics.map((tonic) => ({
      tonic,
      choices: degrees
        .filter((degree) => !strict || degree !== tooMany)
        .map((degree) => ({
          degree,
          notes: possibleNotes(degree, tonic).filter((midi) => !strict || midi !== previous?.midi),
        }))
        .filter(({ notes }) => notes.length > 0),
    })).filter(({ choices }) => choices.length > 0);

  const strictKeys = keys(true);
  const allKeys = strictKeys.length > 0 ? strictKeys : keys(false);
  if (allKeys.length === 0) throw new Error(`No question of level ${levelLabel(level)} fits ${range.low}–${range.high}`);
  // A forced degree narrows the keys to those that have it (and the choices to it); when none does, it is ignored.
  const forced = selection?.forced.find((degree) => allKeys.some((key) => key.choices.some((c) => c.degree === degree)));
  const withForced = forced ? allKeys.filter((key) => key.choices.some((c) => c.degree === forced)) : [];
  const pool = withForced.length > 0 ? withForced : allKeys;
  const tonic = (singing ? pickTonicAnyOctave : pickTonic)(
    previous?.tonic ?? null,
    rng,
    pool.map((key) => key.tonic),
  );
  const choices = pool.find((key) => key.tonic === tonic)?.choices ?? [];
  const forcedChoice = withForced.length > 0 ? choices.filter((c) => c.degree === forced) : [];
  const { degree, notes } =
    forcedChoice.length > 0 ? pick(forcedChoice, rng) : selection ? pickWeighted(choices, selection.weigh(choices.map((c) => c.degree)), rng) : pick(choices, rng);
  const midi = pick(notes, rng);
  const cadence = singing && !separateCadence ? pick(fittingCadences(mode, tonic, range), rng) : pickCadence(mode, rng);
  return { mode, kind: 'degree', tonic, ...cadence, degree, midi };
}

/**
 * Another go after a miss: `missed`'s degree or the one `chosen` instead, as likely, in the same key after the same
 * cadence, at the place nearest the missed note.
 */
export function retryQuestion(missed: FunctionalQuestion, chosen: DegreeId, rng: Rng): DegreeQuestion {
  const { mode, tonic, cadenceId, position } = missed;
  const degree = pick([missed.degree, chosen], rng);
  return { mode, kind: 'degree', tonic, cadenceId, position, degree, midi: nearestNote(degree, tonic, missed.midi) };
}

/** A melody's notes as degrees and offsets from the tonic. */
export type MelodyContour = readonly { degree: DegreeId; offset: number }[];

/**
 * Every melody of `melodyLevel` over the degrees of `level` (in the level's mode), in their narrow positions: each
 * consecutive pair 1 … `maxLeap` semitones apart, and at `M1` the last note on the tonic triad (`TRIAD_DEGREES`).
 */
export function melodyContours(level: LevelRef, melodyLevel: MelodyLevel): MelodyContour[] {
  const { mode, degrees } = specOf(level);
  const { notes, maxLeap, triadEnding } = MELODY_LEVELS[melodyLevel];
  const positions = degrees.flatMap((degree) => degreePositions(degree).map((offset) => ({ degree, offset })));
  const build = (leap: number): MelodyContour[] => {
    let contours: MelodyContour[] = positions.map((p) => [p]);
    for (let i = 1; i < notes; i++) {
      contours = contours.flatMap((contour) => {
        const last = contour[contour.length - 1]?.offset ?? 0;
        return positions.filter(({ offset }) => offset !== last && Math.abs(offset - last) <= leap).map((p) => [...contour, p]);
      });
    }
    return contours;
  };
  const limited = build(maxLeap);
  const onTriad = triadEnding ? limited.filter((contour) => TRIAD_DEGREES[mode].includes(contour[contour.length - 1]?.degree ?? '1')) : limited;
  // A custom set (#139) may hold no melody of the level's contour. The rules then give way one at a time, so the round
  // never fails and keeps the note count: first the triad ending (the leap limit stays), then the leap limit.
  if (onTriad.length > 0) return onTriad;
  return limited.length > 0 ? limited : build(Infinity);
}

export interface MelodyQuestionOptions {
  level: LevelRef;
  melodyLevel: MelodyLevel;
  /** The previous round's question (its tonic is not repeated, nor a melody's degrees), or `null` for the first round. */
  previous: FunctionalQuestion | null;
  rng: Rng;
  /** Adaptive selection (`adaptive.ts`): only `weigh` is read. Without it every melody is equally likely. */
  selection?: Pick<DegreeSelection, 'weigh'>;
}

const sameDegrees = (contour: MelodyContour, previous: FunctionalQuestion | null) =>
  previous?.kind === 'melody' && previous.melody.length === contour.length && contour.every((note, i) => note.degree === previous.melody[i]?.degree);

/** A melody round of the listening practice: a new key, a melody of the level (never the previous one's degrees when another exists), the cadence. */
export function generateMelodyQuestion({ level, melodyLevel, previous, rng, selection }: MelodyQuestionOptions): MelodyQuestion {
  const { mode, degrees } = specOf(level);
  const all = melodyContours(level, melodyLevel);
  const fresh = all.filter((contour) => !sameDegrees(contour, previous));
  const contours = fresh.length > 0 ? fresh : all;
  if (contours.length === 0) throw new Error(`No melody M${melodyLevel} at level ${levelLabel(level)}`);
  const tonic = pickTonic(previous?.tonic ?? null, rng);
  let contour: MelodyContour;
  if (selection) {
    const probabilities = selection.weigh(degrees);
    const p = (degree: DegreeId) => probabilities[degrees.indexOf(degree)] ?? 0;
    contour = pickWeighted(contours, contours.map((c) => c.reduce((sum, note) => sum + p(note.degree), 0)), rng);
  } else {
    contour = pick(contours, rng);
  }
  const melody = contour.map(({ degree, offset }) => ({ degree, midi: tonic + offset }));
  const last = melody[melody.length - 1] as MelodyNote;
  return { mode, kind: 'melody', tonic, ...pickCadence(mode, rng), degree: last.degree, midi: last.midi, melody };
}

export interface ChordQuestionOptions {
  chordLevel: ChordLevel;
  /** The previous round's question (its tonic is not repeated), or `null` for the first round. */
  previous: FunctionalQuestion | null;
  /** Roots asked in the latest rounds, oldest first; `[]` at the start. */
  recent: readonly DegreeId[];
  rng: Rng;
}

/** A chord round of the listening practice: a new key, a chord of the chord level (voiced as `chords.ts` says), the cadence. */
export function generateChordQuestion({ chordLevel, previous, recent, rng }: ChordQuestionOptions): ChordQuestion {
  const { mode, roots, inversions } = CHORD_LEVELS[chordLevel];
  const lastRoots = recent.slice(-MAX_DEGREE_REPEATS);
  const tooMany = lastRoots.length === MAX_DEGREE_REPEATS && lastRoots.every((d) => d === lastRoots[0]) ? lastRoots[0] : null;
  const allowed = roots.filter((root) => root !== tooMany);
  const tonic = pickTonic(previous?.tonic ?? null, rng);
  const root = pick(allowed.length > 0 ? allowed : roots, rng);
  const inverted = inversions && INVERTIBLE_ROOTS.includes(root) && rng() < 0.5;
  const bass = chordBass(mode, root, inverted);
  const chord = [bass, ...pick(closeVoicings(mode, root, bass), rng)].map((offset) => tonic + offset);
  return { mode, kind: 'chord', tonic, ...pickCadence(mode, rng), degree: root, midi: chord.at(-1) ?? tonic, chord, inverted, chordLevel };
}
