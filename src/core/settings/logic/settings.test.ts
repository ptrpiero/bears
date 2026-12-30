import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, sanitizeSettings } from './settings';

describe('sanitizeSettings: names, melody check and voice', () => {
  it('keeps valid values and falls back on the defaults', () => {
    expect(sanitizeSettings({ intervalNames: 'full', melodyCheck: true, voiceSet: false })).toMatchObject({ intervalNames: 'full', melodyCheck: true, voiceSet: false });
    expect(sanitizeSettings({ intervalNames: 'long', melodyCheck: 1 })).toMatchObject({
      intervalNames: DEFAULT_SETTINGS.intervalNames,
      melodyCheck: DEFAULT_SETTINGS.melodyCheck,
    });
  });

  it('asks a new user for the voice, never one whose settings predate the question', () => {
    expect(DEFAULT_SETTINGS.voiceSet).toBe(false);
    expect(sanitizeSettings({ voices: ['A'] }).voiceSet).toBe(true);
  });

  it('takes voices saved without the note of a choice as chosen, except the default', () => {
    expect(sanitizeSettings({ voices: ['T'], voiceSet: true }).voiceChosen).toBe(true);
    expect(sanitizeSettings({ voices: ['S'], voiceSet: true }).voiceChosen).toBe(false);
    expect(sanitizeSettings({ voices: ['S'], voiceChosen: true }).voiceChosen).toBe(true);
    expect(sanitizeSettings({ voices: ['T'], voiceChosen: false }).voiceChosen).toBe(false);
  });
});

describe('sanitizeSettings: session length', () => {
  it.each([5, 10, 20, 'endless'])('keeps %s', (sessionLength) => {
    expect(sanitizeSettings({ sessionLength }).sessionLength).toBe(sessionLength);
  });

  it.each([undefined, null, 0, 7, '10', Infinity])('is endless when the stored value is %s', (sessionLength) => {
    expect(sanitizeSettings({ sessionLength }).sessionLength).toBe('endless');
  });
});
