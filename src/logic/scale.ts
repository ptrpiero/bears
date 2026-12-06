import type { IntervalId } from './intervals';

/**
 * Gradi (semitoni dalla nota più grave) della scala di passaggio per ciascun intervallo: maggiore
 * per gli intervalli maggiori e giusti, minore naturale per quelli minori, lidia per il tritono.
 */
const STEPS: Record<IntervalId, readonly number[]> = {
  P1: [0],
  m2: [0, 1],
  M2: [0, 2],
  m3: [0, 2, 3],
  M3: [0, 2, 4],
  P4: [0, 2, 4, 5],
  TT: [0, 2, 4, 6],
  P5: [0, 2, 4, 5, 7],
  m6: [0, 2, 3, 5, 7, 8],
  M6: [0, 2, 4, 5, 7, 9],
  m7: [0, 2, 4, 5, 7, 9, 10],
  M7: [0, 2, 4, 5, 7, 9, 11],
  P8: [0, 2, 4, 5, 7, 9, 11, 12],
};

/**
 * Note (MIDI) della scala di passaggio dalla partenza all'arrivo, estremi compresi. La scala è
 * costruita sulla nota più grave e, per gli intervalli discendenti, percorsa dall'alto.
 */
export function passingScale(intervalId: IntervalId, startMidi: number, endMidi: number): number[] {
  const low = Math.min(startMidi, endMidi);
  const notes = STEPS[intervalId].map((step) => low + step);
  return endMidi < startMidi ? notes.reverse() : notes;
}
