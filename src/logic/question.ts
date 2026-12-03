import { getInterval, type IntervalId } from './intervals';
import { DIRECTIONS, type Direction, type Mode } from './modes';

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
  /** Nota di partenza del quesito precedente, da non ripetere. */
  previousStart?: number | null;
  rng?: Rng;
}

function pick<T>(items: readonly T[], rng: Rng): T {
  if (items.length === 0) throw new Error('Lista vuota');
  const index = Math.min(items.length - 1, Math.floor(rng() * items.length));
  return items[index] as T;
}

export function pickDirection(mode: Mode, rng: Rng): Direction {
  return mode === 'mixed' ? pick(DIRECTIONS, rng) : mode;
}

/** Note di partenza ammesse per una data direzione e ampiezza. */
export function startCandidates(direction: Direction, semitones: number): number[] {
  const min = direction === 'descending' ? Math.max(START_MIN, LOWEST_NOTE + semitones) : START_MIN;
  const out: number[] = [];
  for (let n = min; n <= START_MAX; n++) out.push(n);
  return out;
}

export function generateQuestion({
  intervals,
  mode,
  previousStart = null,
  rng = Math.random,
}: GenerateOptions): Question {
  if (intervals.length === 0) throw new Error('Nessun intervallo selezionato');
  const intervalId = pick(intervals, rng);
  const { semitones } = getInterval(intervalId);
  const direction = pickDirection(mode, rng);

  const all = startCandidates(direction, semitones);
  const candidates = all.filter((n) => n !== previousStart);
  const startMidi = pick(candidates.length > 0 ? candidates : all, rng);
  const endMidi = direction === 'descending' ? startMidi - semitones : startMidi + semitones;

  return { intervalId, direction, startMidi, endMidi };
}
