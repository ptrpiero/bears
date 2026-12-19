import { describe, expect, it } from 'vitest';
import { isVoiceList, rangeForVoices, toggleVoice, voiceForRange, voicesForRange, VOICE_RANGES, VOICES } from './voices';

describe('multiple voices', () => {
  it('toggleVoice adds, removes and always keeps one voice', () => {
    expect(toggleVoice(['S'], 'T')).toEqual(['S', 'T']);
    expect(toggleVoice(['T'], 'S')).toEqual(['S', 'T']);
    expect(toggleVoice(['S', 'T'], 'S')).toEqual(['T']);
    expect(toggleVoice(['S'], 'S')).toEqual(['S']);
  });
  it('isVoiceList rejects empty lists, duplicates and unknown values', () => {
    expect(isVoiceList(['S', 'B'])).toBe(true);
    expect(isVoiceList([])).toBe(false);
    expect(isVoiceList(['S', 'S'])).toBe(false);
    expect(isVoiceList(['any'])).toBe(false);
  });
  it('rangeForVoices covers all the chosen voices', () => {
    expect(rangeForVoices(['T'])).toEqual(VOICE_RANGES.T);
    expect(rangeForVoices(['B', 'S'])).toEqual({ low: VOICE_RANGES.B.low, high: VOICE_RANGES.S.high });
  });
});

describe('voiceForRange', () => {
  it('maps typical measured ranges to the expected voice', () => {
    expect(voiceForRange(57, 81)).toBe('S'); // A3–A5
    expect(voiceForRange(55, 76)).toBe('A'); // G3–E5
    expect(voiceForRange(48, 72)).toBe('T'); // C3–C5
    expect(voiceForRange(40, 60)).toBe('B'); // E2–C4
  });

  it('gives back each voice for its own range, in any order', () => {
    for (const v of VOICES) {
      const { low, high } = VOICE_RANGES[v];
      expect(voiceForRange(low, high)).toBe(v);
      expect(voiceForRange(high, low)).toBe(v);
    }
  });

  it('works with a very narrow range or a single note', () => {
    expect(voiceForRange(77, 77)).toBe('S');
    expect(voiceForRange(41, 42)).toBe('B');
  });
});

describe('voicesForRange', () => {
  it('gives back each voice alone for its own range, in any order', () => {
    for (const v of VOICES) {
      const { low, high } = VOICE_RANGES[v];
      expect(voicesForRange(low, high)).toEqual([v]);
      expect(voicesForRange(high, low)).toEqual([v]);
    }
  });

  it('a range inside one voice only chooses that voice', () => {
    expect(voicesForRange(64, 77)).toEqual(['S']); // E4–F5
    expect(voicesForRange(41, 58)).toEqual(['B']); // F2–A♯3
  });

  it('a range where Alto and Tenor overlap chooses both: pitch alone cannot tell them apart', () => {
    expect(voicesForRange(55, 67)).toEqual(['A', 'T']); // G3–G4
    expect(voicesForRange(57, 65)).toEqual(['A', 'T']); // A3–F4
  });

  it('where more than two voices contain a narrow range, chooses the two closest', () => {
    // C4–D4 is inside all four voices; Alto and Tenor have the closest middles.
    expect(voicesForRange(60, 62)).toEqual(['A', 'T']);
    // C4–F4 is inside S, A and T.
    expect(voicesForRange(60, 65)).toEqual(['A', 'T']);
    expect(voicesForRange(66, 67)).toEqual(['S', 'A']);
  });

  it('a range across two voices chooses both, and together they cover it', () => {
    expect(voicesForRange(52, 72)).toEqual(['A', 'T']); // E3–C5: Alto alone would lose E3–F♯3
    expect(voicesForRange(48, 72)).toEqual(['A', 'T']); // C3–C5
    expect(voicesForRange(57, 81)).toEqual(['S', 'A']); // A3–A5
    expect(voicesForRange(43, 64)).toEqual(['T', 'B']); // G2–E4
  });

  it('a very wide range chooses every voice it needs, up to all four', () => {
    expect(voicesForRange(40, 79)).toEqual(['S', 'A', 'T', 'B']);
    expect(voicesForRange(45, 76)).toEqual(['S', 'A', 'T', 'B']);
    expect(voicesForRange(50, 76)).toEqual(['S', 'A', 'T']);
  });

  it('the chosen voices always include the best one and cover the range as far as they can', () => {
    for (let low = 36; low <= 84; low += 1) {
      for (let high = low; high <= 84; high += 1) {
        const voices = voicesForRange(low, high);
        expect(voices.length).toBeGreaterThan(0);
        // Contiguous, in S-A-T-B order.
        const indexes = voices.map((v) => VOICES.indexOf(v));
        expect(indexes).toEqual(indexes.map((_, i) => (indexes[0] as number) + i));
        const range = rangeForVoices(voices);
        expect(range.low <= low || voices.includes('B')).toBe(true);
        expect(range.high >= high || voices.includes('S')).toBe(true);
        if (voices.length === 1 || !VOICES.some((v) => VOICE_RANGES[v].low <= low && VOICE_RANGES[v].high >= high)) {
          expect(voices).toContain(voiceForRange(low, high));
        }
      }
    }
  });
});
