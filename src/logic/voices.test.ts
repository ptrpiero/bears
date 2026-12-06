import { describe, expect, it } from 'vitest';
import { isVoiceList, rangeForVoices, toggleVoice, VOICE_RANGES } from './voices';

describe('voci multiple', () => {
  it('toggleVoice aggiunge, toglie e mantiene sempre una voce', () => {
    expect(toggleVoice(['S'], 'T')).toEqual(['S', 'T']);
    expect(toggleVoice(['T'], 'S')).toEqual(['S', 'T']);
    expect(toggleVoice(['S', 'T'], 'S')).toEqual(['T']);
    expect(toggleVoice(['S'], 'S')).toEqual(['S']);
  });
  it('isVoiceList scarta liste vuote, duplicati e valori ignoti', () => {
    expect(isVoiceList(['S', 'B'])).toBe(true);
    expect(isVoiceList([])).toBe(false);
    expect(isVoiceList(['S', 'S'])).toBe(false);
    expect(isVoiceList(['any'])).toBe(false);
  });
  it('rangeForVoices copre tutte le voci scelte', () => {
    expect(rangeForVoices(['T'])).toEqual(VOICE_RANGES.T);
    expect(rangeForVoices(['B', 'S'])).toEqual({ low: VOICE_RANGES.B.low, high: VOICE_RANGES.S.high });
  });
});
