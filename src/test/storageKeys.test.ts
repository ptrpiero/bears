import { describe, expect, it } from 'vitest';
import { emptyFunctionalData } from '../features/functional/logic/data';
import { loadFunctional, saveFunctional } from '../features/functional/storage';
import { sanitizeSettings } from '../core/settings/logic/settings';
import { emptyHistory, recordAttempt } from '../core/intervals/logic/stats';
import { loadSettings, loadStats, saveSettings, saveStats, STATS_KEY, STORAGE_KEY, type StorageLike } from '../core/storage/storage';
import { answerRange, emptyVoiceData } from '../features/voice/logic/data';
import { loadVoice, saveVoice, VOICE_KEY } from '../features/voice/storage';
import { functionalData, rightAnswer } from './functional';

function memory(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) };
}

describe('the interval keys, the functional key and the Voice key', () => {
  const day = new Date(2026, 5, 15, 12);
  const settings = sanitizeSettings({ onboarded: true, language: 'en' });
  const history = recordAttempt(emptyHistory(), { practice: 'choose', intervalId: 'M3', direction: 'ascending', level: 1, chosen: 'P5', correct: false, date: day });

  it('old data alone still loads, and the functional key starts empty', () => {
    const storage = memory();
    saveSettings(settings, storage);
    saveStats(history, storage);
    expect(loadSettings(storage)).toEqual(settings);
    expect(loadStats(storage)).toEqual(history);
    expect(loadFunctional(storage)).toEqual(emptyFunctionalData());
  });

  it('saving the functional data changes nothing in the other keys, and the other way round', () => {
    const storage = memory();
    saveSettings(settings, storage);
    saveStats(history, storage);
    const before = { settings: storage.map.get(STORAGE_KEY), stats: storage.map.get(STATS_KEY) };

    const data = functionalData({ level: 2, answers: [rightAnswer('5', day)] });
    saveFunctional(data, storage);
    expect(storage.map.get(STORAGE_KEY)).toBe(before.settings);
    expect(storage.map.get(STATS_KEY)).toBe(before.stats);

    saveStats(emptyHistory(), storage);
    expect(loadFunctional(storage)).toEqual(data);
  });

  it('saving the Voice data changes nothing in the other keys, and the other way round', () => {
    const storage = memory();
    saveSettings(settings, storage);
    saveStats(history, storage);
    saveFunctional(functionalData({ level: 2, answers: [rightAnswer('5', day)] }), storage);
    const before = new Map(storage.map);

    saveVoice(answerRange(emptyVoiceData()), storage);
    expect(storage.map.has(VOICE_KEY)).toBe(true);
    for (const [key, value] of before) expect(storage.map.get(key)).toBe(value);

    saveStats(emptyHistory(), storage);
    saveSettings({ ...settings, voices: ['B'] }, storage);
    expect(loadVoice(storage)).toMatchObject({ rangeAnswered: true });
  });
});
