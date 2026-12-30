import { describe, expect, it } from 'vitest';
import type { StorageLike } from '../../core/storage/storage';
import { answerRange, ARPEGGIO_LEVELS, emptyVoiceData, hasProgress, LEAP_LEVELS, practisedOn, resetProgress, type VoiceData } from './logic/data';
import { doneOn } from './logic/today';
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
      rangeAnswered: false, practiceDays: [], done: {}, easyNote: null,
      hold: { current: 4, successDays: [], stayedOn: null }, arpeggio: { current: 'major', successDays: [], stayedOn: null },
      leaps: { current: 'fourths', successDays: [], stayedOn: null },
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

  it('keeps the last day each part was done', () => {
    const storage = memory();
    const once = doneOn(emptyVoiceData(), 'hold', '2026-06-15');
    expect(doneOn(once, 'hold', '2026-06-15')).toBe(once);
    saveVoice(doneOn(once, 'hold', '2026-06-16'), storage);
    expect(loadVoice(storage).done).toEqual({ hold: '2026-06-16' });
  });

  it('keeps what was done before there was a Scale, and the day of Scale since', () => {
    const before = { warmUp: '2026-06-15', hold: '2026-06-15', arpeggio: '2026-06-14' };
    const old = loadVoice(memory(stored({ rangeAnswered: true, done: before })));
    expect(old.done).toEqual(before);
    const storage = memory();
    saveVoice(doneOn(old, 'scale', '2026-06-15'), storage);
    expect(loadVoice(storage).done).toEqual({ ...before, scale: '2026-06-15' });
  });

  /** As the version before Leaps wrote it, byte for byte. */
  const BEFORE_LEAPS = '{"version":1,"data":{"rangeAnswered":true,"practiceDays":["2026-06-14","2026-06-15"],"done":{"warmUp":"2026-06-15","hold":"2026-06-15","scale":"2026-06-14","arpeggio":"2026-06-15"},"easyNote":57,"hold":{"current":7,"successDays":["2026-06-15"],"stayedOn":"2026-06-14"},"arpeggio":{"current":"minorFirst","successDays":["2026-06-15"],"stayedOn":null}}}';

  it('keeps all that was saved before there were Leaps, which start at fourths', () => {
    const storage = memory(BEFORE_LEAPS);
    const old = loadVoice(storage);
    expect(old).toEqual({ ...(JSON.parse(BEFORE_LEAPS) as { data: object }).data, leaps: { current: 'fourths', successDays: [], stayedOn: null } });
    // Reading writes nothing, and the first save loses nothing.
    expect(storage.map.get(VOICE_KEY)).toBe(BEFORE_LEAPS);
    expect(saveVoice(doneOn(old, 'leaps', '2026-06-16'), storage)).toBe(true);
    expect(loadVoice(storage)).toEqual({ ...old, done: { ...old.done, leaps: '2026-06-16' } });
  });

  it('keeps the level of Leaps, and starts again at fourths from one it does not know', () => {
    for (const current of LEAP_LEVELS) {
      const leaps = { current, successDays: ['2026-06-15'], stayedOn: '2026-06-14' };
      expect(loadVoice(memory(stored({ leaps }))).leaps).toEqual(leaps);
    }
    for (const leaps of [undefined, null, 'fifths', { current: 'sixths', successDays: ['2026-06-15'] }]) {
      expect(loadVoice(memory(stored({ leaps }))).leaps).toEqual({ current: 'fourths', successDays: [], stayedOn: null });
    }
  });

  it.each([
    ['nothing', undefined],
    ['no object', '2026-06-15'],
    ['days that do not exist', { warmUp: '2026-02-30', hold: 7, piano: '2026-06-15' }],
  ])('reads %s as no part done', (_, done) => {
    expect(loadVoice(memory(stored({ done }))).done).toEqual({});
  });

  it('keeps the easy note and the goal of Hold a note', () => {
    const storage = memory();
    const data = { ...emptyVoiceData(), easyNote: 57, hold: { current: 7 as const, successDays: ['2026-06-15'], stayedOn: '2026-06-14' } };
    saveVoice(data, storage);
    expect(loadVoice(storage)).toEqual(data);
  });

  it('keeps the level of Arpeggios, and starts data saved before there were levels at major', () => {
    const storage = memory();
    const data = { ...emptyVoiceData(), arpeggio: { current: 'minor' as const, successDays: [], stayedOn: '2026-06-14' } };
    saveVoice(data, storage);
    expect(loadVoice(storage)).toEqual(data);
    expect(loadVoice(memory(stored({ rangeAnswered: true }))).arpeggio).toEqual({ current: 'major', successDays: [], stayedOn: null });
    expect(loadVoice(memory(stored({ arpeggio: { current: 'blues', successDays: ['2026-06-15'] } }))).arpeggio.current).toBe('major');
  });

  it('keeps every level there is, those of before in their place', () => {
    expect(ARPEGGIO_LEVELS.slice(0, 2)).toEqual(['major', 'minor']);
    for (const current of ARPEGGIO_LEVELS) {
      const arpeggio = { current, successDays: ['2026-06-15'], stayedOn: '2026-06-14' };
      expect(loadVoice(memory(stored({ arpeggio }))).arpeggio).toEqual(arpeggio);
    }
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

describe('the reset of the statistics', () => {
  const used: VoiceData = {
    rangeAnswered: true,
    practiceDays: ['2026-06-14', '2026-06-15'],
    done: { warmUp: '2026-06-15', hold: '2026-06-14', scale: '2026-06-15' },
    easyNote: 57,
    hold: { current: 7, successDays: ['2026-06-15'], stayedOn: '2026-06-14' },
    arpeggio: { current: 'minor', successDays: ['2026-06-14'], stayedOn: null },
    leaps: { current: 'fifths', successDays: ['2026-06-15'], stayedOn: '2026-06-14' },
  };

  it('clears every day and keeps what the player chose', () => {
    expect(resetProgress(used)).toEqual({
      ...emptyVoiceData(), rangeAnswered: true, easyNote: 57,
      hold: { current: 7, successDays: [], stayedOn: null }, arpeggio: { current: 'minor', successDays: [], stayedOn: null },
      leaps: { current: 'fifths', successDays: [], stayedOn: null },
    });
  });

  it('has nothing to clear in choices alone, and then changes nothing', () => {
    expect(hasProgress(used)).toBe(true);
    const chosen = resetProgress(used);
    expect(hasProgress(chosen)).toBe(false);
    expect(resetProgress(chosen)).toBe(chosen);
  });

  it('has something to clear after an ending without the voice', () => {
    expect(hasProgress(doneOn(emptyVoiceData(), 'warmUp', '2026-06-15'))).toBe(true);
  });
});
