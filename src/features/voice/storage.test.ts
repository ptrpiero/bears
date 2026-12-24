import { describe, expect, it } from 'vitest';
import type { StorageLike } from '../../core/storage/storage';
import { answerRange, emptyVoiceData, practisedOn } from './logic/data';
import { loadVoice, saveVoice, VOICE_KEY, VOICE_VERSION } from './storage';

function memory(text?: string): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>(text === undefined ? [] : [[VOICE_KEY, text]]);
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) };
}
const stored = (data: unknown, version: unknown = VOICE_VERSION) => JSON.stringify({ version, data });

describe('the Voice key', () => {
  it('is named like the other keys and starts unanswered', () => {
    expect(VOICE_KEY).toBe('ear-training-intervalli:voice');
    expect(loadVoice(memory())).toEqual({
      rangeAnswered: false, practiceDays: [], easyNote: null,
      hold: { level: 4, successDays: [], stayedOn: null }, arpeggio: { level: 'major', successDays: [], stayedOn: null },
    });
  });

  it('keeps the days practised, each once', () => {
    const storage = memory();
    const once = practisedOn(emptyVoiceData(), '2026-06-15');
    expect(practisedOn(once, '2026-06-15')).toBe(once);
    saveVoice(practisedOn(once, '2026-06-16'), storage);
    expect(loadVoice(storage).practiceDays).toEqual(['2026-06-15', '2026-06-16']);
  });

  it('reads data saved before there were practice days, and drops days that do not exist', () => {
    expect(loadVoice(memory(stored({ rangeAnswered: true })))).toEqual({ ...emptyVoiceData(), rangeAnswered: true });
    expect(loadVoice(memory(stored({ practiceDays: ['2026-06-15', '2026-02-30', 7, '2026-06-15'] }))).practiceDays).toEqual(['2026-06-15']);
    expect(loadVoice(memory(stored({ practiceDays: '2026-06-15' }))).practiceDays).toEqual([]);
  });

  it('keeps the easy note and the goal of Hold a note', () => {
    const storage = memory();
    const data = { ...emptyVoiceData(), easyNote: 57, hold: { level: 7 as const, successDays: ['2026-06-15'], stayedOn: '2026-06-14' } };
    saveVoice(data, storage);
    expect(loadVoice(storage)).toEqual(data);
  });

  it('keeps the level of Arpeggios, and starts data saved before there were levels at major', () => {
    const storage = memory();
    const data = { ...emptyVoiceData(), arpeggio: { level: 'minor' as const, successDays: [], stayedOn: '2026-06-14' } };
    saveVoice(data, storage);
    expect(loadVoice(storage)).toEqual(data);
    expect(loadVoice(memory(stored({ rangeAnswered: true }))).arpeggio).toEqual({ level: 'major', successDays: [], stayedOn: null });
    expect(loadVoice(memory(stored({ arpeggio: { level: 'blues', successDays: ['2026-06-15'] } }))).arpeggio.level).toBe('major');
  });

  it.each([57.5, '57', null, -1, 128])('reads the easy note %j as none chosen', (easyNote) => {
    expect(loadVoice(memory(stored({ easyNote }))).easyNote).toBeNull();
  });

  it('keeps the answer to the range question', () => {
    const storage = memory();
    expect(saveVoice(answerRange(emptyVoiceData()), storage)).toBe(true);
    expect(loadVoice(storage)).toEqual({ ...emptyVoiceData(), rangeAnswered: true });
  });

  it.each([
    ['invalid JSON', '{'],
    ['no object', '7'],
    ['no data', JSON.stringify({ version: VOICE_VERSION })],
    ['an invalid field', stored({ rangeAnswered: 'yes' })],
    ['a newer version', stored({ rangeAnswered: true }, VOICE_VERSION + 1)],
    ['an unknown version', stored({ rangeAnswered: true }, 'x')],
  ])('reads %s as empty data', (_, text) => {
    expect(loadVoice(memory(text))).toEqual(emptyVoiceData());
  });

  it('never overwrites a newer version, and reports the save as failed', () => {
    const newer = stored({ rangeAnswered: true, more: 1 }, VOICE_VERSION + 1);
    const storage = memory(newer);
    expect(saveVoice(answerRange(emptyVoiceData()), storage)).toBe(false);
    expect(storage.map.get(VOICE_KEY)).toBe(newer);
  });

  it('replaces what cannot be read', () => {
    const storage = memory('{');
    expect(saveVoice(answerRange(emptyVoiceData()), storage)).toBe(true);
    expect(loadVoice(storage).rangeAnswered).toBe(true);
  });

  it('reports a missing or full storage', () => {
    expect(saveVoice(emptyVoiceData(), null)).toBe(false);
    expect(saveVoice(emptyVoiceData(), { getItem: () => null, setItem: () => { throw new Error('full'); } })).toBe(false);
  });
});
