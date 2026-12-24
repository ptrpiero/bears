import { describe, expect, it } from 'vitest';
import type { StorageLike } from '../../core/storage/storage';
import { answerRange, emptyVoiceData } from './logic/data';
import { loadVoice, saveVoice, VOICE_KEY, VOICE_VERSION } from './storage';

function memory(text?: string): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>(text === undefined ? [] : [[VOICE_KEY, text]]);
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) };
}
const stored = (data: unknown, version: unknown = VOICE_VERSION) => JSON.stringify({ version, data });

describe('the Voice key', () => {
  it('is named like the other keys and starts unanswered', () => {
    expect(VOICE_KEY).toBe('ear-training-intervalli:voice');
    expect(loadVoice(memory())).toEqual({ rangeAnswered: false });
  });

  it('keeps the answer to the range question', () => {
    const storage = memory();
    expect(saveVoice(answerRange(emptyVoiceData()), storage)).toBe(true);
    expect(loadVoice(storage)).toEqual({ rangeAnswered: true });
  });

  it.each([
    ['invalid JSON', '{'],
    ['no object', '7'],
    ['no data', JSON.stringify({ version: VOICE_VERSION })],
    ['an invalid field', stored({ rangeAnswered: 'yes' })],
    ['a newer version', stored({ rangeAnswered: true }, VOICE_VERSION + 1)],
    ['an unknown version', stored({ rangeAnswered: true }, 'x')],
  ])('reads %s as empty data', (_, text) => {
    expect(loadVoice(memory(text))).toEqual({ rangeAnswered: false });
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
