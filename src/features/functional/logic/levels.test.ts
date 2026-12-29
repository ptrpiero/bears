import { describe, expect, it } from 'vitest';
import { CHROMATIC_DEGREES, DEGREE_SEMITONES, DIATONIC_DEGREES, type DegreeId } from '../../../core/music/logic/degrees';
import { MIN_CUSTOM_DEGREES, MINOR_DEGREES } from './degrees';
import {
  customSpec,
  degreePositions,
  FUNCTIONAL_LEVEL_IDS,
  FUNCTIONAL_LEVELS,
  isFunctionalLevel,
  isMelodyLevel,
  levelDegreesHint,
  MELODY_LEVEL_IDS,
  MELODY_LEVELS,
  TRIAD_DEGREES,
  degreesHint,
  playableLevel,
  registerPositions,
  specOf,
  toggleCustomDegree,
  WIDE_BAND,
  widePositions,
} from './levels';
import { writeDegree } from '../../../core/music/logic/notation';

describe('functional levels', () => {
  it('asks 1 3 5, then 1–5, then 1–7 in major (wide at level 4), then the minor levels 5 and 6, narrow, then the chromatic levels 7 and 8, major and wide', () => {
    expect(FUNCTIONAL_LEVELS[1].degrees).toEqual(['1', '3', '5']);
    expect(FUNCTIONAL_LEVELS[2].degrees).toEqual(['1', '2', '3', '4', '5']);
    expect(FUNCTIONAL_LEVELS[3].degrees).toEqual(DIATONIC_DEGREES);
    expect(FUNCTIONAL_LEVELS[4]).toEqual({ mode: 'major', degrees: DIATONIC_DEGREES, register: 'wide' });
    expect(FUNCTIONAL_LEVELS[5]).toEqual({ mode: 'minor', degrees: ['1', '2', 'b3', '4', '5'], register: 'narrow' });
    expect(FUNCTIONAL_LEVELS[6]).toEqual({ mode: 'minor', degrees: ['1', '2', 'b3', '4', '5', 'b6', 'b7', '7'], register: 'narrow' });
    expect(FUNCTIONAL_LEVELS[7]).toEqual({ mode: 'major', degrees: ['1', '2', '3', '4', '#4', '5', '6', 'b7', '7'], register: 'wide' });
    expect(FUNCTIONAL_LEVELS[8]).toEqual({ mode: 'major', degrees: CHROMATIC_DEGREES, register: 'wide' });
    expect(FUNCTIONAL_LEVELS[8].degrees).toHaveLength(12);
    for (const level of FUNCTIONAL_LEVEL_IDS) {
      expect(FUNCTIONAL_LEVELS[level].mode).toBe(level === 5 || level === 6 ? 'minor' : 'major');
      expect(FUNCTIONAL_LEVELS[level].register).toBe([4, 7, 8].includes(level) ? 'wide' : 'narrow');
    }
  });

  it('keeps the tonic as 1 and writes the altered degrees against major, in pitch order', () => {
    for (const level of [5, 6, 7, 8] as const) {
      const { degrees } = FUNCTIONAL_LEVELS[level];
      expect(degrees[0]).toBe('1');
      expect(degrees.map((d) => DEGREE_SEMITONES[d])).toEqual([...degrees.map((d) => DEGREE_SEMITONES[d])].sort((a, b) => a - b));
    }
    expect(FUNCTIONAL_LEVELS[6].degrees).toEqual(expect.arrayContaining(['b3', 'b6', 'b7', '7']));
  });

  it('builds each level on the previous one', () => {
    for (const level of [2, 3, 4, 6, 7, 8] as const) {
      // Level 7 builds on the major scale of levels 3–4, not on the minor level 6 before it.
      const lower = FUNCTIONAL_LEVELS[(level === 6 ? 5 : level === 7 ? 4 : level - 1) as 1 | 2 | 3 | 4 | 5 | 7].degrees;
      expect(FUNCTIONAL_LEVELS[level].degrees).toEqual(expect.arrayContaining([...lower]));
    }
  });

  it('places each degree at its fixed narrow positions, within T-5…T+12', () => {
    const positions = Object.fromEntries(DIATONIC_DEGREES.map((d) => [d, degreePositions(d)]));
    expect(positions).toEqual({ 1: [0, 12], 2: [2], 3: [4], 4: [5], 5: [-5, 7], 6: [-3, 9], 7: [-1, 11] });
  });

  it('places the minor degrees a semitone below their major twins, within T-5…T+12', () => {
    expect(Object.fromEntries(MINOR_DEGREES.map((d) => [d, degreePositions(d)]))).toEqual({
      1: [0, 12],
      2: [2],
      b3: [3],
      4: [5],
      5: [-5, 7],
      b6: [-4, 8],
      b7: [-2, 10],
      7: [-1, 11],
    });
  });

  it('runs every stored level at itself, and one beyond the levels at the highest level below it', () => {
    expect(FUNCTIONAL_LEVEL_IDS.map(playableLevel)).toEqual([...FUNCTIONAL_LEVEL_IDS]);
    expect(playableLevel(9)).toBe(8);
    expect(playableLevel(0)).toBe(1);
  });

  it('places a wide degree at every octave inside the band, for every tonic', () => {
    expect(widePositions('1', 60)).toEqual([-12, 0, 12]);
    expect(widePositions('1', 55)).toEqual([0, 12, 24]);
    expect(widePositions('5', 66)).toEqual([-17, -5, 7]);
    expect(registerPositions('3', 'narrow', 60)).toEqual([4]);
    expect(registerPositions('3', 'wide', 60)).toEqual(widePositions('3', 60));
    for (let tonic = 55; tonic <= 66; tonic++) {
      for (const degree of CHROMATIC_DEGREES) {
        const offsets = widePositions(degree, tonic);
        expect(offsets.length).toBeGreaterThanOrEqual(2);
        for (const offset of offsets) {
          expect(tonic + offset).toBeGreaterThanOrEqual(WIDE_BAND.low);
          expect(tonic + offset).toBeLessThanOrEqual(WIDE_BAND.high);
        }
      }
    }
  });

  it('gives b2 and #4 one narrow position each, between their neighbours, for the melodies of levels 7–8', () => {
    expect(degreePositions('b2')).toEqual([1]);
    expect(degreePositions('#4')).toEqual([6]);
  });

  it('defines the melody levels M1–M3 (musicologist §1.4)', () => {
    expect(MELODY_LEVELS).toEqual({
      1: { notes: 2, maxLeap: 4, triadEnding: true },
      2: { notes: 3, maxLeap: 7, triadEnding: false },
      3: { notes: 3, maxLeap: Infinity, triadEnding: false },
    });
    expect(TRIAD_DEGREES).toEqual({ major: ['1', '3', '5'], minor: ['1', 'b3', '5'] });
    expect(MELODY_LEVEL_IDS.every(isMelodyLevel)).toBe(true);
    for (const v of [0, 4, '1', null, 1.5]) expect(isMelodyLevel(v)).toBe(false);
  });

  it('guards level ids', () => {
    expect(isFunctionalLevel(1)).toBe(true);
    expect(isFunctionalLevel(3)).toBe(true);
    expect(isFunctionalLevel(4)).toBe(true);
    expect(isFunctionalLevel(6)).toBe(true);
    expect(isFunctionalLevel(8)).toBe(true);
    expect(isFunctionalLevel(9)).toBe(false);
    expect(isFunctionalLevel('1')).toBe(false);
  });
});

