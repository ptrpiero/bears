import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { sanitizeSettings } from '../../../core/settings/logic/settings';
import { question } from '../../../test/questions';
import type { Round } from './round';
import { useSingRound } from './useSingRound';

const asked = question('M3', 60);
const round: Round = { id: 1, question: asked, purpose: 'scored', answer: null, played: true };
const settings = sanitizeSettings({ practice: 'sing' });

it('records zero only when an unfinished round had an attempt', () => {
  const finish = vi.fn();
  const { result } = renderHook(() => useSingRound(round, settings, finish));
  act(() => result.current.leave());
  expect(finish).not.toHaveBeenCalled();
  act(() => result.current.help());
  act(() => result.current.leave());
  expect(finish).not.toHaveBeenCalled();
  act(() => result.current.attempt(false));
  act(() => result.current.leave());
  expect(finish).toHaveBeenCalledExactlyOnceWith(asked, 0);
});

it('records a hinted hit once and resets progress by round ID', () => {
  const finish = vi.fn();
  const { result, rerender } = renderHook(({ current }) => useSingRound(current, settings, finish), {
    initialProps: { current: round },
  });
  act(() => result.current.help());
  act(() => result.current.attempt(true));
  act(() => result.current.attempt(true));
  act(() => result.current.leave());
  expect(finish).toHaveBeenCalledExactlyOnceWith(asked, 1);
  rerender({ current: { ...round, id: round.id + 1 } });
  expect(result.current.progress).toEqual({ helped: false, attempts: 0, points: null });
});
