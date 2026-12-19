/** Held-note timing for the tuner and the comfortable-range measurement. */

/** After the voice stops, the last reading stays on screen for this long (ms). */
export const TUNER_HOLD_MS = 700;

/** A note counts as held when the voice stays within ±HOLD_CENTS of it for HOLD_MS. */
export const HOLD_CENTS = 50;
export const HOLD_MS = 800;
/** Short interruptions (breath, consonants) tolerated while holding. */
export const HOLD_GAP_MS = 200;

export interface HoldState {
  samples: number[];
  start: number;
  last: number;
}

export const EMPTY_HOLD: Readonly<HoldState> = Object.freeze({ samples: [], start: 0, last: 0 });

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? (sorted[mid] as number) : ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2;
}

/**
 * Feeds one frame; `held` is the median pitch (fractional MIDI) once the voice has stayed on one
 * note long enough, otherwise null.
 */
export function updateHold(
  state: HoldState,
  midi: number | null,
  time: number,
): { state: HoldState; held: number | null } {
  if (midi === null) {
    if (state.samples.length > 0 && time - state.last > HOLD_GAP_MS)
      return { state: { ...EMPTY_HOLD, samples: [] }, held: null };
    return { state, held: null };
  }
  const continues =
    state.samples.length > 0 &&
    time - state.last <= HOLD_GAP_MS &&
    Math.abs(midi - median(state.samples)) * 100 <= HOLD_CENTS;
  const next: HoldState = continues
    ? { samples: [...state.samples, midi], start: state.start, last: time }
    : { samples: [midi], start: time, last: time };
  return { state: next, held: next.last - next.start >= HOLD_MS ? median(next.samples) : null };
}

/**
 * How far the current note is towards being held, from 0 to 1 (drawn as the range check's hold
 * ring): it grows while `updateHold` keeps the same note and goes back to 0 when it restarts (a
 * pitch jump beyond HOLD_CENTS, or a gap longer than HOLD_GAP_MS).
 */
export function holdProgress(state: HoldState): number {
  if (state.samples.length === 0) return 0;
  return Math.min(1, (state.last - state.start) / HOLD_MS);
}
