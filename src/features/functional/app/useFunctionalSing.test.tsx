import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../../core/settings/logic/settings';
import { engine } from '../../../test/audio';
import { fq, functionalQuestions, scheduledNotes } from '../../../test/functionalQuestions';
import { emptyFunctionalData } from '../logic/data';
import { useFunctionalSing } from './useFunctionalSing';

/** The hook alone: the button's `disabled` is not what keeps the drone from sounding under a recording (D28). */
function renderSing() {
  const store = { level: 1, custom: null, data: emptyFunctionalData(), recordSung: () => {}, setLevel: () => {}, resets: 0 };
  return renderHook(() => useFunctionalSing({ settings: { ...DEFAULT_SETTINGS, autoPlay: false }, store, singRange: { low: 48, high: 72 } }));
}

describe('useFunctionalSing hints', () => {
  it('refuses the drone while a recording runs, and plays it once the recording has ended', () => {
    const q = fq('5', { tonic: 60 });
    functionalQuestions.push(q);
    const { result } = renderSing();
    act(() => result.current.start());
    act(() => result.current.recordStart());
    act(() => result.current.drone());
    expect(engine.playSchedule).not.toHaveBeenCalled();
    expect(result.current.progress.helped).toBe(false);

    act(() => result.current.recordEnd());
    act(() => result.current.drone());
    expect(engine.playSchedule.mock.calls.at(-1)?.[0]).toEqual(scheduledNotes.drone(q));
    expect(result.current.progress.helped).toBe(true);
  });
});
