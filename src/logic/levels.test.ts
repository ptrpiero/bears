import { describe, expect, it } from 'vitest';
import { CHOOSE_INTERVAL_IDS, SING_INTERVAL_IDS, type IntervalId, sortIntervalIds } from './intervals';
import {
  cumulative,
  intervalsForLevel,
  isLevelNumber,
  LEVEL_NUMBERS,
  LISTEN_LEVELS,
  MAX_LEVEL,
  playableLevel,
  SING_LEVELS,
  SING_LEVEL_NUMBERS,
  EXPERIENCES,
  intervalsForSingLevel,
  levelsForExperience,
  resolveIntervals,
  resolveSingIntervals,
  singDirections,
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
    expect(playableLevel(MAX_LEVEL + 1, SING_LEVEL_NUMBERS)).toBe(4);
    expect(playableLevel('custom')).toBe('custom');
    for (const invalid of [0, '2', 'x', 1.5, NaN, Infinity, undefined]) {
      expect(isLevelNumber(invalid)).toBe(false);
      expect(playableLevel(invalid)).toBe(1);
    }
  });

  it.each(LEVEL_NUMBERS)('stages the definitive singing table at level %i for F7', (level) => {
    const ids = cumulative(SING_LEVELS, level);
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
  const sortedSing = (level: 1 | 2 | 3 | 4) => sortIntervalIds(intervalsForSingLevel(level));

  it('from near notes to leaps', () => {
    expect(sortedSing(1)).toEqual(['P1', 'M2']);
    expect(sortedSing(2)).toEqual(['P1', 'm2', 'M2', 'm3', 'M3']);
    expect(sortedSing(3)).toEqual(['P1', 'm2', 'M2', 'm3', 'M3', 'P4', 'P5', 'P8']);
    expect(sortedSing(4)).toEqual([...SING_INTERVAL_IDS]);
    const l4 = intervalsForSingLevel(4);
    expect(new Set(l4).size).toBe(l4.length);
  });

  it('custom: the manual selection, unison included', () => {
    expect(resolveSingIntervals('custom', ['P1', 'P5'])).toEqual(['P1', 'P5']);
    expect(resolveSingIntervals(1, ['P5'])).toEqual(['P1', 'M2']);
  });

  it('directions: first only ascending, then descending too', () => {
    expect(singDirections(1, false)).toEqual(['ascending']);
    expect(singDirections(1, true)).toEqual(['ascending']);
    expect(singDirections(2, false)).toEqual(['ascending']);
    expect(singDirections(2, true)).toEqual(['ascending', 'descending']);
    expect(singDirections(3, false)).toEqual(['ascending', 'descending']);
    expect(singDirections(4, false)).toEqual(['ascending', 'descending']);
  });

  it('with levels the level decides, with custom the chosen direction', () => {
    expect(singPool(1, [], 'descending', false)).toMatchObject({ mode: 'ascending', intervals: ['P1', 'M2'] });
    expect(singPool(3, [], 'ascending', false).mode).toBe('mixed');
    expect(singPool('custom', ['m3', 'P5'], 'descending', false)).toMatchObject({
      mode: 'descending',
      intervals: ['m3', 'P5'],
    });
    expect(singPool('custom', ['m3', 'P5'], 'harmonic', false).mode).toBe('ascending');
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
