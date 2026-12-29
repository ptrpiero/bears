import { describe, expect, it } from 'vitest';
import { MAX_LEVEL } from '../intervals/logic/levels';
import { DEFAULT_SETTINGS, sanitizeSettings, type Settings } from '../settings/logic/settings';
import { loadSettings, saveSettings, SCHEMA_VERSION, STORAGE_KEY, loadStats, saveStats, STATS_KEY, STATS_VERSION, ADAPTIVE_KEY, ADAPTIVE_VERSION, loadAdaptive, saveAdaptive, migrate, versionedStore } from './storage';
import { emptyHistory, practiceTotals, recordAttempt, UNKNOWN_DIRECTION, type Attempt } from '../intervals/logic/stats';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    data,
  };
}

describe('storage', () => {
  it.each(['sharp', 'flat'])('ignores a stored choice of %s, keeps every other setting and drops the choice at the next save', (accidentals) => {
    const settings = sanitizeSettings({
      mode: 'harmonic', level: 'custom', customIntervals: ['m2', 'TT', 'M7'], volume: 0.3, theme: 'dark', palette: 'lime',
      language: 'it', trainingDomain: 'intervals', practice: 'sing', voices: ['A', 'T'], tolerance: 35, onboarded: true,
    });
    const former = { ...settings, accidentals };
    const s = memoryStorage();
    saveSettings(former, s);
    expect(s.data.get(STORAGE_KEY)).toContain('accidentals');

    const loaded = loadSettings(s);
    expect(loaded).toEqual(settings);
    saveSettings(loaded, s);
    expect(JSON.parse(s.data.get(STORAGE_KEY) ?? '{}')).toEqual({ version: SCHEMA_VERSION, settings });
  });

  it('reads levels above the listening scale at its maximum and keeps compounds only in listening custom sets', () => {
    const settings = sanitizeSettings({
      level: MAX_LEVEL + 1, customIntervals: ['M9', 'P12'], singCustomIntervals: ['P1', 'P4', 'M9', 'P12'],
    });
    expect(settings).toMatchObject({
      level: MAX_LEVEL, customIntervals: ['M9', 'P12'], singCustomIntervals: ['P1', 'P4'], mode: 'ascending',
    });
    expect(sanitizeSettings({ level: 4 }).level).toBe(4);
  });

  it('returns the defaults when empty or unavailable', () => {
    expect(loadSettings(memoryStorage())).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings(null)).toEqual(DEFAULT_SETTINGS);
  });

  it('saves and reloads with the schema version', () => {
    const s = memoryStorage();
    const settings: Settings = {
      ...DEFAULT_SETTINGS,
      mode: 'harmonic',
      level: 'custom',
      customIntervals: ['m2', 'TT', 'M7'],
      volume: 0.3,
      timbre: 'sine',
      theme: 'dark',
      practice: 'sing',
      voices: ['A', 'T'],
      tolerance: 35,
      measuredRange: { low: 52, high: 70 },
      singLevel: 'custom',
      singCustomIntervals: ['P1', 'm3', 'P5'],
      singGuide: false,
    };
    expect(saveSettings(settings, s)).toBe(true);
    const raw = JSON.parse(s.data.get(STORAGE_KEY) ?? '{}');
    expect(raw.version).toBe(SCHEMA_VERSION);
    expect(loadSettings(s)).toEqual(settings);
  });

  it('ignores corrupted JSON; unknown versions fall back to the defaults without the first setup', () => {
    expect(loadSettings(memoryStorage({ [STORAGE_KEY]: '{not json' }))).toEqual(DEFAULT_SETTINGS);
    for (const version of [99, 0, 1.5, '1', undefined]) {
      const stored = JSON.stringify({ version, settings: { mode: 'harmonic', onboarded: true } });
      expect(loadSettings(memoryStorage({ [STORAGE_KEY]: stored }))).toEqual({ ...DEFAULT_SETTINGS, onboarded: true });
    }
    // Only who was still in the first setup (or has no settings at all) sees it again.
    const midSetup = JSON.stringify({ version: 99, settings: { onboarded: false } });
    expect(loadSettings(memoryStorage({ [STORAGE_KEY]: midSetup })).onboarded).toBe(false);
    const empty = JSON.stringify({ version: 99 });
    expect(loadSettings(memoryStorage({ [STORAGE_KEY]: empty })).onboarded).toBe(false);
  });

  it('version 1 opens on In key once, whatever was saved, keeping everything else; a later choice stays', () => {
    const saved = sanitizeSettings({ onboarded: true, trainingDomain: 'intervals', level: 4, palette: 'lime', practice: 'sing' });
    const s = memoryStorage({ [STORAGE_KEY]: JSON.stringify({ version: 1, settings: saved }) });
    const loaded = loadSettings(s);
    expect(loaded).toEqual({ ...saved, trainingDomain: 'degrees' });

    saveSettings({ ...loaded, trainingDomain: 'intervals' }, s);
    expect(loadSettings(s).trainingDomain).toBe('intervals');
  });

  it('fixes invalid fields one by one', () => {
    const bad = JSON.stringify({
      version: SCHEMA_VERSION,
      settings: { mode: 'boh', level: 0, volume: 5, noteDuration: -1, timbre: 'sawtooth', customIntervals: ['TT', 'xx'], theme: 'light' },
    });
    const loaded = loadSettings(memoryStorage({ [STORAGE_KEY]: bad }));
    expect(loaded.mode).toBe(DEFAULT_SETTINGS.mode);
    expect(loaded.level).toBe(DEFAULT_SETTINGS.level);
    expect(loaded.volume).toBe(1);
    expect(loaded.noteDuration).toBe(0.4);
    expect(loaded.timbre).toBe(DEFAULT_SETTINGS.timbre);
    expect(loaded.customIntervals).toEqual(DEFAULT_SETTINGS.customIntervals); // fewer than 2 valid
    expect(loaded.theme).toBe('light');
  });

  it('does not throw if storage fails', () => {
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

  it('validates practice, voice and tolerance; missing fields fall back to the defaults', () => {
    const wrap = (settings: unknown) =>
      memoryStorage({ [STORAGE_KEY]: JSON.stringify({ version: SCHEMA_VERSION, settings }) });
    const bad = loadSettings(wrap({ practice: 'x', voice: 'Z', tolerance: 999 }));
    expect(bad.practice).toBe(DEFAULT_SETTINGS.practice);
    expect(bad.voices).toEqual(DEFAULT_SETTINGS.voices);
    expect(bad.tolerance).toBe('auto');
    expect(loadSettings(wrap({ tolerance: 1 })).tolerance).toBe('auto');
    expect(loadSettings(wrap({ tolerance: 'auto' })).tolerance).toBe('auto');
    expect(loadSettings(wrap({ tolerance: 'x' })).tolerance).toBe('auto');
    expect(loadSettings(wrap({ measuredRange: { low: 60, high: 65 } })).measuredRange).toBeNull();
    for (const measuredRange of [{ low: 60, high: 59 }, { low: 20, high: 70 }, { low: 52, high: 109 }, { low: 52.5, high: 70 }]) {
      expect(loadSettings(wrap({ measuredRange })).measuredRange).toBeNull();
    }
    expect(loadSettings(wrap({ measuredRange: { low: 52, high: 59 } })).measuredRange).toEqual({ low: 52, high: 59 });
    // settings saved by an earlier version, without the new fields
    const old = loadSettings(wrap({ mode: 'harmonic', level: 2 }));
    expect(old.mode).toBe('harmonic');
    expect(old.practice).toBe('choose');
    expect(old.voices).toEqual(['S']);
    // the old value 'any' (free voice) no longer exists: back to the default
    expect(loadSettings(wrap({ voice: 'any' })).voices).toEqual(['S']);
    // previous single-voice format
    expect(loadSettings(wrap({ voice: 'B' })).voices).toEqual(['B']);
    expect(loadSettings(wrap({ voices: [] })).voices).toEqual(['S']);
    expect(loadSettings(wrap({ voices: ['T', 'T'] })).voices).toEqual(['S']);
    expect(old.tolerance).toBe(DEFAULT_SETTINGS.tolerance);
    expect(old.singLevel).toBe(1);
    expect(old.singGuide).toBe(true);
  });

  it('validates singing level, intervals and guide; unison is valid only in singing', () => {
    const wrap = (settings: unknown) =>
      memoryStorage({ [STORAGE_KEY]: JSON.stringify({ version: SCHEMA_VERSION, settings }) });
    const bad = loadSettings(wrap({ singLevel: 9, singCustomIntervals: ['P1'], singGuide: 'yes' }));
    expect(bad.singLevel).toBe(MAX_LEVEL);
    expect(bad.singCustomIntervals).toEqual(DEFAULT_SETTINGS.singCustomIntervals);
    expect(bad.singGuide).toBe(true);
    const ok = loadSettings(wrap({ singLevel: 3, singCustomIntervals: ['P5', 'P1', 'P1'], customIntervals: ['P1', 'm2', 'TT'] }));
    expect(ok.singLevel).toBe(3);
    expect(ok.singCustomIntervals).toEqual(['P1', 'P5']);
    expect(ok.customIntervals).toEqual(['m2', 'TT']);
  });

  it('onboarding: new users see it, people with saved settings do not', () => {
    const wrap = (settings: unknown) =>
      memoryStorage({ [STORAGE_KEY]: JSON.stringify({ version: SCHEMA_VERSION, settings }) });
    expect(loadSettings(memoryStorage()).onboarded).toBe(false);
    expect(loadSettings(wrap({ mode: 'harmonic' })).onboarded).toBe(true);
    expect(loadSettings(wrap({ onboarded: false })).onboarded).toBe(false);
    expect(loadSettings(wrap({ onboarded: 'yes' })).onboarded).toBe(true);
    // Corrupted data starts over like a first run.
    expect(loadSettings(memoryStorage({ [STORAGE_KEY]: '{oops' })).onboarded).toBe(false);
  });

  it('autoPlay: on by default and for settings saved before it existed, off only when saved off', () => {
    const wrap = (settings: unknown) =>
      memoryStorage({ [STORAGE_KEY]: JSON.stringify({ version: SCHEMA_VERSION, settings }) });
    expect(DEFAULT_SETTINGS.autoPlay).toBe(true);
    expect(loadSettings(wrap({ mode: 'harmonic' })).autoPlay).toBe(true);
    expect(loadSettings(wrap({ autoPlay: 'no' })).autoPlay).toBe(true);
    expect(loadSettings(wrap({ autoPlay: false })).autoPlay).toBe(false);
  });

  it('the defaults do not share arrays with DEFAULT_SETTINGS', () => {
    const a = loadSettings(null);
    a.singCustomIntervals.push('P8');
    a.voices.push('B');
    expect(DEFAULT_SETTINGS.singCustomIntervals).toEqual(['P1', 'M2', 'M3']);
    expect(DEFAULT_SETTINGS.voices).toEqual(['S']);
  });
});

describe('stats storage', () => {
  it('saves, reloads and drops unknown versions', () => {
    const s = memoryStorage();
    expect(loadStats(s)).toEqual(emptyHistory());
    let h = recordAttempt(emptyHistory(), {
      practice: 'choose',
      intervalId: 'M3',
      correct: true,
      date: new Date(2026, 11, 1, 12),
    });
    h = recordAttempt(h, { practice: 'sing', intervalId: 'P1', points: 2, date: new Date(2026, 11, 1, 12) });
    expect(saveStats(h, s)).toBe(true);
    expect(loadStats(s)).toEqual(h);
    s.setItem(STATS_KEY, JSON.stringify({ version: 99, history: h }));
    expect(loadStats(s)).toEqual(emptyHistory());
    s.setItem(STATS_KEY, JSON.stringify({ history: h }));
    expect(loadStats(s)).toEqual(emptyHistory());
    s.setItem(STATS_KEY, '{oops');
    expect(loadStats(s)).toEqual(emptyHistory());
  });

  it('migrates version 1: listening is kept, singing (attempts, right) cannot become points', () => {
    const s = memoryStorage();
    const v1 = { days: { '2026-12-01': { choose: { M3: [3, 2] }, sing: { P5: [1, 1] } }, '2026-12-02': { sing: { P5: [2, 1] } } } };
    s.setItem(STATS_KEY, JSON.stringify({ version: 1, history: v1 }));
    const date = new Date(2026, 11, 1, 12);
    const expected = [true, true, false].reduce(
      (h, correct) => recordAttempt(h, { practice: 'choose', intervalId: 'M3', correct, date }),
      emptyHistory(),
    );
    expect(loadStats(s)).toEqual(expected);
  });
});

describe('stats storage, version 2', () => {
  it('migrates the tallies without a direction: they keep counting in the totals', () => {
    const s = memoryStorage();
    const v2 = { days: { '2026-12-01': { choose: { M3: [3, 2] }, sing: { P5: [2, 1, 0, 1] } } } };
    s.setItem(STATS_KEY, JSON.stringify({ version: 2, history: v2 }));
    const date = new Date(2026, 11, 1, 12);
    const attempts: Attempt[] = [
      ...[true, true, false].map((correct): Attempt => ({ practice: 'choose', intervalId: 'M3', correct, date })),
      ...([3, 1] as const).map((points): Attempt => ({ practice: 'sing', intervalId: 'P5', points, date })),
    ];
    const loaded = loadStats(s);
    expect(loaded).toEqual(attempts.reduce(recordAttempt, emptyHistory()));
    expect(loaded.days['2026-12-01']?.choose?.M3).toEqual({ [UNKNOWN_DIRECTION]: [3, 2] });
    expect(practiceTotals(loaded, 'sing')).toEqual({ attempts: 2, correct: 2, points: 4, maxPoints: 6 });
  });
});

describe('migrate', () => {
  const steps = { 1: (d: unknown) => `${d}>2`, 2: (d: unknown) => `${d}>3` };

  it('applies every step from the stored version to the current one', () => {
    expect(migrate('v1', 1, 3, steps)).toEqual({ data: 'v1>2>3' });
    expect(migrate('v2', 2, 3, steps)).toEqual({ data: 'v2>3' });
    expect(migrate('v3', 3, 3, steps)).toEqual({ data: 'v3' });
  });

  it('refuses unknown, future or malformed versions and missing steps', () => {
    expect(migrate('x', 4, 3, steps)).toBeNull();
    expect(migrate('x', 0, 3, steps)).toBeNull();
    expect(migrate('x', 1.5, 3, steps)).toBeNull();
    expect(migrate('x', '1', 3, steps)).toBeNull();
    expect(migrate('x', undefined, 3, steps)).toBeNull();
    expect(migrate('x', 1, 3, { 2: steps[2] })).toBeNull();
  });
});

describe('adaptive storage', () => {
  it('saves, reloads and drops unknown versions or invalid entries', () => {
    const s = memoryStorage();
    const scores = { updatedAt: 1000, items: { 'choose:m3:descending': 0.8, 'sing:P1:ascending': 0.1 } };
    expect(saveAdaptive(scores, s)).toBe(true);
    expect(loadAdaptive(s)).toEqual(scores);

    s.data.set(ADAPTIVE_KEY, JSON.stringify({ version: 999, ...scores }));
    expect(loadAdaptive(s).items).toEqual({});
    s.data.set(ADAPTIVE_KEY, '{oops');
    expect(loadAdaptive(s).items).toEqual({});
    s.data.set(ADAPTIVE_KEY, JSON.stringify({ version: 1, updatedAt: 5, items: { 'choose:m3:up': 0.5 } }));
    expect(loadAdaptive(s)).toEqual({ updatedAt: 5, items: {} });
    expect(loadAdaptive(null).items).toEqual({});
  });
});

describe('versionedStore', () => {
  const KEY = 'test:key';
  const store = versionedStore<number[]>({
    key: KEY,
    version: 2,
    migrations: { 1: (data) => (Array.isArray(data) ? [...data, 0] : data) },
    read: (stored) => stored.values,
    write: (values) => ({ values }),
    sanitize: (data) => (Array.isArray(data) ? data.filter((v): v is number => typeof v === 'number') : []),
    empty: () => [-1],
    onUnknownVersion: (stored) => [-2, Object.keys(stored).length],
  });
  const throwing = {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('quota');
    },
  };

  it('writes the version next to the fields and reads them back, migrating older versions', () => {
    const s = memoryStorage();
    expect(store.save([1, 2], s)).toBe(true);
    expect(s.data.get(KEY)).toBe('{"version":2,"values":[1,2]}');
    expect(store.load(s)).toEqual([1, 2]);
    s.setItem(KEY, JSON.stringify({ version: 1, values: [5, 'x'] }));
    expect(store.load(s)).toEqual([5, 0]);
  });

  it('gives the empty value without storage, without the key, on invalid JSON or a failing read', () => {
    expect(store.load(null)).toEqual([-1]);
    expect(store.load(memoryStorage())).toEqual([-1]);
    expect(store.load(memoryStorage({ [KEY]: '' }))).toEqual([-1]);
    expect(store.load(memoryStorage({ [KEY]: '{oops' }))).toEqual([-1]);
    for (const stored of ['null', '[1]', '"text"', '3']) expect(store.load(memoryStorage({ [KEY]: stored }))).toEqual([-1]);
    expect(store.load(throwing)).toEqual([-1]);
  });

  it('hands unknown or future versions to onUnknownVersion, or to empty when it is missing', () => {
    for (const version of [3, 0, 1.5, '2', undefined]) {
      expect(store.load(memoryStorage({ [KEY]: JSON.stringify({ version, values: [1] }) }))[0]).toBe(-2);
    }
    const plain = versionedStore<number[]>({
      key: KEY,
      version: 1,
      migrations: {},
      read: (stored) => stored.values,
      write: (values) => ({ values }),
      sanitize: () => [1],
      empty: () => [-1],
    });
    expect(plain.load(memoryStorage({ [KEY]: JSON.stringify({ version: 9, values: [1] }) }))).toEqual([-1]);
  });

  it('returns false when the storage is missing, full or blocked', () => {
    expect(store.save([1], null)).toBe(false);
    expect(store.save([1], throwing)).toBe(false);
  });

  it('keeps the stored formats of the three keys', () => {
    const s = memoryStorage();
    saveSettings(DEFAULT_SETTINGS, s);
    expect(s.data.get(STORAGE_KEY)).toBe(JSON.stringify({ version: SCHEMA_VERSION, settings: DEFAULT_SETTINGS }));
    const history = emptyHistory();
    saveStats(history, s);
    expect(s.data.get(STATS_KEY)).toBe(JSON.stringify({ version: STATS_VERSION, history }));
    const scores = { updatedAt: 7, items: { 'sing:P1:ascending': 0.5 } };
    saveAdaptive(scores, s);
    expect(s.data.get(ADAPTIVE_KEY)).toBe(JSON.stringify({ version: ADAPTIVE_VERSION, ...scores }));
  });
});
