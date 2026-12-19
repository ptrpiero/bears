import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../core/settings/logic/settings';
import { loadSettings, saveSettings } from '../core/storage/storage';
import { LANGUAGE_CHOICES, resolveLanguage } from '../core/i18n/translations';
import { resolveTheme, THEME_CHOICES } from './theme';

function memoryStorage() {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
}

describe('theme', () => {
  it('"system" is the default and one of the choices', () => {
    expect(DEFAULT_SETTINGS.theme).toBe('system');
    expect(THEME_CHOICES).toEqual(['light', 'dark', 'system']);
  });

  it('the default follows the system, an explicit choice overrides it', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('every choice is saved and read back', () => {
    for (const theme of THEME_CHOICES) {
      const store = memoryStorage();
      saveSettings({ ...DEFAULT_SETTINGS, theme }, store);
      expect(loadSettings(store).theme).toBe(theme);
    }
  });
});

describe('language', () => {
  it('"system" is the default and one of the choices', () => {
    expect(DEFAULT_SETTINGS.language).toBe('system');
    expect(LANGUAGE_CHOICES).toContain('system');
  });

  it('every choice is saved, read back and resolved', () => {
    for (const language of LANGUAGE_CHOICES) {
      const store = memoryStorage();
      saveSettings({ ...DEFAULT_SETTINGS, language }, store);
      const loaded = loadSettings(store).language;
      expect(loaded).toBe(language);
      expect(resolveLanguage(loaded, ['en-GB', 'it'])).toBe(language === 'system' ? 'en' : language);
    }
  });
});
