import { describe, expect, it } from 'vitest';
import { CHOOSE_INTERVAL_IDS, type IntervalId, sortIntervalIds } from './intervals';
import {
  intervalsForLevel,
  isLevelNumber,
  LEVEL_NUMBERS,
  LISTEN_LEVELS,
  MAX_LEVEL,
  playableLevel,
  SING_LEVELS,
  EXPERIENCES,
  intervalsForSingLevel,
  levelsForExperience,
  resolveIntervals,
  resolveSingIntervals,
  singPool,
  toggleCustomInterval,
} from './levels';

const listenAdds: readonly (readonly IntervalId[])[] = [
  ['M3', 'P5', 'P8'], ['m3', 'P4'], ['M2', 'M6', 'm6'], ['m2', 'm7', 'M7', 'TT'],
  [], [], [], ['M9', 'm10', 'M10', 'P12'],
];
const singAdds: readonly (readonly IntervalId[])[] = [
  ['M2', 'm3', 'M3'], ['P4', 'P5', 'P8'], ['m2', 'm6', 'M6'], ['m7', 'M7', 'TT'],
  [], [], [], [],
];

describe('levels', () => {
  it.each(LEVEL_NUMBERS)('listening level %i has exactly the cumulative intervals and directions', (level) => {
    const ids = intervalsForLevel(level);
    expect(ids).toEqual(listenAdds.slice(0, level).flat());
    expect(new Set(ids).size).toBe(ids.length);
    expect(LISTEN_LEVELS[level].directions).toEqual(level <= 4 ? ['ascending'] : level === 5 ? ['descending']
      : level === 6 ? ['ascending', 'descending'] : ['ascending', 'descending', 'harmonic']);
  });

  it('includes every listening interval at the top level', () => {
    expect(sortIntervalIds(intervalsForLevel(MAX_LEVEL))).toEqual(CHOOSE_INTERVAL_IDS);
  });

  it('reads saved levels in the playable range without migrating', () => {
    for (const n of LEVEL_NUMBERS) {
      expect(isLevelNumber(n)).toBe(true);
      expect(playableLevel(n)).toBe(n);
    }
    expect(isLevelNumber(MAX_LEVEL + 1)).toBe(false);
    expect(playableLevel(MAX_LEVEL + 1)).toBe(MAX_LEVEL);
    expect(playableLevel('custom')).toBe('custom');
    for (const invalid of [0, '2', 'x', 1.5, NaN, Infinity, undefined]) {
      expect(isLevelNumber(invalid)).toBe(false);
      expect(playableLevel(invalid)).toBe(1);
    }
  });

  it.each(LEVEL_NUMBERS)('uses the definitive singing table at level %i', (level) => {
    const ids = intervalsForSingLevel(level);
    expect(ids).toEqual(singAdds.slice(0, level).flat());
    expect(new Set(ids).size).toBe(ids.length);
    expect(SING_LEVELS[level].directions).toEqual(level <= 4 ? ['ascending'] : level === 5 ? ['descending']
      : ['ascending', 'descending']);
  });

  it('resolveIntervals uses the manual selection in custom mode', () => {
    expect(resolveIntervals('custom', ['m2', 'TT'])).toEqual(['m2', 'TT']);
    expect(resolveIntervals(1, ['m2', 'TT'])).toEqual(['M3', 'P5', 'P8']);
  });
});

describe('singing levels', () => {
  it('custom: the manual selection, unison included', () => {
    expect(resolveSingIntervals('custom', ['P1', 'P5'])).toEqual(['P1', 'P5']);
    expect(resolveSingIntervals(1, ['P5'])).toEqual(singAdds[0]);
  });

  it('with levels the level decides, with custom the chosen direction', () => {
    expect(singPool(1, [], 'descending')).toMatchObject({ mode: 'ascending', intervals: singAdds[0] });
    expect(singPool(6, [], 'ascending').mode).toBe('mixed');
    expect(singPool('custom', ['m3', 'P5'], 'descending')).toMatchObject({
      mode: 'descending',
      intervals: ['m3', 'P5'],
    });
    expect(singPool('custom', ['m3', 'P5'], 'harmonic').mode).toBe('ascending');
  });
});

describe('levelsForExperience', () => {
  it('caps the starting singing level at 2', () => {
    expect(EXPERIENCES.map(levelsForExperience)).toEqual([
      { level: 1, singLevel: 1 },
      { level: 2, singLevel: 2 },
      { level: 3, singLevel: 2 },
    ]);
  });
});

describe('toggleCustomInterval', () => {
  it('adds an interval keeping the list sorted', () => {
    expect(toggleCustomInterval(['P5', 'M3'], 'm2')).toEqual(sortIntervalIds(['P5', 'M3', 'm2']));
  });

  it('removes an interval', () => {
    expect(toggleCustomInterval(['M3', 'P5', 'P8'], 'P5')).toEqual(['M3', 'P8']);
  });

  it('never goes below the minimum number of intervals', () => {
    expect(toggleCustomInterval(['M3', 'P5'], 'P5')).toEqual(['M3', 'P5']);
  });
});
