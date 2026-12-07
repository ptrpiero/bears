import { describe, expect, it } from 'vitest';
import { isVoiceList, rangeForVoices, toggleVoice, voiceForRange, VOICE_RANGES, VOICES } from './voices';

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
