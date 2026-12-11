import { describe, expect, it } from 'vitest';
import { CHROMATIC_DEGREES, DEGREE_SEMITONES } from './degrees';
import { sungDegree } from './sing';

describe('sungDegree', () => {
  it('names every degree of the key, octave-folded', () => {
    for (const degree of CHROMATIC_DEGREES) {
      for (const octave of [-12, 0, 12]) expect(sungDegree(62 + DEGREE_SEMITONES[degree] + octave, 62)).toBe(degree);
    }
  });

  it('rounds a sung note to the nearest semitone', () => {
    expect(sungDegree(64.4, 60)).toBe('3');
    expect(sungDegree(63.6, 60)).toBe('3');
    expect(sungDegree(59.7, 60)).toBe('1');
    expect(sungDegree(59.3, 60)).toBe('7');
  });
});
