import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../../../core/settings/logic/settings';
import { fm, functionalQuestions } from '../../../test/functionalQuestions';
import { emptyFunctionalData } from '../logic/data';
import { isRoundRight, type RoundOutcome } from '../logic/record';
import { useFunctionalTraining } from './useFunctionalTraining';

describe('useFunctionalTraining, melody rounds', () => {
  it('completes a melody once when its answers come in the same render (no stale entries)', () => {
    const question = fm(['1', '3']);
    functionalQuestions.push(question);
    const recordRound = vi.fn((outcome: RoundOutcome) => isRoundRight(outcome));
    const store = { level: 1, melody: 1, chord: null, custom: null, data: emptyFunctionalData(), recordRound, setLevel: vi.fn() };
    const { result } = renderHook(() => useFunctionalTraining({ settings: DEFAULT_SETTINGS, store }));
    act(() => result.current.start());
    // Three taps handled by one closure: the first two complete the melody, the third is ignored.
    act(() => {
      result.current.answer('1');
      result.current.answer('3');
      result.current.answer('5');
    });
    expect(recordRound).toHaveBeenCalledTimes(1);
    expect(recordRound.mock.calls[0]?.[0]).toEqual({ question, entries: ['1', '3'], level: 1 });
    expect(result.current.round?.entries).toEqual(['1', '3']);
    expect(result.current.totals).toEqual({ answered: 1, correct: 1 });
  });
});
