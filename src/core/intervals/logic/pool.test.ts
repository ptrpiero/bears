import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type Settings } from '../../settings/logic/settings';
import { intervalsForLevel, intervalsForSingLevel, LEVEL_NUMBERS, LISTEN_LEVELS } from './levels';
import { getInterval } from './intervals';
import { poolDirections } from './modes';
import { poolKey, questionPool, singingQuestionPool } from './pool';
import { generateQuestion } from './question';
import { seededRng } from '../../../test/rng';
import { VOICE_RANGES } from '../../music/logic/voices';

const settings = (patch: Partial<Settings>): Settings => ({ ...DEFAULT_SETTINGS, ...patch });

describe('listening pool', () => {
  it.each(LEVEL_NUMBERS)('level %i uses the numbered directions and intervals', level => {
    const pool = questionPool(settings({ level, mode: 'harmonic' }));
    expect(pool.intervals).toEqual(intervalsForLevel(level));
    expect(poolDirections(pool.mode, pool.directions)).toEqual(LISTEN_LEVELS[level].directions);
    expect(pool.range).toBeUndefined();
  });

  it('uses the saved list and mode for custom listening', () => {
    const pool = questionPool(settings({ level: 'custom', mode: 'harmonic', customIntervals: ['m2', 'TT'] }));
    expect(pool).toEqual({ intervals: ['m2', 'TT'], mode: 'harmonic' });
  });

  it('deduplicates independently by pool and ignores the saved numbered mode and voices', () => {
    const s = settings({ level: 4 });
    expect(poolKey({ ...s, level: 5 })).not.toBe(poolKey(s));
    expect(poolKey({ ...s, level: 3 })).not.toBe(poolKey(s));
    expect(poolKey({ ...s, mode: 'descending', voices: ['B'] })).toBe(poolKey(s));
    expect(poolKey({ ...s, practice: 'sing' })).not.toBe(poolKey(s));
  });
});

describe('singing pool', () => {
  it.each(LEVEL_NUMBERS)('level %i uses its directions and shrinks the nominal vocal register', singLevel => {
    const pool = singingQuestionPool(settings({ practice: 'sing', voices: ['S'], singLevel, mode: 'harmonic' }));
    const margin = [3, 3, 3, 3, 2, 2, 1, 0][singLevel - 1]!;
    expect(pool.intervals).toEqual(intervalsForSingLevel(singLevel));
    expect(poolDirections(pool.mode, pool.directions)).toEqual(
      singLevel <= 4 ? ['ascending'] : singLevel === 5 ? ['descending'] : ['ascending', 'descending'],
    );
    expect(pool).toMatchObject({ margin, range: { low: VOICE_RANGES.S.low + margin, high: VOICE_RANGES.S.high - margin } });
    const rng = seededRng(singLevel);
    for (let i = 0; i < 40; i++) {
      const q = generateQuestion({ ...pool, rng });
      for (const midi of [q.startMidi, q.endMidi]) {
        expect(midi).toBeGreaterThanOrEqual(pool.range.low);
        expect(midi).toBeLessThanOrEqual(pool.range.high);
      }
    }
  });

  it('caps the margin and excludes wide intervals when the measured range is narrow', () => {
    const s = settings({ practice: 'sing', singLevel: 4, measuredRange: { low: 60, high: 72 } });
    const pool = singingQuestionPool(s);
    expect(pool).toMatchObject({ margin: 2, range: { low: 62, high: 70 } });
    expect(pool.intervals).toEqual(intervalsForSingLevel(4).filter(id => getInterval(id).semitones <= 8));
    expect(pool.intervals).not.toContain('P8');
    expect(poolKey(s)).not.toBe(poolKey({ ...s, measuredRange: null }));
    expect(poolKey({ ...s, singLevel: 7 })).not.toBe(poolKey({ ...s, singLevel: 8 }));
  });

  it('filters custom intervals using the whole measured range and falls back only for an empty selection', () => {
    const s = settings({ practice: 'sing', singLevel: 'custom', mode: 'harmonic', measuredRange: { low: 60, high: 69 } });
    expect(singingQuestionPool({ ...s, singCustomIntervals: ['P5', 'P8'] })).toMatchObject({
      mode: 'ascending', intervals: ['P5'], margin: 0, range: { low: 60, high: 69 },
    });
    expect(singingQuestionPool({ ...s, singCustomIntervals: ['M7', 'P8'] })).toMatchObject({
      intervals: intervalsForSingLevel(1), margin: 0, range: { low: 60, high: 69 },
    });
  });
});
