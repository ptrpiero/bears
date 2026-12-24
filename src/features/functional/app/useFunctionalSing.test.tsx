import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../../../core/settings/logic/settings';
import { engine } from '../../../test/audio';
import { fq, functionalQuestions, scheduledNotes } from '../../../test/functionalQuestions';
import { emptyFunctionalData } from '../logic/data';
import { useFunctionalSing } from './useFunctionalSing';

/** The hook alone: the button's `disabled` is not what keeps the drone from sounding under a recording (D28). */
function renderSing() {
  const recordSung = vi.fn();
  const store = { level: 1, custom: null, data: emptyFunctionalData(), recordSung, setLevel: () => {} };
  const view = renderHook(({ resets }) => useFunctionalSing({ settings: { ...DEFAULT_SETTINGS, autoPlay: false }, store: { ...store, resets }, singRange: { low: 48, high: 72 } }), {
    initialProps: { resets: 0 },
  });
  return { ...view, recordSung };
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

describe('useFunctionalSing and a statistics reset', () => {
  it('voids the round running then: its hit is not stored, the next round is', () => {
    functionalQuestions.push(fq('5', { tonic: 60 }), fq('3', { tonic: 64 }));
    const { result, rerender, recordSung } = renderSing();
    act(() => result.current.start());
    act(() => result.current.attempt(false));
    rerender({ resets: 1 });
    act(() => result.current.attempt(true));
    expect(result.current.progress.points).not.toBeNull();
    expect(recordSung).not.toHaveBeenCalled();

    act(() => result.current.next());
    act(() => result.current.attempt(true));
    expect(recordSung).toHaveBeenCalledTimes(1);
    expect(recordSung.mock.calls[0]?.[0]).toMatchObject({ degree: '3' });
  });
});
