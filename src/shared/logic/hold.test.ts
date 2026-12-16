import { describe, expect, it } from 'vitest';
import { EMPTY_HOLD, HOLD_GAP_MS, HOLD_MS, holdProgress, updateHold, type HoldState } from './hold';

describe('updateHold', () => {
  function feed(frames: [number | null, number][]): (number | null)[] {
    let state: HoldState = EMPTY_HOLD;
    return frames.map(([midi, time]) => {
      const r = updateHold(state, midi, time);
      state = r.state;
      return r.held;
    });
  }

  it('reports the note once it is held long enough', () => {
    const frames: [number, number][] = [];
    for (let t = 0; t <= HOLD_MS; t += 50) frames.push([t % 100 === 0 ? 55.1 : 54.9, t]);
    const out = feed(frames);
    expect(out.slice(0, -1).every((h) => h === null)).toBe(true);
    expect(out.at(-1)).toBeCloseTo(55, 0);
  });

  it('a slide to another note starts over', () => {
    const frames: [number, number][] = [];
    for (let t = 0; t < HOLD_MS; t += 50) frames.push([55, t]);
    frames.push([57, HOLD_MS]);
    expect(feed(frames).at(-1)).toBeNull();
  });

  it('tolerates short gaps but not long silences', () => {
    const frames: [number | null, number][] = [];
    for (let t = 0; t <= HOLD_MS; t += 50) frames.push([t === 400 ? null : 55, t]);
    expect(feed(frames).at(-1)).toBeCloseTo(55);
    const long = feed([
      [55, 0],
      [55, 300],
      [null, 300 + HOLD_GAP_MS + 1],
      [55, 600],
    ]);
    expect(long.at(-1)).toBeNull();
  });
});

describe('holdProgress', () => {
  /** Frames every 50 ms of `midi` (null = silence), from `from` to `to` included. */
  function frames(midi: number | null, from: number, to: number): [number | null, number][] {
    const out: [number | null, number][] = [];
    for (let t = from; t <= to; t += 50) out.push([midi, t]);
    return out;
  }

  function progress(input: [number | null, number][]): number {
    let state: HoldState = EMPTY_HOLD;
    for (const [midi, time] of input) state = updateHold(state, midi, time).state;
    return holdProgress(state);
  }

  it('is 0 without a note and grows to 1 over HOLD_MS', () => {
    expect(holdProgress(EMPTY_HOLD)).toBe(0);
    expect(progress(frames(55, 0, 0))).toBe(0);
    expect(progress(frames(55, 0, HOLD_MS / 4))).toBe(0.25);
    expect(progress(frames(55, 0, HOLD_MS / 2))).toBe(0.5);
    expect(progress(frames(55, 0, HOLD_MS))).toBe(1);
    expect(progress(frames(55, 0, HOLD_MS * 2))).toBe(1);
  });

  it('starts over when updateHold does: a jump to another note or a long gap', () => {
    expect(progress([...frames(55, 0, 400), [57, 450]])).toBe(0);
    expect(progress([...frames(55, 0, 400), [null, 400 + HOLD_GAP_MS + 1]])).toBe(0);
    // A short gap keeps the progress.
    expect(progress([...frames(55, 0, 400), [null, 400 + HOLD_GAP_MS]])).toBe(400 / HOLD_MS);
  });
});
