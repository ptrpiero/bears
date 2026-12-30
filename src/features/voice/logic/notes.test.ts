import { describe, expect, it } from 'vitest';
import { VOICE_RANGES } from '../../../core/music/logic/voices';
import { startNote, easyNote, holdNote, PATTERN_SPAN, safeRange } from './notes';

describe('the notes of a range', () => {
  // The spec's table (#296): safe range and Hold's note of each voice type.
  it.each([
    ['S', { low: 62, high: 77 }, 69],
    ['A', { low: 57, high: 72 }, 64],
    ['T', { low: 50, high: 65 }, 57],
    ['B', { low: 42, high: 60 }, 49],
  ] as const)('%s: safe range and hold note', (voice, safe, note) => {
    expect(safeRange(VOICE_RANGES[voice])).toEqual(safe);
    expect(holdNote(VOICE_RANGES[voice])).toBe(note);
  });

  // The same table: the start note and the highest arpeggio.
  it.each([
    ['S', 64, 70],
    ['A', 59, 65],
    ['T', 52, 58],
    ['B', 44, 53],
  ] as const)('%s: arpeggios start from the start note, a semitone up at a time, up to the highest', (voice, start, highest) => {
    const roots = Array.from({ length: 20 }, (_, climbed) => startNote(VOICE_RANGES[voice], climbed));
    expect(roots.slice(0, 3)).toEqual([start, start + 1, start + 2]);
    expect(Math.max(...roots)).toBe(highest);
    expect(roots.at(-1)).toBe(highest);
  });

  it('keeps every arpeggio inside the safe range, for every span from 7 semitones up; at 7 they stay at one height', () => {
    for (let span = 7; span <= 48; span++) {
      const range = { low: 40, high: 40 + span };
      const safe = safeRange(range);
      for (let climbed = 0; climbed <= 40; climbed++) {
        const root = startNote(range, climbed);
        expect(root, `span ${span}`).toBeGreaterThanOrEqual(safe.low);
        expect(root + PATTERN_SPAN, `span ${span}`).toBeLessThanOrEqual(safe.high);
        if (span === 7) expect(root).toBe(40);
      }
    }
    // Too narrow for the start note, then with room for one step up from it.
    expect([0, 1, 2].map((climbed) => startNote({ low: 40, high: 52 }, climbed))).toEqual([43, 43, 43]);
    expect([0, 1, 2].map((climbed) => startNote({ low: 40, high: 54 }, climbed))).toEqual([44, 45, 45]);
  });

  it('starts a wider or a narrower pattern so that it fits, too', () => {
    const { low, high } = safeRange(VOICE_RANGES.T, 9);
    expect(startNote(VOICE_RANGES.T, 0, 9)).toBe(startNote(VOICE_RANGES.T, 0));
    expect(startNote(VOICE_RANGES.T, 40, 9) + 9).toBe(high);
    for (let width = 9; width <= 48; width++) {
      const range = { low: 40, high: 40 + width };
      const safe = safeRange(range, 9);
      for (const climbed of [0, 1, 40]) {
        const lowest = startNote(range, climbed, 9);
        expect(lowest, `width ${width}`).toBeGreaterThanOrEqual(safe.low);
        expect(lowest + 9, `width ${width}`).toBeLessThanOrEqual(safe.high);
      }
    }
    expect(low).toBe(50);
  });

  it('keeps the note inside the safe range and never above the middle, for every span from 7 semitones up', () => {
    for (let span = 7; span <= 48; span++) {
      const range = { low: 40, high: 40 + span };
      const safe = safeRange(range);
      const note = holdNote(range);
      expect(safe.high - safe.low, `span ${span}`).toBeGreaterThanOrEqual(7);
      expect(note, `span ${span}`).toBeGreaterThanOrEqual(safe.low);
      expect(note, `span ${span}`).toBeLessThanOrEqual(safe.high);
      expect(note, `span ${span}`).toBeLessThanOrEqual(range.low + span / 2);
    }
  });

  it('keeps the chosen easy note, brought back inside when the range changes', () => {
    expect(easyNote(VOICE_RANGES.T, null)).toBe(57);
    expect(easyNote(VOICE_RANGES.T, 60)).toBe(60);
    expect(easyNote(VOICE_RANGES.S, 60)).toBe(62);
    expect(easyNote(VOICE_RANGES.B, 65)).toBe(60);
  });
});
