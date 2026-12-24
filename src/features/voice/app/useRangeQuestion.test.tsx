import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { VOICE_RANGES, type NoteRange } from '../../../core/music/logic/voices';
import { useRangeQuestion } from './useRangeQuestion';

const question = (range: NoteRange | null) => {
  const onAnswer = vi.fn();
  return { onAnswer, ...renderHook(() => useRangeQuestion(range, onAnswer)) };
};

// No screen needs a range yet: the exercises (#299) start through this.
it('a Start with a known range goes on at once', () => {
  const { result } = question(VOICE_RANGES.T);
  const go = vi.fn();
  act(() => result.current.withRange(go));
  expect(go).toHaveBeenCalledExactlyOnceWith(VOICE_RANGES.T);
  expect(result.current.open).toBe(false);
});

it('a Start without one asks first, then goes on to what was tapped with the answer', () => {
  const { result, onAnswer } = question(null);
  const go = vi.fn();
  act(() => result.current.withRange(go));
  expect(result.current.open).toBe(true);
  expect(go).not.toHaveBeenCalled();
  act(() => result.current.answer({ voices: ['B'], measuredRange: null }));
  expect(onAnswer).toHaveBeenCalledExactlyOnceWith({ voices: ['B'], measuredRange: null });
  expect(go).toHaveBeenCalledExactlyOnceWith(VOICE_RANGES.B);
  expect(result.current.open).toBe(false);
});

it('closing the question forgets what was tapped', () => {
  const { result } = question(null);
  const go = vi.fn();
  act(() => result.current.withRange(go));
  act(() => result.current.close());
  act(() => result.current.ask());
  act(() => result.current.answer({ voices: ['S'], measuredRange: null }));
  expect(go).not.toHaveBeenCalled();
});
