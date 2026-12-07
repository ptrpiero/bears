import { pickItem, scoreOf, type AdaptiveScores, type Item } from './adaptive';
import { getInterval, type IntervalId } from './intervals';
import { DIRECTIONS, type Direction, type Mode } from './modes';
import type { NoteRange } from './voices';
import type { Practice } from '../storage';

/** C3 e C5 in numerazione MIDI (C4 = 60). */
export const START_MIN = 48;
export const START_MAX = 72;
/** Nota più grave ammessa per gli intervalli discendenti (A2). */
export const LOWEST_NOTE = 45;

export type Rng = () => number;

export interface Question {
  intervalId: IntervalId;
  direction: Direction;
  /** Prima nota suonata (per l'armonico: la più grave). */
  startMidi: number;
  /** Seconda nota. */
  endMidi: number;
}

export interface GenerateOptions {
  intervals: readonly IntervalId[];
  mode: Mode;
  /** Direzioni tra cui scegliere in modalità mista (default: tutte). */
  directions?: readonly Direction[];
  /** Nota di partenza del quesito precedente, da non ripetere. */
  previousStart?: number | null;
  /** Estensione vocale: se presente, entrambe le note restano al suo interno. */
  range?: NoteRange;
  /**
   * Adaptive learning: interval and direction are picked with weights from the user's error scores
   * (`logic/adaptive.ts`); `recent` holds the last items asked, oldest first. Without it the choice
   * is uniform.
   */
  adaptive?: { practice: Practice; scores: AdaptiveScores; recent: readonly Item[] };
  rng?: Rng;
}

/** Every interval × direction pair the options allow (a single direction when the mode is fixed). */
export function candidateItems(intervals: readonly IntervalId[], mode: Mode, directions: readonly Direction[] = DIRECTIONS): Item[] {
  const dirs = mode === 'mixed' ? directions : [mode];
  return intervals.flatMap((intervalId) => dirs.map((direction) => ({ intervalId, direction })));
}

function pick<T>(items: readonly T[], rng: Rng): T {
  if (items.length === 0) throw new Error('Lista vuota');
  const index = Math.min(items.length - 1, Math.floor(rng() * items.length));
  return items[index] as T;
}

export function pickDirection(mode: Mode, rng: Rng, directions: readonly Direction[] = DIRECTIONS): Direction {
  return mode === 'mixed' ? pick(directions, rng) : mode;
}

/**
 * Note di partenza ammesse per una data direzione e ampiezza.
 * Con `range`, la nota di partenza e quella di arrivo stanno entrambe nell'estensione;
 * senza, valgono i limiti generici START_MIN/START_MAX/LOWEST_NOTE.
 */
export function startCandidates(direction: Direction, semitones: number, range?: NoteRange): number[] {
  let min: number;
  let max: number;
  if (range) {
    min = direction === 'descending' ? range.low + semitones : range.low;
    max = direction === 'descending' ? range.high : range.high - semitones;
  } else {
    min = direction === 'descending' ? Math.max(START_MIN, LOWEST_NOTE + semitones) : START_MIN;
    max = START_MAX;
  }
  const out: number[] = [];
  for (let n = min; n <= max; n++) out.push(n);
  return out;
}

export function generateQuestion({
  intervals,
  mode,
  directions,
  previousStart = null,
  range,
  adaptive,
  rng = Math.random,
}: GenerateOptions): Question {
  if (intervals.length === 0) throw new Error('No intervals selected');
  let intervalId: IntervalId;
  let direction: Direction;
  if (adaptive) {
    const candidates = candidateItems(intervals, mode, directions);
    const errors = candidates.map((c) => scoreOf(adaptive.scores, adaptive.practice, c));
    ({ intervalId, direction } = pickItem(candidates, errors, adaptive.recent, rng));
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
