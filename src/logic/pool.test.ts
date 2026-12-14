import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type Settings } from './settings';
import { DESCENDING_UNLOCK_RUN, intervalsForLevel, intervalsForSingLevel, LEVEL_NUMBERS, LISTEN_LEVELS } from './levels';
import { DIRECTIONS, SING_DIRECTIONS } from './modes';
import { poolKey, questionDirections, questionPool, unlockedFor } from './pool';
import { newSingSession, recordSingRound, type SingSession } from './score';
import { rangeForVoices } from './voices';

const settings = (patch: Partial<Settings>): Settings => ({ ...DEFAULT_SETTINGS, ...patch });

/** A singing session at `level` with descending unlocked. */
function unlocked(level: Settings['singLevel']): SingSession {
  let session = newSingSession(level);
  for (let i = 0; i < DESCENDING_UNLOCK_RUN; i++) session = recordSingRound(session, level, 3, DESCENDING_UNLOCK_RUN);
  return session;
}

describe('unlockedFor', () => {
  it('is true only for the sing level the session belongs to', () => {
    expect(unlockedFor(unlocked(2), settings({ singLevel: 2 }))).toBe(true);
    expect(unlockedFor(unlocked(2), settings({ singLevel: 3 }))).toBe(false);
    expect(unlockedFor(newSingSession(2), settings({ singLevel: 2 }))).toBe(false);
  });
});

describe('questionPool', () => {
  it.each(LEVEL_NUMBERS)('listening level %i sets the intervals and exact directions', level => {
    const s = settings({ practice: 'choose', level, mode: 'harmonic' });
    const session = newSingSession(1);
    const pool = questionPool(s, session);
    const directions = LISTEN_LEVELS[level].directions;
    expect(pool.intervals).toEqual(intervalsForLevel(level));
    expect(questionDirections(s, session)).toEqual(directions);
    expect(pool.mode).toBe(directions.length === 1 ? directions[0] : 'mixed');
  });

  it('listening: the custom list', () => {
    const pool = questionPool(settings({ practice: 'choose', level: 'custom', customIntervals: ['m2', 'TT'] }), newSingSession(1));
    expect(pool.intervals).toEqual(['m2', 'TT']);
  });

  it('singing level 2: ascending, then both directions once descending is unlocked', () => {
    const s = settings({ practice: 'sing', singLevel: 2 });
    expect(questionPool(s, newSingSession(2))).toMatchObject({ intervals: intervalsForSingLevel(2), directions: ['ascending'] });
    expect(questionPool(s, unlocked(2)).mode).toBe('mixed');
  });

  it('singing custom: the user direction, harmonic played as ascending', () => {
    const s = settings({ practice: 'sing', singLevel: 'custom', mode: 'harmonic', singCustomIntervals: ['P1', 'P5'] });
    expect(questionPool(s, newSingSession('custom'))).toMatchObject({ intervals: ['P1', 'P5'], mode: 'ascending', directions: SING_DIRECTIONS });
  });

  it('singing: the notes stay in the range of the selected voices', () => {
    const s = settings({ practice: 'sing', voices: ['S', 'B'] });
    expect(questionPool(s, newSingSession(1)).range).toEqual(rangeForVoices(['S', 'B']));
  });

  it('listening: the voices do not set the range (their chips are shown only in singing)', () => {
    const s = settings({ practice: 'choose', voices: ['S', 'B'] });
    expect(questionPool(s, newSingSession(1)).range).toBeUndefined();
  });
});

describe('questionDirections', () => {
  it('a fixed mode asks its own direction, mixed listening every direction', () => {
    expect(questionDirections(settings({ practice: 'choose', level: 'custom', mode: 'descending' }), newSingSession(1))).toEqual(['descending']);
    expect(questionDirections(settings({ practice: 'choose', level: 'custom', mode: 'mixed' }), newSingSession(1))).toEqual(DIRECTIONS);
  });

  it('singing level 2 counts descending once unlocked', () => {
    const s = settings({ practice: 'sing', singLevel: 2 });
    expect(questionDirections(s, newSingSession(2))).toEqual(['ascending']);
    expect([...questionDirections(s, unlocked(2))].sort()).toEqual(['ascending', 'descending']);
  });
});

describe('poolKey', () => {
  const session = newSingSession(1);

  it('changes with the intervals or effective directions, ignoring voices and unused modes', () => {
    const base = settings({ practice: 'choose', level: 1, mode: 'ascending' });
    expect(poolKey({ ...base, level: 2 }, session)).not.toBe(poolKey(base, session));
    expect(poolKey({ ...base, mode: 'descending' }, session)).toBe(poolKey(base, session));
    expect(poolKey({ ...base, level: 4 }, session)).not.toBe(poolKey({ ...base, level: 5 }, session));
    expect(poolKey({ ...base, level: 6 }, session)).not.toBe(poolKey({ ...base, level: 7 }, session));
    const custom = { ...base, level: 'custom' as const };
    expect(poolKey({ ...custom, mode: 'descending' }, session)).not.toBe(poolKey(custom, session));
    expect(poolKey({ ...base, voices: ['B'] }, session)).toBe(poolKey(base, session));
  });

  it('changes with the singing voices and the descending unlock', () => {
    const base = settings({ practice: 'sing', singLevel: 2, voices: ['S'] });
    expect(poolKey({ ...base, voices: ['B'] }, session)).not.toBe(poolKey(base, session));
    expect(poolKey(base, unlocked(2))).not.toBe(poolKey(base, newSingSession(2)));
  });

  it('changes with the practice', () => {
    expect(poolKey(settings({ practice: 'sing' }), session)).not.toBe(poolKey(settings({ practice: 'choose' }), session));
  });

  it('ignores settings that do not touch the pool', () => {
    const base = settings({ practice: 'sing' });
    expect(poolKey({ ...base, volume: 0.2, singGuide: false }, session)).toBe(poolKey(base, session));
  });
});
