import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  SCHEMA_VERSION,
  STORAGE_KEY,
  type Settings,
} from './storage';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    data,
  };
}

describe('storage', () => {
  it('restituisce i default se vuoto o non disponibile', () => {
    expect(loadSettings(memoryStorage())).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings(null)).toEqual(DEFAULT_SETTINGS);
  });

  it('salva e rilegge con la versione dello schema', () => {
    const s = memoryStorage();
    const settings: Settings = {
      ...DEFAULT_SETTINGS,
      mode: 'harmonic',
      level: 'custom',
      customIntervals: ['m2', 'TT', 'M7'],
      volume: 0.3,
      timbre: 'sine',
      theme: 'dark',
    };
    expect(saveSettings(settings, s)).toBe(true);
    const raw = JSON.parse(s.data.get(STORAGE_KEY) ?? '{}');
    expect(raw.version).toBe(SCHEMA_VERSION);
    expect(loadSettings(s)).toEqual(settings);
  });

  it('ignora JSON corrotto e versioni diverse', () => {
    expect(loadSettings(memoryStorage({ [STORAGE_KEY]: '{not json' }))).toEqual(DEFAULT_SETTINGS);
    const future = JSON.stringify({ version: 99, settings: { mode: 'harmonic' } });
    expect(loadSettings(memoryStorage({ [STORAGE_KEY]: future }))).toEqual(DEFAULT_SETTINGS);
  });

  it('corregge i campi non validi singolarmente', () => {
    const bad = JSON.stringify({
      version: SCHEMA_VERSION,
      settings: { mode: 'boh', level: 7, volume: 5, noteDuration: -1, timbre: 'sawtooth', customIntervals: ['TT', 'xx'], theme: 'light' },
    });
    const loaded = loadSettings(memoryStorage({ [STORAGE_KEY]: bad }));
    expect(loaded.mode).toBe(DEFAULT_SETTINGS.mode);
    expect(loaded.level).toBe(DEFAULT_SETTINGS.level);
    expect(loaded.volume).toBe(1);
    expect(loaded.noteDuration).toBe(0.4);
    expect(loaded.timbre).toBe(DEFAULT_SETTINGS.timbre);
    expect(loaded.customIntervals).toEqual(DEFAULT_SETTINGS.customIntervals); // meno di 2 validi
    expect(loaded.theme).toBe('light');
  });

  it('non lancia eccezioni se lo storage fallisce', () => {
    const throwing = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(loadSettings(throwing)).toEqual(DEFAULT_SETTINGS);
    expect(saveSettings(DEFAULT_SETTINGS, throwing)).toBe(false);
  });
});
