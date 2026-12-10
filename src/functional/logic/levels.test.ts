import { describe, expect, it } from 'vitest';
import { DIATONIC_DEGREES } from './degrees';
import {
  degreePositions,
  FUNCTIONAL_LEVEL_IDS,
  FUNCTIONAL_LEVELS,
  isFunctionalLevel,
  levelDegreesHint,
  degreesHint,
  playableLevel,
  registerPositions,
  WIDE_BAND,
  widePositions,
} from './levels';

describe('functional levels', () => {
  it('asks 1 3 5, then 1–5, then 1–7, all in major; narrow up to level 3, wide at level 4', () => {
    expect(FUNCTIONAL_LEVELS[1].degrees).toEqual(['1', '3', '5']);
    expect(FUNCTIONAL_LEVELS[2].degrees).toEqual(['1', '2', '3', '4', '5']);
    expect(FUNCTIONAL_LEVELS[3].degrees).toEqual(DIATONIC_DEGREES);
    expect(FUNCTIONAL_LEVELS[4]).toEqual({ mode: 'major', degrees: DIATONIC_DEGREES, register: 'wide' });
    for (const level of FUNCTIONAL_LEVEL_IDS) {
      expect(FUNCTIONAL_LEVELS[level].mode).toBe('major');
      expect(FUNCTIONAL_LEVELS[level].register).toBe(level === 4 ? 'wide' : 'narrow');
    }
  });

  it('builds each level on the previous one', () => {
    for (const level of [2, 3, 4] as const) {
      const lower = FUNCTIONAL_LEVELS[(level - 1) as 1 | 2 | 3].degrees;
      expect(FUNCTIONAL_LEVELS[level].degrees).toEqual(expect.arrayContaining([...lower]));
    }
  });

  it('places each degree at its fixed narrow positions, within T-5…T+12', () => {
    const positions = Object.fromEntries(DIATONIC_DEGREES.map((d) => [d, degreePositions(d)]));
    expect(positions).toEqual({ 1: [0, 12], 2: [2], 3: [4], 4: [5], 5: [-5, 7], 6: [-3, 9], 7: [-1, 11] });
  });

  it('runs a stored level that does not exist yet at the highest level below it', () => {
    expect(FUNCTIONAL_LEVEL_IDS.map(playableLevel)).toEqual([...FUNCTIONAL_LEVEL_IDS]);
    expect(playableLevel(8)).toBe(4);
    expect(playableLevel(5)).toBe(4);
    expect(playableLevel(0)).toBe(1);
  });

  it('places a wide degree at every octave inside the band, for every tonic', () => {
    expect(widePositions('1', 60)).toEqual([-12, 0, 12]);
    expect(widePositions('1', 55)).toEqual([0, 12, 24]);
    expect(widePositions('5', 66)).toEqual([-17, -5, 7]);
    expect(registerPositions('3', 'narrow', 60)).toEqual([4]);
    expect(registerPositions('3', 'wide', 60)).toEqual(widePositions('3', 60));
    for (let tonic = 55; tonic <= 66; tonic++) {
      for (const degree of DIATONIC_DEGREES) {
        const offsets = widePositions(degree, tonic);
        expect(offsets.length).toBeGreaterThanOrEqual(2);
        for (const offset of offsets) {
          expect(tonic + offset).toBeGreaterThanOrEqual(WIDE_BAND.low);
          expect(tonic + offset).toBeLessThanOrEqual(WIDE_BAND.high);
        }
      }
    }
  });

  it('has no narrow position for chromatic degrees yet', () => {
    expect(() => degreePositions('#4')).toThrow();
  });

  it('guards level ids', () => {
    expect(isFunctionalLevel(1)).toBe(true);
    expect(isFunctionalLevel(3)).toBe(true);
    expect(isFunctionalLevel(4)).toBe(true);
    expect(isFunctionalLevel(5)).toBe(false);
    expect(isFunctionalLevel('1')).toBe(false);
  });
});

describe('levelDegreesHint', () => {
  it('lists the degrees of a level as numbers, and the whole scale as a range', () => {
    expect(levelDegreesHint(1)).toBe('1 3 5');
    expect(levelDegreesHint(2)).toBe('1 2 3 4 5');
    expect(levelDegreesHint(3)).toBe('1–7');
    expect(levelDegreesHint(4)).toBe('1–7');
  });

  it('writes a range only for the major scale, not for another seven degrees', () => {
    expect(degreesHint(DIATONIC_DEGREES)).toBe('1–7');
    expect(degreesHint(['1', '2', 'b3', '4', '5', 'b6', 'b7'])).toBe('1 2 b3 4 5 b6 b7');
  });
});
