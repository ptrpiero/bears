import { describe, expect, it } from 'vitest';
import {
  CHROMATIC_DEGREES,
  DEGREE_SEMITONES,
  DIATONIC_DEGREES,
  degreeAccidental,
  degreeOfSemitones,
  degreeSymbol,
  isDegreeId,
  isDiatonic,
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

  it('spells each pitch class once, as the chromatic levels name them: ♭2 ♭3 ♯4 ♭6 ♭7 (♯4, never ♭5)', () => {
    expect(CHROMATIC_DEGREES.map(degreeSymbol)).toEqual(['1', '♭2', '2', '♭3', '3', '4', '♯4', '5', '♭6', '6', '♭7', '7']);
    expect(CHROMATIC_DEGREES.filter((d) => !isDiatonic(d))).toEqual(['b2', 'b3', '#4', 'b6', 'b7']);
    expect(isDegreeId('b5')).toBe(false);
  });

  it('splits an id into its accidental and number, for the spoken names', () => {
    expect(degreeAccidental('b3')).toEqual({ accidental: 'flat', number: '3' });
    expect(degreeAccidental('#4')).toEqual({ accidental: 'sharp', number: '4' });
    expect(degreeAccidental('5')).toEqual({ accidental: null, number: '5' });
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
