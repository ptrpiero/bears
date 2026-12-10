import { describe, expect, it } from 'vitest';
import {
  CHROMATIC_DEGREES,
  DEGREE_SEMITONES,
  DIATONIC_DEGREES,
  degreeOfSemitones,
  isDegreeId,
  isMode,
  isQuestionKind,
} from './degrees';

describe('degrees', () => {
  it('maps every degree to its semitones above the tonic', () => {
    expect(CHROMATIC_DEGREES.map((id) => DEGREE_SEMITONES[id])).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(DIATONIC_DEGREES.map((id) => DEGREE_SEMITONES[id])).toEqual([0, 2, 4, 5, 7, 9, 11]);
  });

  it('folds any octave onto its degree', () => {
    expect(degreeOfSemitones(12)).toBe('1');
    expect(degreeOfSemitones(-5)).toBe('5');
    expect(degreeOfSemitones(-1)).toBe('7');
    expect(degreeOfSemitones(15)).toBe('b3');
  });

  it('guards ids, modes and kinds', () => {
    expect(isDegreeId('b3')).toBe(true);
    expect(isDegreeId('8')).toBe(false);
    expect(isDegreeId(3)).toBe(false);
    expect(isMode('minor')).toBe(true);
    expect(isMode('dorian')).toBe(false);
    expect(isQuestionKind('chord')).toBe(true);
    expect(isQuestionKind('interval')).toBe(false);
  });
});
