import { describe, expect, it } from 'vitest';
import { DIATONIC_DEGREES } from './degrees';
import { degreePositions, FUNCTIONAL_LEVEL_IDS, FUNCTIONAL_LEVELS, isFunctionalLevel, levelDegreesHint, degreesHint, playableLevel } from './levels';

describe('functional levels', () => {
  it('asks 1 3 5, then 1–5, then 1–7, all in major and in the narrow register', () => {
    expect(FUNCTIONAL_LEVELS[1].degrees).toEqual(['1', '3', '5']);
    expect(FUNCTIONAL_LEVELS[2].degrees).toEqual(['1', '2', '3', '4', '5']);
    expect(FUNCTIONAL_LEVELS[3].degrees).toEqual(DIATONIC_DEGREES);
    for (const level of FUNCTIONAL_LEVEL_IDS) {
      expect(FUNCTIONAL_LEVELS[level].mode).toBe('major');
      expect(FUNCTIONAL_LEVELS[level].register).toBe('narrow');
    }
  });

  it('builds each level on the previous one', () => {
    for (const level of [2, 3] as const) {
      const lower = FUNCTIONAL_LEVELS[(level - 1) as 1 | 2].degrees;
      expect(FUNCTIONAL_LEVELS[level].degrees).toEqual(expect.arrayContaining([...lower]));
    }
  });

  it('places each degree at its fixed narrow positions, within T-5…T+12', () => {
    const positions = Object.fromEntries(DIATONIC_DEGREES.map((d) => [d, degreePositions(d, 'narrow')]));
    expect(positions).toEqual({ 1: [0, 12], 2: [2], 3: [4], 4: [5], 5: [-5, 7], 6: [-3, 9], 7: [-1, 11] });
  });

  it('runs a stored level that does not exist yet at the highest level below it', () => {
    expect(FUNCTIONAL_LEVEL_IDS.map(playableLevel)).toEqual([...FUNCTIONAL_LEVEL_IDS]);
    expect(playableLevel(8)).toBe(3);
    expect(playableLevel(0)).toBe(1);
  });

  it('has no narrow position for chromatic degrees yet', () => {
    expect(() => degreePositions('#4', 'narrow')).toThrow();
  });

  it('guards level ids', () => {
    expect(isFunctionalLevel(1)).toBe(true);
    expect(isFunctionalLevel(3)).toBe(true);
    expect(isFunctionalLevel(4)).toBe(false);
    expect(isFunctionalLevel('1')).toBe(false);
  });
});

describe('levelDegreesHint', () => {
  it('lists the degrees of a level as numbers, and the whole scale as a range', () => {
    expect(levelDegreesHint(1)).toBe('1 3 5');
    expect(levelDegreesHint(2)).toBe('1 2 3 4 5');
    expect(levelDegreesHint(3)).toBe('1–7');
  });

  it('writes a range only for the major scale, not for another seven degrees', () => {
    expect(degreesHint(DIATONIC_DEGREES)).toBe('1–7');
    expect(degreesHint(['1', '2', 'b3', '4', '5', 'b6', 'b7'])).toBe('1 2 b3 4 5 b6 b7');
  });
});
