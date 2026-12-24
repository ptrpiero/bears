import { describe, expect, it } from 'vitest';
import { glideAt, glideLine, glideNote, glidePath, glideScale } from './glide';

/** E3 up a fifth to B3 and back, in 4 s. */
const FIFTH = { low: 52, high: 59, ms: 4000 };
/** The safe range of a tenor. */
const TENOR = { low: 50, high: 65 };
const sung = (semitones: number, ms = 4000) => Array.from({ length: ms / 50 + 1 }, (_, i) => ({ time: 1000 + i * 50, midi: glideAt(FIFTH, i * 50) + semitones }));

describe('a glide', () => {
  it('goes up in the first half and back in the second, slowest at its ends', () => {
    expect([0, 1000, 2000, 3000, 4000].map((ms) => glideAt(FIFTH, ms))).toEqual([52, 55.5, 59, 55.5, 52].map((midi) => expect.closeTo(midi, 6)));
    expect(glideAt(FIFTH, 200)).toBeLessThan(52.2);
  });

  it('is heard as one note that slides along it, and never leaves it', () => {
    const { midi, at, duration, slide } = glideNote(FIFTH);
    expect({ midi, at, duration }).toEqual({ midi: 52, at: 0, duration: 4 });
    for (const point of slide!) expect(point.midi).toBeCloseTo(glideAt(FIFTH, point.at * 1000), 6);
    expect(Math.max(...slide!.map((point) => point.midi))).toBe(59);
    expect(slide!.at(-1)).toEqual({ midi: 52, at: 4 });
    // Small steps: a straight line between two points is heard as the curve.
    const pitches = [midi, ...slide!.map((point) => point.midi)];
    for (let i = 1; i < pitches.length; i++) expect(Math.abs(pitches[i]! - pitches[i - 1]!)).toBeLessThan(0.5);
  });
});

describe('the picture of a glide', () => {
  it('stands on the lowest safe note, at the same size as it climbs', () => {
    expect(glideScale(TENOR, FIFTH)).toEqual({ top: 65, semitones: 15 });
    expect(glideScale(TENOR, { ...FIFTH, low: 55, high: 62 })).toEqual({ top: 65, semitones: 15 });
    expect(glideScale(TENOR, { low: 50, high: 65, ms: 8000 })).toEqual({ top: 65, semitones: 15 });
  });

  it('keeps a small glide large in a wide range, and shows the whole one', () => {
    const wide = { low: 40, high: 76 };
    expect(glideScale(wide, { ...FIFTH, low: 42, high: 49 })).toEqual({ top: 55, semitones: 15 });
    expect(glideScale(wide, { low: 40, high: 76, ms: 8000 })).toEqual({ top: 76, semitones: 36 });
  });

  it('draws the curve from edge to edge', () => {
    const path = glidePath(FIFTH, { top: 59, semitones: 7 });
    expect(path).toMatch(/^M0 100L/);
    expect(path).toContain('L50 0L');
    expect(path).toMatch(/L100 100$/);
  });

  it('draws the voice over it by the clock, in one octave from beginning to end', () => {
    const scale = glideScale(TENOR, FIFTH);
    const own = glideLine(sung(0), FIFTH, 1000, scale);
    expect(own.path).toMatch(/^M0 86.67L/);
    expect(own.dot).toEqual({ x: 100, y: 86.67 });
    expect(glideLine(sung(-12), FIFTH, 1000, scale)).toEqual(own);
    expect(glideLine(sung(24), FIFTH, 1000, scale)).toEqual(own);
  });

  it('shows a voice that does not follow where it is', () => {
    const flat = sung(0).map(({ time }) => ({ time, midi: 52 }));
    expect(glideLine(flat, FIFTH, 1000, glideScale(TENOR, FIFTH)).path).not.toMatch(/ (?!86.67)\d/);
  });

  it('draws nothing without a voice', () => {
    expect(glideLine([{ time: 1000, midi: null }], FIFTH, 1000, glideScale(TENOR, FIFTH))).toEqual({ path: '', dot: null });
  });
});
