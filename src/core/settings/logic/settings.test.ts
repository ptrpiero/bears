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
});
