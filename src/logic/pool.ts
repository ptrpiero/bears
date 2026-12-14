import type { Settings } from './settings';
import { getInterval, type IntervalId } from './intervals';
import { LISTEN_LEVELS, resolveIntervals, singPool, type LevelNumber } from './levels';
import { poolDirections, type Direction, type Mode } from './modes';
import { MIN_MEASURED_SPAN, rangeForVoices, type NoteRange } from './voices';

/**
 * The questions the current settings can ask: intervals, playback mode, in mixed mode the directions
 * and, in singing, the range of the notes.
 */
export interface QuestionPool {
  intervals: IntervalId[];
  mode: Mode;
  directions?: readonly Direction[];
  /** Singing only: the range of the selected voices. Listening uses the generic limits of `question.ts`. */
  range?: NoteRange;
}

const SING_MARGINS: Readonly<Record<LevelNumber, number>> = {
  1: 3, 2: 3, 3: 3, 4: 3, 5: 2, 6: 2, 7: 1, 8: 0,
};

function fittingIntervals(intervals: readonly IntervalId[], range: NoteRange): IntervalId[] {
  return intervals.filter(id => getInterval(id).semitones <= range.high - range.low);
}

/** Singing uses the comfortable part of the measured range, or the chosen voices when unmeasured. */
export function singingQuestionPool(s: Settings): QuestionPool & { range: NoteRange; margin: number } {
  const pool = singPool(s.singLevel, s.singCustomIntervals, s.mode);
  const nominal = rangeForVoices(s.voices);
  const { low, high } = s.measuredRange ?? nominal;
  const reserve = s.singLevel === 'custom' ? 0 : SING_MARGINS[s.singLevel];
  const margin = Math.max(0, Math.min(reserve, Math.floor((high - low - MIN_MEASURED_SPAN) / 2)));
  const range = { low: low + margin, high: high - margin };
  const intervals = fittingIntervals(pool.intervals, range);

  // A narrow measured range can exclude every custom selection. The nominal range covers those intervals.
  if (!intervals.length) {
    return { ...pool, intervals: fittingIntervals(pool.intervals, nominal), range: nominal, margin: 0 };
  }
  return { ...pool, intervals, range, margin };
}

/** The pool of the current practice. Voices and measured range affect singing only. */
export function questionPool(s: Settings): QuestionPool {
  if (s.practice === 'sing') return singingQuestionPool(s);
  const intervals = resolveIntervals(s.level, s.customIntervals);
  if (s.level === 'custom') return { intervals, mode: s.mode };
  const { directions } = LISTEN_LEVELS[s.level];
  return { intervals, mode: directions.length === 1 ? directions[0]! : 'mixed', directions };
}

/** Identifies the items and, in singing, the comfortable range and margin. */
export function poolKey(s: Settings): string {
  const pool = s.practice === 'sing' ? singingQuestionPool(s) : questionPool(s);
  const directions = poolDirections(pool.mode, pool.directions);
  const range = 'margin' in pool && pool.range ? `${pool.range.low}-${pool.range.high}|${pool.margin}` : '';
  return [s.practice, directions.join(','), range, pool.intervals.join(',')].join('|');
}
