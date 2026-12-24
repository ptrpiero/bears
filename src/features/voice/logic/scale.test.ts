import { describe, expect, it } from 'vitest';
import type { Sample } from '../../../core/singing/logic/attempt';
import { scaleLines } from './scale';
import { SCALE_NOTE_MS } from './warmUp';

const NOTES = [52, 54, 56, 57, 59, 57, 56, 54, 52];
const FRAME = 50;
const VIEW = { top: 62, semitones: 10 };

/** The scale as sung: each note for `ms`, with a glide of one frame to the next, read every 50 ms. */
function singing(notes: readonly number[], ms: number, shift = 0): Sample[] {
  const samples: Sample[] = [];
  for (let time = 0; time < notes.length * ms; time += FRAME) {
    const i = Math.floor(time / ms);
    const next = notes[i + 1];
    const gliding = next !== undefined && (i + 1) * ms - time < FRAME;
    samples.push({ time, midi: shift + (gliding ? (notes[i]! + next) / 2 : notes[i]!) });
  }
  return samples;
}
const drawn = (samples: readonly Sample[]) => scaleLines(samples, NOTES, VIEW).lines.map(({ path }) => path !== '');

describe('the voice over the scale', () => {
  // At this pace a note is too short for the segmentation of the other exercises.
  it.each([['at the pace of the guide', SCALE_NOTE_MS], ['hurried', 200], ['twice as slow', 2 * SCALE_NOTE_MS]])('is drawn over each note, %s', (_, ms) => {
    const { lines, current } = scaleLines(singing(NOTES, ms), NOTES, VIEW);
    expect(lines.every(({ path }) => path !== '')).toBe(true);
    expect(current).toBe(NOTES.length - 1);
    expect(lines.filter(({ dot }) => dot !== null)).toHaveLength(1);
  });

  it('follows the voice up and down', () => {
    for (let i = 0; i < NOTES.length; i++) {
      const now = scaleLines(singing(NOTES.slice(0, i + 1), SCALE_NOTE_MS), NOTES, VIEW);
      expect(now.current).toBe(i);
      expect(now.lines[i]!.dot).not.toBeNull();
    }
  });

  it('draws a voice an octave lower at the height of the notes', () => {
    expect(scaleLines(singing(NOTES, SCALE_NOTE_MS, -12), NOTES, VIEW).lines[0]!.path).toMatch(/^M0 100L/);
  });

  it('leaves out the way from a note to the next one', () => {
    for (const line of scaleLines(singing(NOTES, SCALE_NOTE_MS), NOTES, VIEW).lines) {
      const heights = [...line.path.matchAll(/[ML][\d.]+ ([\d.]+)/g)].map(([, y]) => Number(y));
      expect(Math.max(...heights) - Math.min(...heights)).toBe(0);
    }
  });

  it('leaves out a slow way too, and keeps the dot with the voice', () => {
    const slow = [0.05, 0.15, 0.5, 0.85, 0.95].map((way) => 52 + 2 * way);
    const up = [...Array(8).fill(52), ...slow, ...Array(8).fill(54)].map((midi: number, i): Sample => ({ time: i * FRAME, midi }));
    const [first, second] = scaleLines(up, NOTES, VIEW).lines.map(({ path }) => [...path.matchAll(/[ML][\d.]+ ([\d.]+)/g)].map(([, y]) => Number(y)));
    // One is a tenth of a semitone.
    expect(Math.min(...first!)).toBeGreaterThanOrEqual(97.5);
    expect(Math.max(...second!)).toBeLessThanOrEqual(82.5);
    const sharp = [...Array(8).fill(52), 52.5].map((midi: number, i): Sample => ({ time: i * FRAME, midi }));
    expect(scaleLines(sharp, NOTES, VIEW).lines[0]!.dot!.y).toBe(95);
  });

  it('stays on a note through a slip, and draws nothing in silence', () => {
    const held = singing([52, 52, 52], SCALE_NOTE_MS).map((s, i) => (i === 5 ? { ...s, midi: 53.4 } : s));
    expect(scaleLines(held, NOTES, VIEW).current).toBe(0);
    expect(drawn([{ time: 0, midi: null }])).toEqual(NOTES.map(() => false));
  });
});
