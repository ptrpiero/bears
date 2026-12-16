import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { intervalsForLevel } from '../../../core/intervals/logic/levels';
import { levelDownFor, levelDownWindow, levelUpFor, masteryWindow } from '../../../core/intervals/logic/mastery';
import { poolDirections } from '../../../core/intervals/logic/modes';
import { singingQuestionPool } from '../../../core/intervals/logic/pool';
import { sanitizeSettings } from '../../../core/settings/logic/settings';
import type { Attempt } from '../../../core/intervals/logic/stats';
import { seedStats, TEST_NOW } from '../../../test/seed';
import { useLevelSuggestion } from './useLevelSuggestion';

it('keeps a listening promotion hidden until the round is done and remembers Stay here', () => {
  const level = 2;
  const ids = intervalsForLevel(level);
  const settings = sanitizeSettings({ practice: 'choose', level });
  const history = seedStats(Array.from({ length: masteryWindow('choose', ids.length) }, (_, i) => ({
    practice: 'choose', correct: true, intervalId: ids[i % ids.length]!, direction: 'ascending', level, date: TEST_NOW,
  })));
  const { result, rerender } = renderHook(({ roundDone }) => useLevelSuggestion({ settings, history, roundDone }), {
    initialProps: { roundDone: false },
  });
  expect(result.current.suggestion).toBeNull();
  rerender({ roundDone: true });
  expect(result.current.suggestion).toEqual({ kind: 'up', level: level + 1 });
  act(() => result.current.dismiss());
  rerender({ roundDone: false });
  rerender({ roundDone: true });
  expect(result.current.suggestion).toBeNull();
});

it('prefers a lower level when recent attempts qualify for both offers', () => {
  const level = 6;
  const settings = sanitizeSettings({ practice: 'sing', singLevel: level });
  const pool = singingQuestionPool(settings);
  const { intervals } = pool;
  const directions = poolDirections(pool.mode, pool.directions);
  const tail = levelDownWindow(intervals.length);
  const attempts: Attempt[] = Array.from({ length: intervals.length * 5 + tail }, (_, index) => ({
    practice: 'sing', level, intervalId: intervals[index % intervals.length]!,
    direction: directions[index % directions.length]!, date: TEST_NOW,
    points: index >= intervals.length * 5 ? 1 : 3,
  }));
  const history = seedStats(attempts);
  expect(levelDownFor(history.recent, 'sing', level, intervals)).toBe(level - 1);
  expect(levelUpFor(history.recent, 'sing', level, directions, intervals)).toBe(level + 1);
  const { result } = renderHook(() => useLevelSuggestion({ settings, history, roundDone: true }));
  expect(result.current.suggestion).toEqual({ kind: 'down', level: level - 1 });
  act(() => result.current.dismiss());
  expect(result.current.suggestion).toEqual({ kind: 'up', level: level + 1 });
});
