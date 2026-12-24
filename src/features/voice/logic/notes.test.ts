import { describe, expect, it } from 'vitest';
import { VOICE_RANGES } from '../../../core/music/logic/voices';
import { easyNote, holdNote, safeRange } from './notes';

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
