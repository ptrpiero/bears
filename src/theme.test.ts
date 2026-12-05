import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from './storage';
import { LANGUAGES, resolveLanguage } from './i18n/translations';
import { resolveTheme, THEME_CHOICES } from './theme';

function memoryStorage() {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
}

describe('tema', () => {
  it('"sistema" è il default e non è tra le scelte', () => {
    expect(DEFAULT_SETTINGS.theme).toBe('system');
    expect(THEME_CHOICES).toEqual(['light', 'dark']);
  });

  it('il default segue il sistema, la scelta esplicita lo sovrascrive', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('ogni scelta del menu viene salvata e riletta', () => {
    for (const theme of THEME_CHOICES) {
      const store = memoryStorage();
      saveSettings({ ...DEFAULT_SETTINGS, theme }, store);
      expect(loadSettings(store).theme).toBe(theme);
    }
  });
});

describe('lingua', () => {
  it('"sistema" è il default e non è tra le scelte', () => {
    expect(DEFAULT_SETTINGS.language).toBe('system');
    expect(LANGUAGES).toEqual(['it', 'en']);
  });

  it('ogni scelta viene salvata, riletta e risolta', () => {
    for (const language of LANGUAGES) {
      const store = memoryStorage();
      saveSettings({ ...DEFAULT_SETTINGS, language }, store);
      const loaded = loadSettings(store).language;
      expect(loaded).toBe(language);
      expect(resolveLanguage(loaded, ['it-IT', 'en'])).toBe(language);
    }
  });
});
