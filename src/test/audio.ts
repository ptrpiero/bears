import { vi } from 'vitest';
import type * as Engine from '../audio/engine';

/** Seconds the fake play functions resolve to: short, so `playing` ends almost at once. */
export const FAKE_DURATION = 0.01;

/**
 * Stand-in for `audio/engine.ts` (no Web Audio in happy-dom): every call is recorded and the play
 * functions resolve to a short duration (`playSchedule`: as its `total`, starting at once). Installed by
 * `setup.ts` with `vi.mock`.
 */
export const engine = {
  isAudioSupported: vi.fn<typeof Engine.isAudioSupported>(() => true),
  unlockAudio: vi.fn<typeof Engine.unlockAudio>(async () => true),
  stopAll: vi.fn<typeof Engine.stopAll>(),
  playNote: vi.fn<typeof Engine.playNote>(async () => FAKE_DURATION),
  playInterval: vi.fn<typeof Engine.playInterval>(async () => FAKE_DURATION),
  playSequence: vi.fn<typeof Engine.playSequence>(async () => FAKE_DURATION),
  playSchedule: vi.fn<typeof Engine.playSchedule>(async () => ({ total: FAKE_DURATION, startsInMs: 0 })),
  startHeldNote: vi.fn<typeof Engine.startHeldNote>(() => ({ release: vi.fn() })),
} satisfies typeof Engine;
