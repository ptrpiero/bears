import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../../../core/settings/logic/settings';
import { fm, functionalQuestions } from '../../../test/functionalQuestions';
import { emptyFunctionalData } from '../logic/data';
import { useFunctionalTraining } from './useFunctionalTraining';

describe('useFunctionalTraining, melody rounds', () => {
  it('completes a melody once when its answers come in the same render (no stale entries)', () => {
    functionalQuestions.push(fm(['1', '3']));
    const recordAnswer = vi.fn();
    const store = { level: 1, melody: 1, chord: null, custom: null, data: emptyFunctionalData(), recordAnswer, recordPrompt: vi.fn(), setLevel: vi.fn() };
    const { result } = renderHook(() => useFunctionalTraining({ settings: DEFAULT_SETTINGS, store }));
    act(() => result.current.start());
    // Three taps handled by one closure: the first two complete the melody, the third is ignored.
    act(() => {
      result.current.answer('1');
      result.current.answer('3');
      result.current.answer('5');
    });
    expect(recordAnswer).toHaveBeenCalledTimes(2);
    expect(recordAnswer.mock.calls.map(([answer]) => [answer.asked, answer.answered])).toEqual([
      ['1', '1'],
      ['3', '3'],
    ]);
    expect(result.current.round?.entries).toEqual(['1', '3']);
    expect(result.current.totals).toEqual({ answered: 1, correct: 1 });
  });
});
