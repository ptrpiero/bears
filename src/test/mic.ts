import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { act, screen } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { midiToFrequency } from '../shared/audio/midi';
import type { PitchResult } from '../shared/audio/pitch';
import { END_SILENCE_MS, MIN_NOTE_MS, QUIET_AFTER_START_MS } from '../core/singing/logic/attempt';
import type * as MicModule from '../core/audio/useMicPitch';
import type { MicStatus } from '../core/singing/logic/mic';
import { en } from './i18n';

type OnFrame = (pitch: PitchResult | null, time: number, level: number) => void;

/** Same pace as the real hook (one analysis every 50 ms). */
export const FRAME_MS = 50;

/** `stop` of every hook instance, for `mic.interrupt()`. */
const stops = new Map<RefObject<OnFrame>, (status?: MicStatus) => void>();
const prompts = new Set<(granted: boolean) => void>();

/**
 * Controller of the fake microphone. Time is an explicit clock: `performance.now()` returns `now`
 * (spied in `setup.ts`) and every frame carries it, so the silence and duration thresholds of the
 * attempt logic are crossed deterministically.
 */
export const mic = {
  /** Clock in ms, shared by `performance.now()` and the frames. */
  now: 1000,
  /** Number of `start()` calls, across every hook instance. */
  starts: 0,
  /** When true, `start()` resolves false with status `denied`. */
  deny: false,
  unsupported: false,
  defer: false,
  /** Simulate a status that disables the record button. */
  blocked: null as 'requesting' | 'unsupported' | null,
  /** `start()` resolves false with this status (`true`: `error`). */
  fail: false as boolean | 'missing' | 'busy',
  listening: new Set<RefObject<OnFrame>>(),

  reset(): void {
    mic.now = 1000;
    mic.starts = 0;
    mic.deny = false;
    mic.unsupported = false;
    mic.defer = false;
    prompts.clear();
    mic.blocked = null;
    mic.fail = false;
    mic.listening.clear();
  },

  async grant(): Promise<void> {
    await act(async () => { for (const answer of prompts) answer(true); });
  },

  async refuse(): Promise<void> {
    await act(async () => { for (const answer of prompts) answer(false); });
  },

  advance(ms: number): void {
    mic.now += ms;
  },

  /** One frame to every listening hook: a pitch (clarity 1) or null for silence. */
  emit(frequency: number | null, level = frequency === null ? 0 : 0.1): void {
    const pitch = frequency === null ? null : { frequency, clarity: 1 };
    act(() => {
      for (const handler of [...mic.listening]) handler.current(pitch, mic.now, level);
    });
  },

  /**
   * The microphone stops on its own, as the real hook does when the app goes to the background:
   * every listening hook goes back to `idle`. With `error`, the device is lost.
   */
  interrupt(status?: 'error'): void {
    act(() => {
      for (const handler of [...mic.listening]) stops.get(handler)?.(status);
    });
  },

  /** Frames of `frequency` (null = silence) for `ms`, one every FRAME_MS, advancing the clock. */
  hold(frequency: number | null, ms: number): void {
    for (let elapsed = 0; elapsed <= ms; elapsed += FRAME_MS) {
      mic.emit(frequency);
      mic.advance(FRAME_MS);
    }
  },
};

/** Fake `useMicPitch`: `start()` registers the hook as listening; frames come from `mic.emit`. */
function useFakeMicPitch(onFrame: OnFrame): ReturnType<typeof MicModule.useMicPitch> {
  const [status, setStatus] = useState<MicStatus>(() => mic.unsupported ? 'unsupported' : 'idle');
  const pending = useRef<Promise<boolean> | null>(null);
  const callback = useRef(onFrame);
  useEffect(() => {
    callback.current = onFrame;
  });

  const start = useCallback((): Promise<boolean> => {
    mic.starts += 1;
    if (mic.unsupported) return Promise.resolve(false);
    if (pending.current) return pending.current;
    if (mic.blocked) {
      setStatus(mic.blocked);
      return Promise.resolve(false);
    }
    if (mic.defer) {
      setStatus('requesting');
      const request = new Promise<boolean>((resolve) => {
        const answer = (granted: boolean): void => {
          prompts.delete(answer);
          if (pending.current !== request) {
            resolve(false);
            return;
          }
          pending.current = null;
          if (granted) mic.listening.add(callback);
          setStatus(granted ? 'listening' : 'denied');
          resolve(granted);
        };
        prompts.add(answer);
      });
      pending.current = request;
      return request;
    }
    if (mic.deny || mic.fail) {
      setStatus(mic.deny ? 'denied' : typeof mic.fail === 'string' ? mic.fail : 'error');
      return Promise.resolve(false);
    }
    mic.listening.add(callback);
    setStatus('listening');
    return Promise.resolve(true);
  }, []);

  const stop = useCallback((to: MicStatus = 'idle'): void => {
    pending.current = null;
    mic.listening.delete(callback);
    setStatus((s) => (s === 'listening' || s === 'requesting' ? to : s));
  }, []);

  useEffect(() => {
    stops.set(callback, stop);
    return () => {
      pending.current = null;
      stops.delete(callback);
      mic.listening.delete(callback);
    };
  }, [stop]);

  return { status, start, stop: useCallback(() => stop(), [stop]) };
}

/** Module installed in place of `core/audio/useMicPitch.ts` by `setup.ts`. */
export const micModule = {
  useMicPitch: useFakeMicPitch,
  isMicSupported: () => !mic.unsupported,
} satisfies typeof MicModule;

/** A sung note comfortably longer than MIN_NOTE_MS (and shorter than NOTE_HOLD_MS). */
export const NOTE_MS = MIN_NOTE_MS + 350;

/** One sung attempt: tap record, wait out the quiet start, sing `midi` (fractional allowed), then the silence that ends it. */
export async function singAttempt(user: UserEvent, midi: number): Promise<void> {
  await user.click(screen.getByRole('button', { name: en['sing.record'] }));
  mic.advance(QUIET_AFTER_START_MS);
  mic.hold(midiToFrequency(midi), NOTE_MS);
  mic.hold(null, END_SILENCE_MS + FRAME_MS);
}
