import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../../settings/logic/settings';
import { engine } from '../../../test/audio';
import { question } from '../../../test/questions';
import { usePlayback } from './usePlayback';

const asked = question('M3', 60);

it('keeps the playing state through the scheduled speaker delay', async () => {
  const { result } = renderHook(usePlayback);
  const timer = vi.spyOn(window, 'setTimeout');
  const schedule = { total: 0.03, startsInMs: 75 };
  engine.playInterval.mockResolvedValueOnce(schedule);

  await act(async () => { result.current.play(asked, DEFAULT_SETTINGS, 'comparison'); });
  expect(result.current.playing).toBe(true);
  expect(result.current.comparing).toBe(asked.intervalId);
  expect(timer.mock.calls.map(([, ms]) => ms)).toContain(Math.ceil(schedule.total * 1000 + schedule.startsInMs));

  await waitFor(() => expect(result.current.playing).toBe(false));
  expect(result.current.lit).toEqual([]);
  expect(result.current.comparing).toBeNull();
});

it('invalidates a previous schedule when another one replaces it', async () => {
  const { result } = renderHook(usePlayback);
  const timer = vi.spyOn(window, 'setTimeout');
  let resolvePrevious!: (schedule: { total: number; startsInMs: number }) => void;
  engine.playInterval.mockImplementationOnce(() => new Promise(resolve => { resolvePrevious = resolve; }));
  engine.playInterval.mockResolvedValueOnce({ total: 1, startsInMs: 0 });

  act(() => result.current.play(asked, DEFAULT_SETTINGS, 'comparison'));
  await act(async () => { result.current.play(question('P5', 60), DEFAULT_SETTINGS, 'comparison'); });
  const activeTimers = timer.mock.calls.length;
  await act(async () => { resolvePrevious({ total: 3, startsInMs: 20 }); });
  expect(timer.mock.calls).toHaveLength(activeTimers);
  expect(result.current.comparing).toBe('P5');

  act(() => result.current.stop());
  expect(engine.stopAll).toHaveBeenCalledTimes(1);
  expect(result.current.playing).toBe(false);
  expect(result.current.lit).toEqual([]);
});

it('ignores a schedule rejection after stop', async () => {
  const { result } = renderHook(usePlayback);
  let reject!: (error: Error) => void;
  engine.playInterval.mockImplementationOnce(() => new Promise((_resolve, fail) => { reject = fail; }));
  act(() => result.current.play(asked, DEFAULT_SETTINGS));
  act(() => result.current.stop());
  await act(async () => { reject(new Error('stale playback')); });
  expect(result.current.playing).toBe(false);
  expect(result.current.audioError).toBe(false);
});
