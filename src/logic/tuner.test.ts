import { describe, expect, it } from 'vitest';
import {
  EMPTY_HOLD,
  EMPTY_TUNER,
  HOLD_GAP_MS,
  HOLD_MS,
  nearestNote,
  TUNER_HOLD_MS,
  TUNER_SMOOTHING,
  tunerPosition,
  tuneStatus,
  updateHold,
  updateTuner,
  type HoldState,
  type TunerState,
} from './tuner';

describe('nearestNote', () => {
  it('rounds to the nearest note with the error in cents', () => {
    expect(nearestNote(60)).toEqual({ note: 60, cents: 0 });
    const sharp = nearestNote(60.2);
    expect(sharp.note).toBe(60);
    expect(sharp.cents).toBeCloseTo(20);
    const flat = nearestNote(60.7);
    expect(flat.note).toBe(61);
    expect(flat.cents).toBeCloseTo(-30);
  });

  it('keeps the error in (−50, 50] at the half-way point', () => {
    const half = nearestNote(60.5);
    expect(half.note).toBe(60);
    expect(half.cents).toBeCloseTo(50);
    const below = nearestNote(59.5);
    expect(below.note).toBe(59);
    expect(below.cents).toBeCloseTo(50);
  });
});

describe('tuneStatus', () => {
  it('in tune within the tolerance, else flat or sharp', () => {
    expect(tuneStatus(0, 20)).toBe('in');
    expect(tuneStatus(20, 20)).toBe('in');
    expect(tuneStatus(-20.5, 20)).toBe('flat');
    expect(tuneStatus(21, 20)).toBe('sharp');
  });
});

describe('updateTuner', () => {
  it('shows the first reading as it is, then smooths small changes', () => {
    let s: TunerState = updateTuner(EMPTY_TUNER, 60, 0);
    expect(s.midi).toBe(60);
    s = updateTuner(s, 60.2, 50);
    expect(s.midi).toBeCloseTo(60 + TUNER_SMOOTHING * 0.2);
  });

  it('restarts on a jump to another note', () => {
    let s = updateTuner(EMPTY_TUNER, 60, 0);
    s = updateTuner(s, 64, 50);
    expect(s.midi).toBe(64);
  });

  it('holds the last reading for a moment after the voice stops, then clears it', () => {
    let s = updateTuner(EMPTY_TUNER, 60, 0);
    s = updateTuner(s, null, TUNER_HOLD_MS - 10);
    expect(s.midi).toBe(60);
    s = updateTuner(s, null, TUNER_HOLD_MS + 10);
    expect(s.midi).toBeNull();
    expect(updateTuner(EMPTY_TUNER, null, 0)).toBe(EMPTY_TUNER);
  });
});

describe('tunerPosition', () => {
  it('puts the note in the middle and clamps at the edges', () => {
    expect(tunerPosition(0)).toBe(0.5);
    expect(tunerPosition(30, 60)).toBeCloseTo(0.75);
    expect(tunerPosition(-500)).toBe(0);
    expect(tunerPosition(500)).toBe(1);
  });
});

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
