import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as MicModule from './useMicPitch';

// `setup.ts` replaces this hook in every component test: here the real one runs, on fake browser
// APIs, to check what happens when the permission request resolves after a stop.
const { useMicPitch } = await vi.importActual<typeof MicModule>('./useMicPitch');

class FakeTrack {
  readyState: MediaStreamTrackState = 'live';
  stop(): void {
    this.readyState = 'ended';
  }
  addEventListener(): void {}
}

class FakeContext {
  static instances: FakeContext[] = [];
  sampleRate = 48000;
  closed = false;
  constructor() {
    FakeContext.instances.push(this);
  }
  resume(): Promise<void> {
    return Promise.resolve();
  }
  close(): Promise<void> {
    this.closed = true;
    return Promise.resolve();
  }
  createAnalyser() {
    return { fftSize: 0, smoothingTimeConstant: 0, getFloatTimeDomainData: () => undefined };
  }
  createMediaStreamSource() {
    return { connect: () => undefined };
  }
}

/** Permission requests still waiting for an answer, in order. */
let requests: { grant: () => void; deny: () => void }[] = [];
let tracks: FakeTrack[] = [];

beforeEach(() => {
  requests = [];
  tracks = [];
  FakeContext.instances = [];
  vi.stubGlobal('AudioContext', FakeContext);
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

    await answer();
    await expect(started).resolves.toBe(false);
    expect(liveTracks()).toBe(0);
    expect(FakeContext.instances.every((context) => context.closed)).toBe(true);
    expect(result.current.status).toBe('idle');
  });

  it('unmount before the answer: nothing is left open', async () => {
    const { result, unmount } = renderHook(() => useMicPitch(() => undefined));
    act(() => void result.current.start());
    unmount();
    await answer();
    expect(liveTracks()).toBe(0);
    expect(FakeContext.instances.every((context) => context.closed)).toBe(true);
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
