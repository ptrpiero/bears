import { describe, expect, it } from 'vitest';
import { freeScale, heightOf, patternScale, timeInView, voiceLine } from './display';

const scale = { top: 60, semitones: 6 };

describe('the pitch display', () => {
  it('places a pitch from the top, in per cent, and keeps it in view', () => {
    expect(heightOf(60, scale)).toBe(0);
    expect(heightOf(57, scale)).toBe(50);
    expect(heightOf(54, scale)).toBe(100);
    expect(heightOf(90, scale)).toBe(0);
    expect(heightOf(20, scale)).toBe(100);
  });

  it('draws the voice over the time in view, with a dot where it is now', () => {
    const samples = [{ time: 1000, midi: 57 }, { time: 1050, midi: 58.5 }, { time: 2000, midi: 57 }, { time: 2050, midi: 57 }];
    const line = voiceLine(samples, scale, { from: 1000, ms: 2000 });
    // The hole between 1050 and 2000 stays one: two strokes.
    expect(line.path).toBe('M0 50L2.5 25M50 50L52.5 50');
    expect(line.dot).toEqual({ x: 52.5, y: 50 });
  });

  it('never draws past the right edge', () => {
    const samples = [{ time: 2900, midi: 57 }, { time: 3050, midi: 57 }];
    expect(voiceLine(samples, scale, { from: 1000, ms: 2000 })).toEqual({ path: 'M95 50L100 50', dot: { x: 100, y: 50 } });
  });

  it('has no dot once the voice has stopped, and leaves out what came before', () => {
    const samples = [{ time: 900, midi: 57 }, { time: 1000, midi: 57 }, { time: 1050, midi: null }];
    expect(voiceLine(samples, scale, { from: 1000, ms: 2000 })).toEqual({ path: 'M0 50L0 50', dot: null });
    expect(voiceLine([], scale, { from: 0, ms: 2000 })).toEqual({ path: '', dot: null });
  });

  it('shows the time from the first voice, then the last of it, without the silence at the end', () => {
    const at = (time: number, midi: number | null = 57) => ({ time, midi });
    expect(timeInView([], 4000)).toEqual({ from: 0, ms: 4000 });
    expect(timeInView([at(500, null), at(1000), at(3000)], 4000)).toEqual({ from: 1000, ms: 4000 });
    expect(timeInView([at(1000), at(7000), at(7900, null)], 4000)).toEqual({ from: 3000, ms: 4000 });
  });

  it('goes back to a moment that has to be seen', () => {
    const samples = [{ time: 1000, midi: 57 }, { time: 7000, midi: 57 }];
    expect(timeInView(samples, 4000, 2000).from).toBe(2000);
    expect(timeInView(samples, 4000, 5000).from).toBe(3000);
  });

  it('keeps a pattern whole in view, at the same height on any root', () => {
    for (const root of [40, 52]) {
      expect(heightOf(root, patternScale(root))).toBe(85);
      expect(heightOf(root + 7, patternScale(root))).toBe(15);
    }
  });

  it('puts a voice with no note in the middle, by the pitch it began on and not by one wrong reading', () => {
    const sung = [69, 57, 57, 57, 57, 57, 57, 57, 60, 60].map((midi, i) => ({ time: i * 50, midi }));
    expect(heightOf(57, freeScale(sung))).toBe(50);
    expect(heightOf(60, freeScale(sung))).toBe(25);
    expect(freeScale([]).semitones).toBe(freeScale(sung).semitones);
  });
});
