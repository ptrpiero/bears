import { confusionOf, pickItem, scoreOf, type AdaptiveScores, type Item } from './adaptive';
import { getInterval, type IntervalId } from './intervals';
import { DIRECTIONS, type Direction, type Mode } from './modes';
import type { NoteRange } from '../../music/logic/voices';
import type { Practice } from '../../settings/logic/settings';

/** C3 and C5 as MIDI numbers (C4 = 60). */
export const START_MIN = 48;
export const START_MAX = 72;
/** Listening register: A2–C6, with harmonic roots starting at G3. */
export const LOWEST_NOTE = 45;
export const LISTEN_HIGHEST = 84;
export const HARMONIC_MIN = 55;

export type Rng = () => number;

export interface Question {
  intervalId: IntervalId;
  direction: Direction;
  /** First note played (for harmonic: the lower one). */
  startMidi: number;
  /** Second note. */
  endMidi: number;
}

export interface GenerateOptions {
  intervals: readonly IntervalId[];
  mode: Mode;
  /** Directions to choose from in mixed mode (default: all of them). */
  directions?: readonly Direction[];
  /** Start note of the previous question, not to be repeated. */
  previousStart?: number | null;
  /** Vocal range: when given, both notes stay inside it. */
  range?: NoteRange;
  /**
   * Adaptive learning: interval and direction are picked with weights from the user's error scores
   * (`core/intervals/logic/adaptive.ts`); `recent` holds the last items asked, oldest first. Without it the choice
   * is uniform.
   */
  adaptive?: { practice: Practice; scores: AdaptiveScores; recent: readonly Item[] };
  due?: readonly Item[];
  rng?: Rng;
}

/** Every interval × direction pair the options allow (a single direction when the mode is fixed). */
export function candidateItems(intervals: readonly IntervalId[], mode: Mode, directions: readonly Direction[] = DIRECTIONS): Item[] {
  const dirs = mode === 'mixed' ? directions : [mode];
  return intervals.flatMap((intervalId) => dirs.map((direction) => ({ intervalId, direction })));
}

function pick<T>(items: readonly T[], rng: Rng): T {
  if (items.length === 0) throw new Error('Empty list');
  const index = Math.min(items.length - 1, Math.floor(rng() * items.length));
  return items[index] as T;
}

export function pickDirection(mode: Mode, rng: Rng, directions: readonly Direction[] = DIRECTIONS): Direction {
  return mode === 'mixed' ? pick(directions, rng) : mode;
}

/**
 * Start notes allowed for a given direction and size.
 * With `range`, both the start note and the target note lie within the range;
 * without it, the listening stays in A2–C6, with harmonic roots at G3 or higher.
 */
export function startCandidates(direction: Direction, semitones: number, range?: NoteRange): number[] {
  let min: number;
  let max: number;
  if (range) {
    min = direction === 'descending' ? range.low + semitones : range.low;
    max = direction === 'descending' ? range.high : range.high - semitones;
  } else {
    min = direction === 'descending' ? Math.max(START_MIN, LOWEST_NOTE + semitones) : START_MIN;
    if (direction === 'harmonic') min = HARMONIC_MIN;
    max = direction === 'descending' ? START_MAX : Math.min(START_MAX, LISTEN_HIGHEST - semitones);
  }
  const out: number[] = [];
  for (let n = min; n <= max; n++) out.push(n);
  return out;
}

/** Keep the root pitch class, moving by octaves only when the target would leave A2–C6. */
export function comparisonQuestion(question: Question, intervalId: IntervalId): Question {
  const { direction } = question;
  const { semitones } = getInterval(intervalId);
  const delta = direction === 'descending' ? -semitones : semitones;
  let startMidi = question.startMidi;
  while (startMidi + delta < LOWEST_NOTE) startMidi += 12;
  while (startMidi + delta > LISTEN_HIGHEST) startMidi -= 12;
  if (direction === 'harmonic') startMidi = Math.max(HARMONIC_MIN, startMidi);
  return { intervalId, direction, startMidi, endMidi: startMidi + delta };
}

/** Two intervals on one root, in the question's direction, for a comparison by ear. The root moves by octaves until both fit. */
export function matchedPair(question: Question, first: IntervalId, second: IntervalId): [Question, Question] {
  const opening = comparisonQuestion(question, first);
  const other = comparisonQuestion(opening, second);
  return [comparisonQuestion(other, first), other];
}

export function generateQuestion({
  intervals,
  mode,
  directions,
  previousStart = null,
  range,
  adaptive,
  due,
  rng = Math.random,
}: GenerateOptions): Question {
  if (intervals.length === 0) throw new Error('No intervals selected');
  let intervalId: IntervalId;
  let direction: Direction;
  if (adaptive) {
    const candidates = candidateItems(intervals, mode, directions);
    const errors = candidates.map((c) => scoreOf(adaptive.scores, adaptive.practice, c));
    const listening = adaptive.practice === 'choose';
    const confusions = listening ? candidates.map(c => confusionOf(adaptive.scores, c)) : [];
    ({ intervalId, direction } = pickItem(candidates, errors, adaptive.recent, rng, confusions, listening ? due : []));
  } else {
    intervalId = pick(intervals, rng);
    direction = pickDirection(mode, rng, directions);
  }
  const { semitones } = getInterval(intervalId);

  const all = startCandidates(direction, semitones, range);
  const candidates = all.filter((n) => n !== previousStart);
  const startMidi = pick(candidates.length > 0 ? candidates : all, rng);
  const endMidi = direction === 'descending' ? startMidi - semitones : startMidi + semitones;

  return { intervalId, direction, startMidi, endMidi };
}