describe('levelDegreesHint', () => {
  it('lists the degrees of a level as numbers, and the whole scale as a range', () => {
    expect(levelDegreesHint(1)).toBe('1 3 5');
    expect(levelDegreesHint(2)).toBe('1 2 3 4 5');
    expect(levelDegreesHint(3)).toBe('1–7');
    expect(levelDegreesHint(4)).toBe('1–7');
    expect(levelDegreesHint(5)).toBe('1 2 ♭3 4 5');
    expect(levelDegreesHint(6)).toBe('1 2 ♭3 4 5 ♭6 ♭7 7');
    expect(levelDegreesHint(7)).toBe('1 2 3 4 ♯4 5 6 ♭7 7');
    expect(levelDegreesHint(8)).toBe('1 ♭2 2 ♭3 3 4 ♯4 5 ♭6 6 ♭7 7');
  });

  it('writes a range only for the major scale, not for another seven degrees', () => {
    expect(degreesHint(DIATONIC_DEGREES)).toBe('1–7');
    expect(degreesHint(['1', '2', 'b3', '4', '5', 'b6', 'b7'])).toBe('1 2 ♭3 4 5 ♭6 ♭7');
    // In the notation of the language: Italian.
    expect(degreesHint(DIATONIC_DEGREES, (degree) => writeDegree('it', degree))).toBe('I–VII');
    expect(degreesHint(['1', 'b3', '5'], (degree) => writeDegree('it', degree))).toBe('I ♭III V');
  });
});

