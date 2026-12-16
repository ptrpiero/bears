import { useLayoutEffect } from 'react';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeAudioContext } from '../../test/audioContext';
import { INTERRUPTION_GRACE_MS } from '../../shared/audio/context';
import type * as MicModule from './useMicPitch';

// `setup.ts` replaces this hook in every component test: here the real one runs, on fake browser
// APIs, to check what happens when the permission request resolves after a stop.
const { useMicPitch } = await vi.importActual<typeof MicModule>('./useMicPitch');

class FakeTrack extends EventTarget {
  readyState: MediaStreamTrackState = 'live';
  stop(): void {
    this.readyState = 'ended';
  }
}

/** Permission requests still waiting for an answer, in order. */
let requests: { grant: () => void; deny: () => void }[] = [];
let tracks: FakeTrack[] = [];

beforeEach(() => {
  requests = [];
  tracks = [];
  FakeAudioContext.instances = [];
  vi.stubGlobal('AudioContext', FakeAudioContext);
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: {
      getUserMedia: () =>
        new Promise((resolve, reject) => {
          requests.push({
            grant: () => {
              const track = new FakeTrack();
              tracks.push(track);
              resolve({ getTracks: () => [track] });
            },
            deny: () => reject(new DOMException('denied', 'NotAllowedError')),
          });
        }),
    },
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'mediaDevices');
});

const liveTracks = () => tracks.filter((track) => track.readyState === 'live').length;

/** Answers the oldest pending permission request and lets the hook finish its start. */
async function answer(granted = true): Promise<void> {
  const request = requests.shift();
  if (!request) throw new Error('No pending permission request');
  await act(async () => {
    if (granted) request.grant();
    else request.deny();
    await Promise.resolve();
  });
}

describe('useMicPitch: stop while the permission is pending', () => {
  it('stop() before the answer: the stream is closed as soon as it arrives', async () => {
    const { result } = renderHook(() => useMicPitch(() => undefined));
    let started: Promise<boolean> = Promise.resolve(true);
    act(() => {
      started = result.current.start();
    });
    expect(result.current.status).toBe('requesting');
    act(() => result.current.stop());
    expect(result.current.status).toBe('idle');
    expect(FakeAudioContext.instances[0]!.state).toBe('closed');

    await answer();
    await expect(started).resolves.toBe(false);
    expect(liveTracks()).toBe(0);
    expect(FakeAudioContext.instances.every((context) => context.state === 'closed')).toBe(true);
    expect(result.current.status).toBe('idle');
  });

  it('unmount before the answer: nothing is left open', async () => {
    const { result, unmount } = renderHook(() => useMicPitch(() => undefined));
    act(() => void result.current.start());
    unmount();
    await answer();
    expect(liveTracks()).toBe(0);
    expect(FakeAudioContext.instances.every((context) => context.state === 'closed')).toBe(true);
  });

  it('the page going to the background before the answer turns it off', async () => {
    const { result } = renderHook(() => useMicPitch(() => undefined));
    act(() => void result.current.start());
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    Reflect.deleteProperty(document, 'visibilityState');
    await answer();
    expect(liveTracks()).toBe(0);
    expect(result.current.status).toBe('idle');
  });

  it('a denial after stop() does not show the denied status', async () => {
    const { result } = renderHook(() => useMicPitch(() => undefined));
    act(() => void result.current.start());
    act(() => result.current.stop());
    await answer(false);
    expect(result.current.status).toBe('idle');
  });

  it('two quick starts share one request and one stream', async () => {
    const { result } = renderHook(() => useMicPitch(() => undefined));
    let first: Promise<boolean> = Promise.resolve(false);
    let second: Promise<boolean> = Promise.resolve(false);
    act(() => {
      first = result.current.start();
      second = result.current.start();
    });
    expect(requests).toHaveLength(1);
    await answer();
    await expect(first).resolves.toBe(true);
    await expect(second).resolves.toBe(true);
    expect(liveTracks()).toBe(1);
    expect(result.current.status).toBe('listening');

    act(() => result.current.stop());
    expect(liveTracks()).toBe(0);
  });

  it('stop then start again: only the latest request keeps its stream', async () => {
    const { result } = renderHook(() => useMicPitch(() => undefined));
    let first: Promise<boolean> = Promise.resolve(true);
    let second: Promise<boolean> = Promise.resolve(false);
    act(() => {
      first = result.current.start();
    });
    act(() => result.current.stop());
    act(() => {
      second = result.current.start();
    });
    expect(requests).toHaveLength(2);

    await answer();
    await expect(first).resolves.toBe(false);
    expect(liveTracks()).toBe(0);
    expect(result.current.status).toBe('requesting');

    await answer();
    await expect(second).resolves.toBe(true);
    expect(liveTracks()).toBe(1);
    expect(result.current.status).toBe('listening');
    act(() => result.current.stop());
  });
});

describe('useMicPitch: interruption after permission', () => {
  it('releases capture after one failed resume and starts a fresh context on the next tap', async () => {
    const { result } = renderHook(() => useMicPitch(() => undefined));
    act(() => void result.current.start());
    await answer();
    expect(result.current.status).toBe('listening');
    const first = FakeAudioContext.instances[0]!;
    vi.useRealTimers();
    vi.useFakeTimers();
    act(() => {
      first.rejectResume();
      first.setState('interrupted');
    });
    expect(liveTracks()).toBe(1);
    expect(result.current.status).toBe('listening');
    await act(async () => { await vi.advanceTimersByTimeAsync(INTERRUPTION_GRACE_MS); });
    expect(first.resume).toHaveBeenCalledTimes(1);
    expect(first.state).toBe('closed');
    expect(liveTracks()).toBe(0);
    expect(result.current.status).toBe('error');
    vi.useRealTimers();

    act(() => void result.current.start());
    await answer();
    expect(FakeAudioContext.instances).toHaveLength(2);
    expect(result.current.status).toBe('listening');
    expect(liveTracks()).toBe(1);
  });

  it('stop and unmount cancel a pending interruption recovery', async () => {
    const { result, unmount } = renderHook(() => useMicPitch(() => undefined));
    act(() => void result.current.start());
    await answer();
    vi.useRealTimers();
    vi.useFakeTimers();
    const first = FakeAudioContext.instances[0]!;
    act(() => first.setState('suspended'));
    act(() => result.current.stop());
    unmount();
    await vi.advanceTimersByTimeAsync(INTERRUPTION_GRACE_MS);
    expect(first.resume).not.toHaveBeenCalled();
    expect(liveTracks()).toBe(0);
  });
});

it('delivers a frame to the latest capture callback in the committing layout effect', async () => {
  const observed: number[] = [];
  const timers = vi.spyOn(window, 'setInterval');
  const { result, rerender } = renderHook(({ value, emit }: { value: number; emit?: () => void }) => {
    const capture = useMicPitch(() => { observed.push(value); });
    useLayoutEffect(() => { emit?.(); }, [emit]);
    return capture;
  }, { initialProps: { value: 1 } as { value: number; emit?: () => void } });
  act(() => { void result.current.start(); });
  await answer();
  const tick = timers.mock.lastCall?.[0];
  if (typeof tick !== 'function') throw new Error('The capture timer did not start');
  observed.length = 0;
  rerender({ value: 2, emit: () => { tick(); } });
  expect(observed).toEqual([2]);
});
