import { useState } from 'react';
import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { emptyScores } from '../../../core/intervals/logic/adaptive';
import { intervalsForLevel } from '../../../core/intervals/logic/levels';
import { masteryWindow } from '../../../core/intervals/logic/mastery';
import type { Settings } from '../../../core/settings/logic/settings';
import { engine } from '../../../test/audio';
import { mic } from '../../../test/mic';
import { question, questions } from '../../../test/questions';
import { seededRng } from '../../../test/rng';
import { seedSettings, seedStats, TEST_NOW } from '../../../test/seed';
import { useIntervalTraining } from './useIntervalTraining';

function training(patch: Partial<Settings> = {}, history = seedStats([])) {
  const initial = seedSettings(patch);
  const recordResult = vi.fn();
  const onResultRecorded = vi.fn();
  const notePitch = vi.fn();
  const rng = seededRng(7);
  const adaptive = emptyScores(TEST_NOW.getTime());
  const rendered = renderHook(() => {
    const [settings, setSettings] = useState(initial);
    return useIntervalTraining({ settings, setSettings, history, adaptive, recordResult, onResultRecorded, notePitch, rng });
  });
  return { ...rendered, recordResult, onResultRecorded, notePitch, rng };
}

it.each([true, false])('starts an Intervals round with autoplay %s and clears it on Home', (autoPlay) => {
  const asked = question('M3', 60);
  questions.push(asked);
  const { result, recordResult, rng } = training({ autoPlay });
  act(() => result.current.start());
  expect(result.current.round).toMatchObject({ question: asked, played: autoPlay, answer: null });
  expect(questions.lastCall().rng).toBe(rng);
  expect(engine.playInterval).toHaveBeenCalledTimes(Number(autoPlay));
  act(() => result.current.home());
  expect(result.current.round).toBeNull();
  expect(result.current.lastQuestion).toEqual(asked);
  expect(engine.stopAll).toHaveBeenCalledTimes(1);
  expect(recordResult).not.toHaveBeenCalled();
});

it.each(['M3', 'P5'] as const)('records %s once, including two submissions before the next commit', id => {
  const asked = question('M3', 60);
  questions.push(asked);
  const { result, recordResult, onResultRecorded } = training({ level: 1, autoPlay: false });
  act(() => result.current.start());
  act(() => {
    result.current.answer(id);
    result.current.answer(id);
  });
  expect(recordResult).toHaveBeenCalledExactlyOnceWith(asked, { practice: 'choose', correct: id === 'M3', chosen: id }, TEST_NOW, 1);
  expect(onResultRecorded).toHaveBeenCalledExactlyOnceWith(TEST_NOW);
  act(() => result.current.answer(id));
  expect(recordResult).toHaveBeenCalledTimes(1);
  expect(engine.playInterval).toHaveBeenCalledTimes(1); // This time it is the post-answer comparison.
});

it('skips an unanswered question and resets the previous pitch and review pool on settings change', () => {
  questions.push(question('M3', 60), question('P5', 62), question('M2', 65));
  const { result, recordResult } = training({ level: 1, autoPlay: false });
  act(() => result.current.start());
  act(() => result.current.next());
  expect(questions.lastCall().previousStart).toBe(60);
  expect(recordResult).not.toHaveBeenCalled();
  act(() => result.current.updateSettings({ level: 2 }));
  expect(questions.lastCall()).toMatchObject({ previousStart: null, adaptive: { recent: [] } });
  expect(questions.lastCall().intervals).toEqual(intervalsForLevel(2));
  expect(result.current.round).toMatchObject({ played: false, answer: null });
  act(() => result.current.answer('P5'));
  act(() => result.current.next());
  expect(recordResult).toHaveBeenCalledTimes(1);
});

it('keeps capture and playback distinct during a singing round', async () => {
  const asked = question('M3', 60);
  questions.push(asked);
  const { result, notePitch, recordResult, onResultRecorded } = training({ practice: 'sing', autoPlay: true, singLevel: 1 });
  await act(async () => { result.current.start(); });
  expect(mic.starts).toBe(1);
  expect(result.current.mic.status).toBe('listening');
  expect(engine.playNote).toHaveBeenCalledExactlyOnceWith(asked.startMidi, expect.anything());
  expect(engine.playInterval).not.toHaveBeenCalled();
  act(() => result.current.playback.stop());
  expect(result.current.mic.status).toBe('listening');
  act(() => result.current.attempt(true, { errorCents: 7 }));
  expect(notePitch).toHaveBeenCalledExactlyOnceWith(asked.intervalId, 7);
  expect(recordResult).toHaveBeenCalledExactlyOnceWith(asked, { practice: 'sing', points: 3 }, TEST_NOW, 1);
  expect(onResultRecorded).toHaveBeenCalledExactlyOnceWith(TEST_NOW);
  act(() => result.current.home());
  expect(result.current.mic.status).toBe('idle');
});

it('offers the next level after answering and lets the user keep the current level', () => {
  const ids = intervalsForLevel(1);
  const history = seedStats(Array.from({ length: masteryWindow('choose', ids.length) }, (_, index) => ({
    practice: 'choose', correct: true, intervalId: ids[index % ids.length]!, direction: 'ascending',
    level: 1, date: TEST_NOW,
  })));
  const asked = question(ids[0]!, 60);
  questions.push(asked);
  const { result } = training({ level: 1, autoPlay: false }, history);
  act(() => result.current.start());
  expect(result.current.suggestion).toBeNull();
  act(() => result.current.answer(asked.intervalId));
  expect(result.current.suggestion).toEqual({ kind: 'up', level: 2 });
  act(() => result.current.dismissSuggestion());
  expect(result.current.suggestion).toBeNull();
});
