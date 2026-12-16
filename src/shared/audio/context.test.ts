import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeAudioContext } from '../../test/audioContext';
import { INTERRUPTION_GRACE_MS, onFirstGesture, RESUME_TIMEOUT_MS, watchContext } from './context';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  FakeAudioContext.instances = [];
});

describe('watchContext', () => {
  it.each(['suspended', 'interrupted'] as const)('lets %s recover within the grace period', async (state) => {
    const context = new FakeAudioContext();
    const failed = vi.fn();
    const dispose = watchContext(context.asContext(), failed);
    context.setState(state);
    await vi.advanceTimersByTimeAsync(INTERRUPTION_GRACE_MS - 1);
    context.setState('running');
    await vi.advanceTimersByTimeAsync(RESUME_TIMEOUT_MS);
    expect(context.resume).not.toHaveBeenCalled();
    expect(failed).not.toHaveBeenCalled();
    dispose();
  });

  it('resumes once per episode, including an initially suspended context', async () => {
    const context = new FakeAudioContext();
    context.setState('suspended');
    const failed = vi.fn();
    const dispose = watchContext(context.asContext(), failed);
    for (const state of ['suspended', 'interrupted'] as const) {
      context.setState(state);
      context.setState(state);
      await vi.advanceTimersByTimeAsync(INTERRUPTION_GRACE_MS);
      expect(context.state).toBe('running');
    }
    expect(context.resume).toHaveBeenCalledTimes(2);
    expect(failed).not.toHaveBeenCalled();
    dispose();
  });

  it('waits for running after resume resolves', async () => {
    const context = new FakeAudioContext();
    context.resume.mockResolvedValueOnce(undefined);
    const failed = vi.fn();
    const dispose = watchContext(context.asContext(), failed);
    context.setState('interrupted');
    await vi.advanceTimersByTimeAsync(INTERRUPTION_GRACE_MS + RESUME_TIMEOUT_MS - 1);
    context.setState('running');
    await vi.advanceTimersByTimeAsync(1);
    expect(context.resume).toHaveBeenCalledTimes(1);
    expect(failed).not.toHaveBeenCalled();
    dispose();
  });

  it.each(['rejects', 'hangs', 'stays suspended'] as const)('fails just once when resume %s', async (failure) => {
    const context = new FakeAudioContext();
    if (failure === 'rejects') context.rejectResume();
    else if (failure === 'hangs') context.holdResume();
    else context.resume.mockResolvedValueOnce(undefined);
    const failed = vi.fn();
    watchContext(context.asContext(), failed);
    context.setState('suspended');
    await vi.advanceTimersByTimeAsync(INTERRUPTION_GRACE_MS);
    expect(context.resume).toHaveBeenCalledTimes(1);
    if (failure !== 'rejects') expect(failed).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(RESUME_TIMEOUT_MS);
    expect(failed).toHaveBeenCalledTimes(1);
    context.setState('interrupted');
    await vi.advanceTimersByTimeAsync(INTERRUPTION_GRACE_MS + RESUME_TIMEOUT_MS);
    expect(context.resume).toHaveBeenCalledTimes(1);
    expect(failed).toHaveBeenCalledTimes(1);
  });

  it.each(['closed', 'hidden', 'disposed'] as const)('does not resume while %s', async (condition) => {
    const context = new FakeAudioContext();
    const failed = vi.fn();
    const dispose = watchContext(context.asContext(), failed);
    context.setState('suspended');
    if (condition === 'closed') context.setState('closed');
    if (condition === 'hidden') vi.stubGlobal('document', { visibilityState: 'hidden' });
    if (condition === 'disposed') dispose();
    await vi.advanceTimersByTimeAsync(INTERRUPTION_GRACE_MS + RESUME_TIMEOUT_MS);
    expect(context.resume).not.toHaveBeenCalled();
    expect(failed).not.toHaveBeenCalled();
    dispose();
  });

  it('disposal cancels an in-flight resume deadline', async () => {
    const context = new FakeAudioContext();
    context.holdResume();
    const failed = vi.fn();
    const dispose = watchContext(context.asContext(), failed);
    context.setState('suspended');
    await vi.advanceTimersByTimeAsync(INTERRUPTION_GRACE_MS);
    expect(context.resume).toHaveBeenCalledTimes(1);
    dispose();
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(RESUME_TIMEOUT_MS);
    expect(failed).not.toHaveBeenCalled();
  });
});

describe('onFirstGesture', () => {
  it.each(['pointerdown', 'keydown', 'touchend'])('runs for a first %s and removes all listeners', (first) => {
    const document = new EventTarget();
    vi.stubGlobal('document', document);
    const run = vi.fn();
    onFirstGesture(run);
    document.dispatchEvent(new Event(first));
    for (const type of ['pointerdown', 'keydown', 'touchend']) document.dispatchEvent(new Event(type));
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('can be cancelled', () => {
    const document = new EventTarget();
    vi.stubGlobal('document', document);
    const run = vi.fn();
    onFirstGesture(run)();
    document.dispatchEvent(new Event('pointerdown'));
    expect(run).not.toHaveBeenCalled();
  });
});
