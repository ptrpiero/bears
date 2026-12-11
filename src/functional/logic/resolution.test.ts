import { describe, expect, it } from 'vitest';
import { CHROMATIC_DEGREES, degreeSymbol, DIATONIC_DEGREES, MINOR_DEGREES, type DegreeId } from './degrees';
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

  it('has no minor path for a degree the minor levels do not ask', () => {
    expect(() => resolutionPath({ mode: 'minor', degree: '3', midi: TONIC_MIN + 4, tonic: TONIC_MIN })).toThrow();
    expect(() => resolutionPath({ mode: 'minor', degree: '#4', midi: TONIC_MIN + 6, tonic: TONIC_MIN })).toThrow();
  });

  it('goes home along the chromatic paths of the musicologist: a half step in the tendency direction, then the shortest way', () => {
    expect(path('#4', 6)).toEqual([['#4', 6], ['5', 7], ['1', 12]]);
    expect(path('#4', -6)).toEqual([['#4', -6], ['5', -5], ['1', 0]]);
    expect(path('b7', 10)).toEqual([['b7', 10], ['1', 12]]);
    expect(path('b7', -2)).toEqual([['b7', -2], ['1', 0]]);
    expect(path('b3', 3)).toEqual([['b3', 3], ['2', 2], ['1', 0]]);
    expect(path('b6', 8)).toEqual([['b6', 8], ['5', 7], ['1', 12]]);
    expect(path('b6', -4)).toEqual([['b6', -4], ['5', -5], ['1', 0]]);
    expect(path('b2', 1)).toEqual([['b2', 1], ['1', 0]]);
    expect(path('b2', 13)).toEqual([['b2', 13], ['1', 12]]);
  });

  it('has a major path for each of the twelve degrees, at most four notes, every note of its degree, in every key and wide position', () => {
    for (const tonic of TONICS) {
      for (const degree of CHROMATIC_DEGREES) {
        for (const offset of widePositions(degree, tonic)) {
          const midi = tonic + offset;
          const steps = resolutionPath({ mode: 'major', degree, midi, tonic });
          expect(steps.length).toBeLessThanOrEqual(4);
          expect(steps[0]).toEqual({ degree, midi });
          for (const step of steps) expect(degreeOfMidi(step.midi, tonic)).toBe(step.degree);
          const last = steps.at(-1)!;
          expect(last.degree).toBe('1');
          expect(Math.abs(last.midi - midi)).toBeLessThanOrEqual(6);
          // The first step of an altered degree is its half step: ♯4 up to 5, the flat ones down (♭7 up a whole step home).
          if (degree === '#4') expect(steps[1]!.midi - midi).toBe(1);
          if (['b2', 'b3', 'b6'].includes(degree)) expect(steps[1]!.midi - midi).toBe(-1);
        }
      }
    }
  });

  it('goes home along the minor paths of the musicologist, from each narrow position', () => {
    const minor = (degree: DegreeId, offset: number) =>
      resolutionPath({ mode: 'minor', degree, midi: TONIC_MIN + offset, tonic: TONIC_MIN }).map((step) => [step.degree, step.midi - TONIC_MIN]);
    expect(minor('2', 2)).toEqual([['2', 2], ['1', 0]]);
    expect(minor('b3', 3)).toEqual([['b3', 3], ['2', 2], ['1', 0]]);
    expect(minor('4', 5)).toEqual([['4', 5], ['b3', 3], ['2', 2], ['1', 0]]);
    // 5 leaps to the nearest tonic (the bass's V–I), avoiding the raised 6.
    expect(minor('5', 7)).toEqual([['5', 7], ['1', 12]]);
    expect(minor('5', -5)).toEqual([['5', -5], ['1', 0]]);
    // b6 falls a half step to 5, then leaps; b7 (subtonic) steps up a whole step to the tonic.
    expect(minor('b6', 8)).toEqual([['b6', 8], ['5', 7], ['1', 12]]);
    expect(minor('b6', -4)).toEqual([['b6', -4], ['5', -5], ['1', 0]]);
    expect(minor('b7', 10)).toEqual([['b7', 10], ['1', 12]]);
    expect(minor('b7', -2)).toEqual([['b7', -2], ['1', 0]]);
    expect(minor('7', 11)).toEqual([['7', 11], ['1', 12]]);
    expect(minor('7', -1)).toEqual([['7', -1], ['1', 0]]);
  });

  it('starts on the note and ends on the nearest tonic in every key, for every minor degree and position', () => {
    for (const tonic of TONICS) {
      for (const degree of MINOR_DEGREES) {
        for (const offset of degreePositions(degree)) {
          const midi = tonic + offset;
          const steps = resolutionPath({ mode: 'minor', degree, midi, tonic });
          expect(steps[0]).toEqual({ degree, midi });
          const last = steps.at(-1)!;
          expect(degreeOfMidi(last.midi, tonic)).toBe('1');
          expect(Math.abs(last.midi - midi)).toBeLessThanOrEqual(5);
          for (const step of steps) expect(degreeOfMidi(step.midi, tonic)).toBe(step.degree);
        }
      }
    }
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

  it('shows a minor path by its ends in symbols and names it with the caller\'s spoken degrees', () => {
    for (const degree of MINOR_DEGREES) {
      const degrees = resolutionDegrees('minor', degree);
      const ends = degrees.length > 1 ? `${degreeSymbol(degrees[0]!)}→${degreeSymbol(degrees.at(-1)!)}` : degreeSymbol(degrees[0]!);
      expect(resolutionLabel(degrees)).toBe(ends);
      expect(resolutionSpoken(degrees, (d) => `<${d}>`)).toBe(degrees.map((d) => `<${d}>`).join(', '));
      // Without a speaker the ids are joined as they are.
      expect(resolutionSpoken(degrees)).toBe(degrees.join(', '));
    }
    expect(resolutionLabel(resolutionDegrees('minor', 'b6'))).toContain(degreeSymbol('b6'));
  });

  it('shows a chromatic path with its accidental: ♯4→1, ♭2→1', () => {
    expect(resolutionLabel(resolutionDegrees('major', '#4'))).toBe('♯4→1');
    expect(resolutionLabel(resolutionDegrees('major', 'b2'))).toBe('♭2→1');
    expect(resolutionSpoken(resolutionDegrees('major', '#4'), (d) => `<${d}>`)).toBe('<#4>, <5>, <1>');
  });
});
