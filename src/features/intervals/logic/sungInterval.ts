import { getInterval, SING_INTERVAL_IDS, type IntervalId } from '../../../core/intervals/logic/intervals';
import type { Direction } from '../../../core/intervals/logic/modes';

/** Recognize the nearest tuned interval from the reference note, folding compound distances to simple intervals. */
export function sungInterval(
  sungMidi: number, startMidi: number, tolerance: number,
): { intervalId: IntervalId; direction: Direction | null } | null {
  const difference = sungMidi - startMidi;
  const rounded = Math.round(difference);
  if (Math.abs(difference - rounded) * 100 > tolerance) return null;
  const distance = Math.abs(rounded);
  const semitones = distance === 0 ? 0 : distance % 12 || 12;
  const intervalId = SING_INTERVAL_IDS.find(id => getInterval(id).semitones === semitones);
  if (!intervalId) return null;
  return { intervalId, direction: rounded > 0 ? 'ascending' : rounded < 0 ? 'descending' : null };
}
