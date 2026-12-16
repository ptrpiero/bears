import type { IntervalId } from './intervals';

/**
 * Passing notes follow the major scale from the lower note for simple intervals.
 * Lower the last step for minor intervals and raise it for the tritone.
 * Unison and seconds have no passing notes. Compounds are listening-only.
 */
const STEPS: Record<IntervalId, readonly number[] | null> = {
  P1: null,
  m2: null,
  M2: null,
  m3: [0, 2, 3],
  M3: [0, 2, 4],
  P4: [0, 2, 4, 5],
  TT: [0, 2, 4, 6],
  P5: [0, 2, 4, 5, 7],
  m6: [0, 2, 4, 5, 7, 8],
  M6: [0, 2, 4, 5, 7, 9],
  m7: [0, 2, 4, 5, 7, 9, 10],
  M7: [0, 2, 4, 5, 7, 9, 11],
  P8: [0, 2, 4, 5, 7, 9, 11, 12],
  M9: [0, 2, 4, 5, 7, 9, 11, 12, 14],
  m10: [0, 2, 3, 5, 7, 8, 10, 12, 14, 15],
  M10: [0, 2, 4, 5, 7, 9, 11, 12, 14, 16],
  P12: [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19],
};

/**
 * Notes (MIDI) of the passing scale from the start to the target, both included. The scale is
 * built on the lower note and, for descending intervals, run from the top.
 */
export function passingScale(intervalId: IntervalId, startMidi: number, endMidi: number): number[] | null {
  const steps = STEPS[intervalId];
  if (!steps) return null;
  const low = Math.min(startMidi, endMidi);
  const notes = steps.map((step) => low + step);
  return endMidi < startMidi ? notes.reverse() : notes;
}
