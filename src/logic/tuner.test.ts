import { describe, expect, it } from 'vitest';
import {
  ANNOUNCE_MS,
  EMPTY_HOLD,
  EMPTY_TUNER,
  HOLD_GAP_MS,
  HOLD_MS,
  holdProgress,
  nearestNote,
  nextAnnouncement,
  NO_ANNOUNCEMENT,
  pushTrail,
  trailSegments,
  TUNER_HOLD_MS,
  TUNER_IN_TUNE_CENTS,
  TUNER_LEAVE_IN_TUNE_CENTS,
  TUNER_RANGE_CENTS,
  TUNER_TRAIL_GAP_MS,
  TUNER_TRAIL_MS,
  TUNER_SMOOTHING,
  tunerPosition,
  tunerReading,
  tunerTuneStatus,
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

describe('tunerTuneStatus', () => {
  it.each([-1, 1])('enters at 10 cents and leaves beyond 13 on side %s', (sign) => {
    const off = sign < 0 ? 'flat' : 'sharp';
    expect(tunerTuneStatus(sign * (TUNER_IN_TUNE_CENTS + 0.5), null)).toBe(off);
    expect(tunerTuneStatus(sign * TUNER_IN_TUNE_CENTS, off)).toBe('in');
    expect(tunerTuneStatus(sign * TUNER_LEAVE_IN_TUNE_CENTS, 'in')).toBe('in');
    expect(tunerTuneStatus(sign * (TUNER_LEAVE_IN_TUNE_CENTS + 0.5), 'in')).toBe(off);
    expect(tunerTuneStatus(sign * (TUNER_IN_TUNE_CENTS + 0.5), off)).toBe(off);
  });
});

describe('tunerReading', () => {
  it('folds the voiced octave against the reference and retains the real cents', () => {
    const reading = tunerReading(48.12, 60);
    expect(reading.note).toBe(60);
    expect(reading.cents).toBeCloseTo(12);
    expect(tunerReading(63, 60)).toEqual({ note: 60, cents: 300 });
    expect(tunerPosition(300)).toBe(1);
  });

  it('stores the fixed reference and the folded error in the trail', () => {
    const [sample] = pushTrail([], 48.12, 50, undefined, 60);
    expect(sample?.note).toBe(60);
    expect(sample?.cents).toBeCloseTo(12);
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

  it('fits the whole error range of nearestNote without clipping', () => {
    expect(tunerPosition(nearestNote(60.5).cents)).toBe(1);
    expect(tunerPosition(nearestNote(60.49).cents)).toBeLessThan(1);
    expect(tunerPosition(nearestNote(59.51).cents)).toBeGreaterThan(0);
    expect(TUNER_RANGE_CENTS).toBe(50);
  });
});

describe('pushTrail', () => {
  it('stores the nearest note and its error, or null without voice', () => {
    let trail = pushTrail([], 60.2, 0);
    trail = pushTrail(trail, null, 50);
    expect(trail[0]?.note).toBe(60);
    expect(trail[0]?.cents).toBeCloseTo(20);
    expect(trail[1]?.note).toBeNull();
  });

  it('drops what scrolled out, keeping one sample to reach the left edge', () => {
    let trail = pushTrail([], 60, 0);
    for (let t = 50; t <= TUNER_TRAIL_MS + 500; t += 50) trail = pushTrail(trail, 60, t);
    const now = TUNER_TRAIL_MS + 500;
    expect(trail[0]?.time).toBeLessThanOrEqual(now - TUNER_TRAIL_MS);
    expect(trail[1]?.time).toBeGreaterThan(now - TUNER_TRAIL_MS);
    expect(trail.at(-1)?.time).toBe(now);
  });
});

describe('trailSegments', () => {
  it('maps time to x (now = 1) and cents to y (note = 0.5)', () => {
    const trail = pushTrail(pushTrail([], 60, 1000), 60.25, 1050);
    const [line] = trailSegments(trail, 1050);
    expect(line).toHaveLength(2);
    expect(line?.[0]?.x).toBeCloseTo(1 - 50 / TUNER_TRAIL_MS);
    expect(line?.[0]?.y).toBe(0.5);
    expect(line?.[1]?.x).toBe(1);
    expect(line?.[1]?.y).toBeCloseTo(0.75);
  });

  it('breaks the line on silence, on missing frames and on a change of note', () => {
    let trail = pushTrail([], 60, 0);
    trail = pushTrail(trail, 60, 50);
    trail = pushTrail(trail, null, 100); // breath
    trail = pushTrail(trail, 60, 150);
    trail = pushTrail(trail, 60, 150 + TUNER_TRAIL_GAP_MS + 1); // frames missing
    trail = pushTrail(trail, 60.6, 500); // nearest note is now 61
    trail = pushTrail(trail, 60.6, 550);
    expect(trailSegments(trail, 550).map((s) => s.length)).toEqual([2, 1, 1, 2]);
  });

  it('is empty without voice', () => {
    expect(trailSegments(pushTrail([], null, 0), 0)).toEqual([]);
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

describe('nextAnnouncement', () => {
  it('announces the first label at once', () => {
    expect(nextAnnouncement(NO_ANNOUNCEMENT, 'A 4, in tune', 0)).toEqual({ label: 'A 4, in tune', at: 0 });
  });

  it('stays quiet while the label does not change, however long', () => {
    const last = { label: 'Higher', at: 0 };
    expect(nextAnnouncement(last, 'Higher', 10 * ANNOUNCE_MS)).toBeNull();
  });

  it('a new label waits ANNOUNCE_MS from the last announcement', () => {
    const last = { label: 'Higher', at: 1000 };
    expect(nextAnnouncement(last, 'In tune', 1000 + ANNOUNCE_MS - 1)).toBeNull();
    expect(nextAnnouncement(last, 'In tune', 1000 + ANNOUNCE_MS)).toEqual({ label: 'In tune', at: 1000 + ANNOUNCE_MS });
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
