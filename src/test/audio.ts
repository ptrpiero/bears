import { vi } from 'vitest';
import type * as Engine from '../core/audio/engine';
import { noteRelease } from '../core/audio/envelope';

/** Seconds the fake play functions resolve to: short, so `playing` ends almost at once. */
export const FAKE_DURATION = 0.01;

/**
 * Stand-in for `core/audio/engine.ts` (no Web Audio in happy-dom): every call is recorded and the play
 * functions resolve to a short schedule starting at once. Installed by
 * `setup.ts` with `vi.mock`.
 */
export const engine = {
  isAudioSupported: vi.fn<typeof Engine.isAudioSupported>(() => true),
  unlockAudio: vi.fn<typeof Engine.unlockAudio>(async () => true),
  onPlaybackLost: vi.fn<typeof Engine.onPlaybackLost>(() => () => undefined),
  stopAll: vi.fn<typeof Engine.stopAll>(),
  playNote: vi.fn<typeof Engine.playNote>(async () => ({ total: FAKE_DURATION, startsInMs: 0 })),
  playInterval: vi.fn<typeof Engine.playInterval>(async () => ({ total: FAKE_DURATION, startsInMs: 0 })),
  playSequence: vi.fn<typeof Engine.playSequence>(async () => ({ total: FAKE_DURATION, startsInMs: 0 })),
  playSchedule: vi.fn<typeof Engine.playSchedule>(async () => ({ total: FAKE_DURATION, startsInMs: 0 })),
  startHeldNote: vi.fn<typeof Engine.startHeldNote>((midi, options, fixed) => {
    fixed?.onScheduled({ startsInMs: 0, total: fixed.duration + noteRelease(options.timbre, midi) });
    return { release: vi.fn() };
  }),
} satisfies typeof Engine;
