import { describe, expect, it } from 'vitest';
import { getInterval, INTERVAL_IDS } from './intervals';
import { passingScale } from './scale';

describe('passingScale', () => {
  it('goes from the start to the target by step', () => {
    expect(passingScale('M3', 60, 64)).toEqual([60, 62, 64]);
    expect(passingScale('P5', 60, 67)).toEqual([60, 62, 64, 65, 67]);
    expect(passingScale('m3', 57, 60)).toEqual([57, 59, 60]);
    expect(passingScale('P1', 60, 60)).toBeNull();
    expect(passingScale('m2', 60, 61)).toBeNull();
    expect(passingScale('M2', 62, 60)).toBeNull();
    expect(passingScale('m6', 60, 68)).toEqual([60, 62, 64, 65, 67, 68]);
  });

  it('descending, runs the scale of the lower note from the top', () => {
    expect(passingScale('m3', 64, 61)).toEqual([64, 63, 61]);
    expect(passingScale('P8', 72, 60)).toEqual([72, 71, 69, 67, 65, 64, 62, 60]);
  });

  it('for every interval starts and ends on the question notes, with steps of 1 or 2 semitones', () => {
    for (const id of INTERVAL_IDS) {
      const { semitones } = getInterval(id);
      for (const [start, end] of [[60, 60 + semitones], [70, 70 - semitones]] as const) {
        const notes = passingScale(id, start, end);
        if (id === 'P1' || id === 'm2' || id === 'M2') {
          expect(notes).toBeNull();
          continue;
        }
        if (!notes) throw new Error(`Missing scale for ${id}`);
        expect(notes[0], id).toBe(start);
        expect(notes.at(-1), id).toBe(end);
        for (let i = 1; i < notes.length; i++) {
          expect(Math.abs(notes[i]! - notes[i - 1]!), id).toBeGreaterThanOrEqual(1);
          expect(Math.abs(notes[i]! - notes[i - 1]!), id).toBeLessThanOrEqual(2);
        }
      }
    }
  });
});
