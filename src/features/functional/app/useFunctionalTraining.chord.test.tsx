import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../../../core/settings/logic/settings';
import { fc, functionalQuestions } from '../../../test/functionalQuestions';
import { emptyFunctionalData } from '../logic/data';
import { useFunctionalTraining } from './useFunctionalTraining';

describe('useFunctionalTraining, chord rounds', () => {
  it('records the answer at the chord level the question was asked at, not the store level', () => {
    functionalQuestions.push(fc('4', { chordLevel: 3 }));
    const recordAnswer = vi.fn();
    const store = { level: 6, melody: null, chord: 2, custom: null, data: emptyFunctionalData(), recordAnswer, recordPrompt: vi.fn(), setLevel: vi.fn() };
    const { result } = renderHook(() => useFunctionalTraining({ settings: DEFAULT_SETTINGS, store }));
    act(() => result.current.start());
    act(() => result.current.answer('4'));
    expect(recordAnswer).toHaveBeenCalledTimes(1);
    const [answer, , level, position] = recordAnswer.mock.calls[0] ?? [];
    expect(answer).toMatchObject({ kind: 'chord', asked: '4', answered: '4' });
    expect(level).toBe(3);
    expect(position).toBeUndefined();
  });
});
