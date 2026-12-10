import { describe, expect, it } from 'vitest';
import { DIATONIC_DEGREES, type DegreeId } from './degrees';
import { degreeOfMidi, TONIC_MIN, TONICS } from './keys';
import { degreePositions, WIDE_BAND, widePositions } from './levels';
import { resolutionDegrees, resolutionLabel, resolutionPath, resolutionSpoken } from './resolution';

const path = (degree: DegreeId, offset: number, tonic = TONIC_MIN) =>
  resolutionPath({ mode: 'major', degree, midi: tonic + offset, tonic }).map((step) => [step.degree, step.midi - tonic]);

describe('resolutionPath', () => {
  it('goes home by step, 2–4 down and 5–7 up, from each narrow position', () => {
    expect(path('1', 0)).toEqual([['1', 0]]);
    expect(path('1', 12)).toEqual([['1', 12]]);
    expect(path('2', 2)).toEqual([['2', 2], ['1', 0]]);
    expect(path('3', 4)).toEqual([['3', 4], ['2', 2], ['1', 0]]);
    expect(path('4', 5)).toEqual([['4', 5], ['3', 4], ['2', 2], ['1', 0]]);
    expect(path('5', 7)).toEqual([['5', 7], ['6', 9], ['7', 11], ['1', 12]]);
    expect(path('5', -5)).toEqual([['5', -5], ['6', -3], ['7', -1], ['1', 0]]);
    expect(path('6', 9)).toEqual([['6', 9], ['7', 11], ['1', 12]]);
    expect(path('6', -3)).toEqual([['6', -3], ['7', -1], ['1', 0]]);
    expect(path('7', 11)).toEqual([['7', 11], ['1', 12]]);
    expect(path('7', -1)).toEqual([['7', -1], ['1', 0]]);
  });

  it('starts on the question note and ends on the nearest tonic, in every key', () => {
    for (const tonic of TONICS) {
      for (const degree of DIATONIC_DEGREES) {
        for (const offset of degreePositions(degree)) {
          const midi = tonic + offset;
          const steps = resolutionPath({ mode: 'major', degree, midi, tonic });
          expect(steps[0]).toEqual({ degree, midi });
          const last = steps.at(-1)!;
          expect(last.degree).toBe('1');
          expect(degreeOfMidi(last.midi, tonic)).toBe('1');
          expect(Math.abs(last.midi - midi)).toBeLessThanOrEqual(6);
          if (['2', '3', '4'].includes(degree)) expect(last.midi).toBeLessThan(midi);
          if (['5', '6', '7'].includes(degree)) expect(last.midi).toBeGreaterThan(midi);
          for (const [i, step] of steps.entries()) {
            expect(degreeOfMidi(step.midi, tonic)).toBe(step.degree);
            if (i > 0) expect(Math.abs(step.midi - steps[i - 1]!.midi)).toBeLessThanOrEqual(2);
          }
        }
      }
    }
  });

  it('stays sane for the wide register: nearest-note steps, ending on a tonic within six semitones of the band', () => {
    for (const tonic of TONICS) {
      for (const degree of DIATONIC_DEGREES) {
        for (const offset of widePositions(degree, tonic)) {
          const midi = tonic + offset;
          const steps = resolutionPath({ mode: 'major', degree, midi, tonic });
          expect(steps[0]).toEqual({ degree, midi });
          for (const [i, step] of steps.entries()) {
            expect(degreeOfMidi(step.midi, tonic)).toBe(step.degree);
            expect(step.midi).toBeGreaterThanOrEqual(WIDE_BAND.low - 6);
            expect(step.midi).toBeLessThanOrEqual(WIDE_BAND.high + 6);
            if (i > 0) expect(Math.abs(step.midi - steps[i - 1]!.midi)).toBeLessThanOrEqual(2);
          }
          const last = steps.at(-1)!;
          expect(degreeOfMidi(last.midi, tonic)).toBe('1');
          expect(Math.abs(last.midi - midi)).toBeLessThanOrEqual(6);
        }
      }
    }
  });

  it('has no minor path yet', () => {
    expect(() => resolutionPath({ mode: 'minor', degree: '2', midi: TONIC_MIN + 2, tonic: TONIC_MIN })).toThrow();
  });
});

describe('resolution labels', () => {
  it('shows a path by its ends and names it with every degree, for every major degree', () => {
    const expected: Record<string, [string, string]> = {
      1: ['1', '1'],
      2: ['2→1', '2, 1'],
      3: ['3→1', '3, 2, 1'],
      4: ['4→1', '4, 3, 2, 1'],
      5: ['5→1', '5, 6, 7, 1'],
      6: ['6→1', '6, 7, 1'],
      7: ['7→1', '7, 1'],
    };
    for (const degree of DIATONIC_DEGREES) {
      const degrees = resolutionDegrees('major', degree);
      expect([resolutionLabel(degrees), resolutionSpoken(degrees)]).toEqual(expected[degree]);
    }
  });

  it('has no minor path yet', () => {
    expect(() => resolutionDegrees('minor', '2')).toThrow();
  });
});
