import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../../../core/settings/logic/settings';
import { fc, functionalQuestions } from '../../../test/functionalQuestions';
import { emptyFunctionalData } from '../logic/data';
import { isRoundRight, type RoundOutcome } from '../logic/record';
import { useFunctionalTraining } from './useFunctionalTraining';

describe('useFunctionalTraining, chord rounds', () => {
  it('hands the finished chord round to the store once, and counts the verdict it returns', () => {
    const question = fc('4', { chordLevel: 3 });
    functionalQuestions.push(question);
    const recordRound = vi.fn((outcome: RoundOutcome) => isRoundRight(outcome));
    const store = { level: 6, melody: null, chord: 2, custom: null, data: emptyFunctionalData(), recordRound, setLevel: vi.fn() };
    const { result } = renderHook(() => useFunctionalTraining({ settings: DEFAULT_SETTINGS, store }));
    act(() => result.current.start());
    act(() => result.current.answer('4'));
    expect(recordRound).toHaveBeenCalledTimes(1);
    expect(recordRound.mock.calls[0]?.[0]).toEqual({ question, entries: ['4'], level: 6 });
    expect(result.current.totals).toEqual({ answered: 1, correct: 1 });
  });
});
