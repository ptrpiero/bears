import { describe, expect, it } from 'vitest';
import { type StorageLike } from '../../core/storage/storage';
import { FUNCTIONAL_KEY, FUNCTIONAL_MIGRATIONS, FUNCTIONAL_VERSION, loadFunctional, saveFunctional } from './storage';
import { functionalData, rightAnswer, wrongAnswer } from '../../test/functional';
import { emptyFunctionalData } from './logic/data';
import { recordRound } from './logic/record';
import { fm, fq } from '../../test/functionalQuestions';
import { roundTotals } from './logic/stats';

function memory(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) };
}

const day = new Date(2026, 5, 15, 12);
const seed = { level: 2, answers: [rightAnswer('5', day), wrongAnswer('3', '4', day), rightAnswer('1', day)] };

describe('functional storage', () => {
  it('uses its own key, version 1 and no migrations yet', () => {
    expect(FUNCTIONAL_KEY).toBe('ear-training-intervalli:functional');
    expect(FUNCTIONAL_VERSION).toBe(1);
    expect(FUNCTIONAL_MIGRATIONS).toEqual({});
  });

  it('round-trips the data', () => {
    const storage = memory();
    const data = functionalData(seed);
    expect(saveFunctional(data, storage)).toBe(true);
    expect(JSON.parse(storage.map.get(FUNCTIONAL_KEY) ?? '')).toMatchObject({ version: 1, data: { level: 2 } });
    expect(loadFunctional(storage)).toEqual(data);
  });

  it('round-trips the sung rounds, an optional field of version 1 (no migration)', () => {
    const storage = memory();
    const data = functionalData({ ...seed, practice: 'sing', sung: [{ degree: '5', points: 3, date: day }, { degree: 'b3', mode: 'minor', points: 0, date: day }] });
    expect(data.sung?.recent).toHaveLength(2);
    saveFunctional(data, storage);
    expect(JSON.parse(storage.map.get(FUNCTIONAL_KEY) ?? '')).toMatchObject({ version: FUNCTIONAL_VERSION });
    expect(loadFunctional(storage)).toEqual(data);
  });

  it('round-trips the round results, an optional field of version 1 (no migration), and loads data saved without them untouched', () => {
    const storage = memory();
    const legacy = functionalData({ ...seed, rounds: false });
    expect(legacy).not.toHaveProperty('rounds');
    saveFunctional(legacy, storage);
    expect(loadFunctional(storage)).toEqual(legacy);

    const melody = recordRound(legacy, { question: fm(['1', '3']), entries: ['1', '5'], level: 1 }, day).data;
    const data = recordRound(melody, { question: fq('5'), entries: ['5'], level: 1 }, day).data;
    saveFunctional(data, storage);
    expect(JSON.parse(storage.map.get(FUNCTIONAL_KEY) ?? '')).toMatchObject({ version: FUNCTIONAL_VERSION });
    const loaded = loadFunctional(storage);
    expect(loaded).toEqual(data);
    expect(roundTotals(loaded.rounds)).toEqual({ right: 1, total: 2 });
  });

  it('starts empty without a key, without storage and on invalid JSON', () => {
    expect(loadFunctional(memory())).toEqual(emptyFunctionalData());
    expect(loadFunctional(null)).toEqual(emptyFunctionalData());
    const storage = memory();
    storage.map.set(FUNCTIONAL_KEY, '{not json');
    expect(loadFunctional(storage)).toEqual(emptyFunctionalData());
    storage.map.set(FUNCTIONAL_KEY, '[1]');
    expect(loadFunctional(storage)).toEqual(emptyFunctionalData());
  });

  it('repairs field by field: a broken level and broken entries leave the rest alone', () => {
    const storage = memory();
    const data = functionalData(seed);
    saveFunctional(data, storage);
    const stored = JSON.parse(storage.map.get(FUNCTIONAL_KEY) ?? '') as { data: { level: unknown; recent: unknown[] } };
    stored.data.level = 'high';
    stored.data.recent.push({ asked: 'x' });
    storage.map.set(FUNCTIONAL_KEY, JSON.stringify(stored));
    expect(loadFunctional(storage)).toEqual({ ...data, level: 1 });
  });

  it('ignores an unknown or future version', () => {
    const storage = memory();
    saveFunctional(functionalData(seed), storage);
    const stored = JSON.parse(storage.map.get(FUNCTIONAL_KEY) ?? '') as Record<string, unknown>;
    for (const version of [2, 99, 0, -1, 1.5, '1', null]) {
      storage.map.set(FUNCTIONAL_KEY, JSON.stringify({ ...stored, version }));
      expect(loadFunctional(storage)).toEqual(emptyFunctionalData());
    }
  });

  it('reports a failing save', () => {
    const full: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      },
    };
    expect(saveFunctional(functionalData(seed), full)).toBe(false);
    expect(saveFunctional(functionalData(seed), null)).toBe(false);
  });
});
