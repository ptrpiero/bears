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
 * `range` bounds the question notes: listening passes `listeningRange(register)` (`NARROW_RANGE` or `WIDE_RANGE`:
 * the register of every tonic, so no note is ever excluded). Singing (phase 4, musicologist §1.6) passes the voice range
 * with `singing`: it then bounds the cadence's upper voices too, so the tonic may lie in any octave (`tonicsForRange`:
 * a key is possible when one of the level's cadences, in one of its positions, and one of its question notes fit the
 * voice), drawn by pitch class with the same rule, then by octave (`pickTonicAnyOctave`), and the cadence and its
 * position are drawn among those whose upper voices fit (`fittingCadences`). The question note is the target the user
 * sings, judged octave-folded. The selection only changes how often a degree of the level comes up, never the pool.
 */
import { fittingCadences, LOWEST_BASS_OFFSET, pickCadence, type CadenceId, type CadencePosition } from './cadences';
import type { DegreeId, Mode } from './degrees';
import { pickTonic, pickTonicAnyOctave, TONIC_MAX, TONIC_MIN, TONICS } from './keys';
import { FUNCTIONAL_LEVELS, NARROW_POSITIONS, registerPositions, WIDE_BAND, type FunctionalLevel, type Register } from './levels';
import { pick, pickWeighted, type Rng } from './random';

/** A MIDI range, both ends included. */
export interface NoteRange {
  low: number;
  high: number;
}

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

export interface FunctionalQuestion {
  mode: Mode;
  kind: 'degree';
  /** MIDI note of the tonic, in `TONIC_MIN … TONIC_MAX` (singing: in any octave, `tonicsForRange`). */
  tonic: number;
  cadenceId: CadenceId;
  position: CadencePosition;
  /** The degree asked: the answer. */
  degree: DegreeId;
  /** MIDI note played as the question, `degree` in one of its positions. */
  midi: number;
}

export interface FunctionalQuestionOptions {
  level: FunctionalLevel;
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
export function tonicsForRange(range: NoteRange, level: FunctionalLevel): number[] {
  const { mode, degrees, register } = FUNCTIONAL_LEVELS[level];
  const tonics: number[] = [];
  for (let tonic = Math.max(range.low - 12, MIN_SING_TONIC); tonic <= range.high + 12; tonic++) {
    if (fittingCadences(mode, tonic, range).length === 0) continue;
    if (degrees.some((degree) => notesInRange(degree, register, tonic, range).length > 0)) tonics.push(tonic);
  }
  return tonics;
}

/** Throws when no note of the level fits `range` in any key. */
export function generateFunctionalQuestion({ level, previous, recent, range, rng, selection, singing = false }: FunctionalQuestionOptions): FunctionalQuestion {
  const { mode, degrees, register } = FUNCTIONAL_LEVELS[level];
  const lastDegrees = recent.slice(-MAX_DEGREE_REPEATS);
  const tooMany = lastDegrees.length === MAX_DEGREE_REPEATS && lastDegrees.every((d) => d === lastDegrees[0]) ? lastDegrees[0] : null;

  /** The keys with at least one note to ask, each with its degrees and their notes; `strict` applies the repeat rules. */
  const tonics = singing ? tonicsForRange(range, level) : TONICS;
  const keys = (strict: boolean) =>
    tonics.map((tonic) => ({
      tonic,
      choices: degrees
        .filter((degree) => !strict || degree !== tooMany)
        .map((degree) => ({
          degree,
          notes: notesInRange(degree, register, tonic, range).filter((midi) => !strict || midi !== previous?.midi),
        }))
        .filter(({ notes }) => notes.length > 0),
    })).filter(({ choices }) => choices.length > 0);

  const strictKeys = keys(true);
  const allKeys = strictKeys.length > 0 ? strictKeys : keys(false);
  if (allKeys.length === 0) throw new Error(`No question of level ${level} fits ${range.low}–${range.high}`);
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
  const cadence = singing ? pick(fittingCadences(mode, tonic, range), rng) : pickCadence(mode, rng);
  return { mode, kind: 'degree', tonic, ...cadence, degree, midi };
}