describe('custom degree set (#139, decision D33)', () => {
  it('keeps the degrees in pitch order, whatever the order picked', () => {
    expect(customSpec(['5', '1', 'b3']).degrees).toEqual(['1', 'b3', '5']);
  });

  it('is minor only for a set inside the minor degrees that holds b3 or b6', () => {
    expect(customSpec(['1', 'b3', '5'])).toEqual({ mode: 'minor', degrees: ['1', 'b3', '5'], register: 'narrow' });
    expect(customSpec(['1', '2', 'b6']).mode).toBe('minor');
    expect(customSpec(MINOR_DEGREES).mode).toBe('minor');
    // No minor-only degree, a major one among them, or a degree the minor set lacks: major.
    expect(customSpec(['1', '2', '5', '7']).mode).toBe('major');
    expect(customSpec(['1', 'b7', '5']).mode).toBe('major');
    expect(customSpec(['1', '3', 'b3', '5']).mode).toBe('major');
    expect(customSpec(['1', 'b3', '#4']).mode).toBe('major');
  });

  it('is wide only in major with an altered degree, like levels 7 and 8', () => {
    expect(customSpec(['1', '3', '5'])).toEqual({ mode: 'major', degrees: ['1', '3', '5'], register: 'narrow' });
    expect(customSpec(DIATONIC_DEGREES).register).toBe('narrow');
    expect(customSpec(['1', '3', 'b7']).register).toBe('wide');
    expect(customSpec(['1', 'b2', '5']).register).toBe('wide');
    expect(customSpec(['1', 'b3', '5', 'b7']).register).toBe('narrow');
    expect(customSpec(CHROMATIC_DEGREES)).toEqual(FUNCTIONAL_LEVELS[8]);
  });

  it('is described by a level\'s own spec through specOf', () => {
    expect(specOf(3)).toBe(FUNCTIONAL_LEVELS[3]);
    const spec = customSpec(['1', '5']);
    expect(specOf(spec)).toBe(spec);
  });

  it('toggles a degree in and out, never below the minimum, and keeps the pitch order', () => {
    expect(toggleCustomDegree(['1', '5'], '3')).toEqual(['1', '3', '5']);
    expect(toggleCustomDegree(['1', '3', '5'], '3')).toEqual(['1', '5']);
    expect(MIN_CUSTOM_DEGREES).toBe(2);
    expect(toggleCustomDegree(['1', '5'], '5')).toEqual(['1', '5']);
    expect(toggleCustomDegree(['5', '1'], '5')).toEqual(['1', '5']);
  });

  it('hints its degrees like a level, a range only for the seven major ones', () => {
    expect(degreesHint(customSpec(['1', 'b3', '5']).degrees)).toBe('1 ♭3 5');
    expect(degreesHint(customSpec(DIATONIC_DEGREES).degrees)).toBe('1–7');
  });

  it('can be built for every subset of the twelve degrees of the minimum size or more', () => {
    for (let mask = 0; mask < 1 << CHROMATIC_DEGREES.length; mask++) {
      const degrees = CHROMATIC_DEGREES.filter((_, i) => mask & (1 << i)) as DegreeId[];
      if (degrees.length < MIN_CUSTOM_DEGREES) continue;
      const spec = customSpec(degrees);
      expect(spec.degrees).toEqual(degrees);
      // Every degree has a position in the register it is asked in.
      for (const degree of degrees) expect(registerPositions(degree, spec.register, 60).length).toBeGreaterThan(0);
    }
  });
});
