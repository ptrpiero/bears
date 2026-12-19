import { describe, expect, it } from 'vitest';
import { dayKey } from '../../../shared/logic/days';
import {
  DEFAULT_LEVEL,
  MAX_LEVEL,
  RECENT_CAP,
  emptyFunctionalData,
  functionalPracticeDays,
  hasProgress,
  isFunctionalLevelNumber,
  recordAnswer,
  recordPrompt,
  recordSung,
  resetProgress,
  sanitizeFunctionalData,
  practiceOf,
  setChord,
  setCustom,
  setLevel,
  setMelody,
  setPractice,
} from './data';
import { scoreOf } from './adaptive';
import { bestDay, dayPoints, perChord, perDegree, practiceDays, promptTotals, totals, type Answer } from './stats';
import { levelUpFor } from './mastery';

const day1 = new Date(2026, 5, 14, 12);
const day2 = new Date(2026, 5, 15, 12);
const right = (asked: Answer['asked']): Answer => ({ mode: 'major', kind: 'degree', asked, answered: asked });
const wrong = (asked: Answer['asked'], answered: Answer['asked']): Answer => ({
  mode: 'major',
  kind: 'degree',
  asked,
  answered,
});

describe('recordAnswer', () => {
  it('tallies per day, mode, kind and degree asked, and logs the answer', () => {
    let data = emptyFunctionalData();
    data = recordAnswer(data, right('5'), day1);
    data = recordAnswer(data, wrong('5', '3'), day1);
    expect(data.history[dayKey(day1)]).toEqual({ major: { degree: { '5': { right: 1, total: 2 } } } });
    expect(data.recent).toEqual([
      { mode: 'major', kind: 'degree', asked: '5', answered: '5', right: true, day: dayKey(day1) },
      { mode: 'major', kind: 'degree', asked: '5', answered: '3', right: false, day: dayKey(day1) },
    ]);
  });

  it('caps the recent log, newest last', () => {
    let data = emptyFunctionalData();
    for (let i = 0; i < RECENT_CAP + 5; i++) data = recordAnswer(data, i % 2 ? right('1') : wrong('1', '2'), day1);
    expect(data.recent).toHaveLength(RECENT_CAP);
    expect(totals(data.history).total).toBe(RECENT_CAP + 5);
    expect(data.recent.at(-1)?.right).toBe(((RECENT_CAP + 4) % 2) === 1);
  });
});

describe('stats helpers', () => {
  const data = [right('1'), right('5'), wrong('5', '4')].reduce((d, a) => recordAnswer(d, a, day1), emptyFunctionalData());
  const two = [right('3'), right('3'), wrong('7', '1')].reduce((d, a) => recordAnswer(d, a, day2), data);

  it('totals, per degree, practice days, day points', () => {
    expect(totals(two.history)).toEqual({ right: 4, total: 6 });
    expect(perDegree(two.history)['5']).toEqual({ right: 1, total: 2 });
    expect(perDegree(two.history)['2']).toBeUndefined();
    expect(practiceDays(two.history).sort()).toEqual([dayKey(day1), dayKey(day2)]);
    expect(functionalPracticeDays(two)).toHaveLength(2);
    expect(dayPoints(two.history, day2)).toBe(2);
  });

  it('best day is the one with most right answers, the earliest on a tie', () => {
    expect(bestDay(two.history)).toEqual({ key: dayKey(day1), points: 2 });
    expect(bestDay(emptyFunctionalData().history)).toBeNull();
    expect(bestDay(recordAnswer(emptyFunctionalData(), wrong('1', '2'), day1).history)).toBeNull();
  });
});

describe('resetProgress', () => {
  it('clears history and the recent log and keeps the chosen level', () => {
    const data = recordAnswer(setLevel(emptyFunctionalData(), 3), right('5'), day1);
    expect(hasProgress(data)).toBe(true);
    const reset = resetProgress(data);
    expect(reset).toEqual({ level: 3, history: {}, recent: [] });
    expect(hasProgress(reset)).toBe(false);
  });
});

describe('level', () => {
  it('accepts integers 1..max only', () => {
    expect(isFunctionalLevelNumber(1)).toBe(true);
    expect(isFunctionalLevelNumber(MAX_LEVEL)).toBe(true);
    for (const bad of [0, MAX_LEVEL + 1, 1.5, '2', null, NaN]) expect(isFunctionalLevelNumber(bad)).toBe(false);
    expect(setLevel(emptyFunctionalData(), 99).level).toBe(DEFAULT_LEVEL);
    const data = setLevel(emptyFunctionalData(), 2);
    expect(setLevel(data, 2)).toBe(data);
  });
});

describe('sanitizeFunctionalData', () => {
  const good = recordAnswer(setLevel(emptyFunctionalData(), 2), right('5'), day1);

  it('keeps valid data as it is', () => {
    expect(sanitizeFunctionalData(JSON.parse(JSON.stringify(good)))).toEqual(good);
  });

  it('falls back to empty data for anything that is not an object', () => {
    for (const raw of [null, undefined, 7, 'x', [], true]) expect(sanitizeFunctionalData(raw)).toEqual(emptyFunctionalData());
  });

  it('repairs the level without touching the history', () => {
    const out = sanitizeFunctionalData({ ...good, level: 42 });
    expect(out.level).toBe(DEFAULT_LEVEL);
    expect(out.history).toEqual(good.history);
    expect(out.recent).toEqual(good.recent);
  });

  it('drops invalid history entries one by one', () => {
    const key = dayKey(day1);
    const out = sanitizeFunctionalData({
      level: 2,
      history: {
        [key]: {
          major: {
            degree: { '5': { right: 1, total: 2 }, '9': { right: 1, total: 1 }, '3': { right: 3, total: 2 }, '4': 'x', '6': { right: -1, total: 1 } },
            melody: 'nope',
            tune: { '1': { right: 1, total: 1 } },
          },
          dorian: { degree: { '1': { right: 1, total: 1 } } },
        },
        '2026-02-30': { major: { degree: { '1': { right: 1, total: 1 } } } },
        garbage: 3,
      },
      recent: [],
    });
    expect(out.level).toBe(2);
    expect(out.history).toEqual({ [key]: { major: { degree: { '5': { right: 1, total: 2 } } } } });
  });

  it('keeps a valid level on a recent entry and drops an invalid one without dropping the entry', () => {
    const entry = { mode: 'major', kind: 'degree', asked: '1', answered: '1' };
    const out = sanitizeFunctionalData({
      recent: [{ ...entry, level: 2 }, { ...entry, level: 0 }, { ...entry, level: MAX_LEVEL + 1 }, { ...entry, level: '2' }, entry],
    });
    expect(out.recent.map((r) => r.level)).toEqual([2, undefined, undefined, undefined, undefined]);
    expect(out.recent.every((r) => !('level' in r) || r.level === 2)).toBe(true);
  });

  it('keeps a valid position on a recent entry and drops an invalid one without dropping the entry', () => {
    const entry = { mode: 'major', kind: 'degree', asked: '1', answered: '1' };
    const out = sanitizeFunctionalData({
      recent: [{ ...entry, position: 'low' }, { ...entry, position: 'high' }, { ...entry, position: 'middle' }, { ...entry, position: 3 }, entry],
    });
    expect(out.recent.map((r) => r.position)).toEqual(['low', 'high', undefined, undefined, undefined]);
    expect(out.recent.every((r) => !('position' in r) || r.position === 'low' || r.position === 'high')).toBe(true);
  });

  it('logs the position of the question note of an answer', () => {
    expect(recordAnswer(emptyFunctionalData(), right('5'), day1, 4, 'low').recent[0]).toMatchObject({ level: 4, position: 'low' });
    expect('position' in (recordAnswer(emptyFunctionalData(), right('5'), day1, 4).recent[0] ?? {})).toBe(false);
  });

  it('logs the level an answer was given at', () => {
    const data = recordAnswer(emptyFunctionalData(), right('5'), day1, 2);
    expect(data.recent[0]?.level).toBe(2);
    expect('level' in (recordAnswer(emptyFunctionalData(), right('5'), day1).recent[0] ?? {})).toBe(false);
  });

  it('drops invalid recent entries one by one, keeps the newest within the cap', () => {
    const entry = (i: number) => ({ mode: 'major', kind: 'degree', asked: '1', answered: '2', right: i % 2 === 0 });
    const out = sanitizeFunctionalData({
      level: 1,
      history: 'broken',
      recent: [
        { ...entry(0), asked: 'x' },
        { ...entry(0), mode: 'lydian' },
        { ...entry(0), kind: 'rhythm' },
        null,
        { ...entry(0), day: '2026-02-30' },
        { ...entry(1), day: '2026-06-14' },
      ],
    });
    expect(out.history).toEqual({});
    // `right` is recomputed from asked and answered, not read from storage.
    expect(out.recent.every((r) => r.right === (r.asked === r.answered))).toBe(true);
    expect(out.recent).toEqual([
      { mode: 'major', kind: 'degree', asked: '1', answered: '2', right: false },
      { mode: 'major', kind: 'degree', asked: '1', answered: '2', right: false, day: '2026-06-14' },
    ]);
    const flipped = sanitizeFunctionalData({ recent: [{ ...entry(0), answered: '1', right: false }, { ...entry(0), right: true }] });
    expect(flipped.recent.map((r) => r.right)).toEqual([true, false]);
    const many = Array.from({ length: RECENT_CAP + 10 }, (_, i) => entry(i));
    expect(sanitizeFunctionalData({ recent: many }).recent).toHaveLength(RECENT_CAP);
  });
});

describe('practice', () => {
  it('defaults to choose, changes only when it differs, and is kept by the reset', () => {
    const empty = emptyFunctionalData();
    expect(practiceOf(empty)).toBe('choose');
    expect(setPractice(empty, 'choose')).toBe(empty);
    const sung = setPractice(recordAnswer(empty, right('5'), day1), 'sing');
    expect(practiceOf(sung)).toBe('sing');
    expect(resetProgress(sung)).toEqual({ ...emptyFunctionalData(), practice: 'sing' });
  });

  it('is sanitized: an unknown practice is dropped, the rest kept', () => {
    const data = recordAnswer(emptyFunctionalData(), right('3'), day1);
    expect(sanitizeFunctionalData({ ...data, practice: 'sing' }).practice).toBe('sing');
    const invalid = sanitizeFunctionalData({ ...data, practice: 'hum' });
    expect(invalid).not.toHaveProperty('practice');
    expect(invalid.recent).toHaveLength(1);
  });
});


describe('melody', () => {
  it('is absent by default, set and cleared only when it changes, and kept by the reset', () => {
    const empty = emptyFunctionalData();
    expect(setMelody(empty, null)).toBe(empty);
    const m2 = setMelody(recordAnswer(empty, right('5'), day1), 2);
    expect(m2.melody).toBe(2);
    expect(setMelody(m2, 2)).toBe(m2);
    expect(setMelody(m2, 4)).toBe(m2);
    expect(setMelody(m2, null)).not.toHaveProperty('melody');
    expect(resetProgress(m2)).toEqual({ ...emptyFunctionalData(), melody: 2 });
  });

  it('is sanitized: an invalid melody level is dropped, the rest kept', () => {
    const data = recordAnswer(emptyFunctionalData(), right('3'), day1);
    expect(sanitizeFunctionalData({ ...data, melody: 3 }).melody).toBe(3);
    for (const melody of [0, 4, 1.5, '2']) {
      const invalid = sanitizeFunctionalData({ ...data, melody });
      expect(invalid).not.toHaveProperty('melody');
      expect(invalid.recent).toHaveLength(1);
    }
  });

  it('records a melody note under its own kind, and the adaptive data learns from it as from a single degree', () => {
    const note: Answer = { mode: 'major', kind: 'melody', asked: '4', answered: '3' };
    const data = recordAnswer(emptyFunctionalData(), note, day1, 3, 'high');
    expect(data.history[dayKey(day1)]).toEqual({ major: { melody: { '4': { right: 0, total: 1 } } } });
    expect(data.recent).toEqual([{ ...note, right: false, day: dayKey(day1), level: 3, position: 'high' }]);
    const single = recordAnswer(emptyFunctionalData(), { ...note, kind: 'degree' }, day1);
    expect(data.adaptive && scoreOf(data.adaptive, 'major', '4')).toBe(single.adaptive && scoreOf(single.adaptive, 'major', '4'));
  });

  it('melody notes are listening answers, never sung rounds; the reset clears both and keeps the melody level', () => {
    const sungFirst = recordSung(setMelody(emptyFunctionalData(), 3), { mode: 'major', degree: '5', points: 2 }, day1, 1);
    const data = recordAnswer(sungFirst, { mode: 'major', kind: 'melody', asked: '4', answered: '4' }, day1, 1, 'high');
    expect(data.sung).toEqual(sungFirst.sung);
    expect(data.recent).toHaveLength(1);
    expect(resetProgress(data)).toEqual({ ...emptyFunctionalData(), melody: 3 });
  });
});

describe('sung rounds', () => {
  const sung = (data = emptyFunctionalData()) => recordSung(data, { mode: 'major', degree: '5', points: 2 }, day2, 1);

  it('are stored apart from the answers, absent until the first one', () => {
    expect(emptyFunctionalData()).not.toHaveProperty('sung');
    const data = sung(recordAnswer(emptyFunctionalData(), right('3'), day1));
    expect(data.recent).toHaveLength(1);
    expect(data.sung?.recent).toEqual([{ mode: 'major', degree: '5', points: 2, day: dayKey(day2), level: 1 }]);
    expect(totals(data.history)).toEqual({ right: 1, total: 1 });
  });

  it('count for the streak and the reset, which clears them and keeps level and practice', () => {
    const data = sung(setPractice(setLevel(emptyFunctionalData(), 2), 'sing'));
    expect(hasProgress(data)).toBe(true);
    expect(functionalPracticeDays(data)).toEqual([dayKey(day2)]);
    expect(functionalPracticeDays(recordAnswer(data, right('3'), day2))).toEqual([dayKey(day2)]);
    expect(functionalPracticeDays(recordAnswer(data, right('3'), day1)).sort()).toEqual([dayKey(day1), dayKey(day2)]);
    expect(resetProgress(data)).toEqual({ level: 2, history: {}, recent: [], practice: 'sing' });
  });

  it('are sanitized on load: kept when valid, the field dropped when it is not an object, older data without it unchanged', () => {
    const data = sung(recordAnswer(emptyFunctionalData(), right('3'), day1));
    expect(sanitizeFunctionalData(JSON.parse(JSON.stringify(data)))).toEqual(data);
    const broken = sanitizeFunctionalData({ ...data, sung: 'many' });
    expect(broken).not.toHaveProperty('sung');
    expect(broken.recent).toHaveLength(1);
    const older = recordAnswer(emptyFunctionalData(), right('3'), day1);
    expect(sanitizeFunctionalData(JSON.parse(JSON.stringify(older)))).toEqual(older);
  });
});

describe('chord level (#143)', () => {
  it('is absent by default, set and kept by the reset, and never stored with a melody level', () => {
    const empty = emptyFunctionalData();
    const c2 = setChord(setMelody(recordAnswer(empty, right('5'), day1), 2), 2);
    expect(c2.chord).toBe(2);
    expect(c2).not.toHaveProperty('melody');
    expect(setChord(c2, 2)).toBe(c2);
    expect(setChord(c2, 6)).toBe(c2);
    expect(resetProgress(c2)).toEqual({ ...emptyFunctionalData(), chord: 2 });
    // Back to single degrees or to a melody level: the chords go.
    expect(setMelody(c2, null)).not.toHaveProperty('chord');
    expect(setMelody(c2, 1)).toMatchObject({ melody: 1 });
    expect(setMelody(c2, 1)).not.toHaveProperty('chord');
  });

  it('is sanitized: an invalid chord level is dropped, and with both stored the chords win', () => {
    const data = recordAnswer(emptyFunctionalData(), right('3'), day1);
    expect(sanitizeFunctionalData({ ...data, chord: 5 }).chord).toBe(5);
    for (const chord of [0, 6, 2.5, '2']) expect(sanitizeFunctionalData({ ...data, chord })).not.toHaveProperty('chord');
    const both = sanitizeFunctionalData({ ...data, chord: 1, melody: 2 });
    expect(both.chord).toBe(1);
    expect(both).not.toHaveProperty('melody');
  });

  it('records a chord in the history only: counted in the totals and per chord, never in the recent log nor the adaptive data', () => {
    const chord: Answer = { mode: 'major', kind: 'chord', asked: '5', answered: '4' };
    const degree = recordAnswer(emptyFunctionalData(), right('5'), day1);
    const data = recordAnswer(degree, chord, day1, 2);
    expect(totals(data.history)).toEqual({ right: 1, total: 2 });
    expect(perDegree(data.history)).toEqual({ '5': { right: 1, total: 1 } });
    expect(perChord(data.history)).toEqual({ '5': { right: 0, total: 1 } });
    expect(data.recent).toEqual(degree.recent);
    expect(data.adaptive).toEqual(degree.adaptive);
    expect(functionalPracticeDays(recordAnswer(emptyFunctionalData(), chord, day2, 1))).toEqual([dayKey(day2)]);
    expect(hasProgress(recordAnswer(emptyFunctionalData(), chord, day2, 1))).toBe(true);
  });

  it('leaves the degree stint intact after RECENT_CAP chord answers (no eviction)', () => {
    const degrees = Array.from({ length: 30 }, (_, i) => right((['1', '3', '5'] as const)[i % 3] ?? '1'));
    const withDegrees = degrees.reduce((d, a) => recordAnswer(d, a, day1, 1, 'high'), emptyFunctionalData());
    const chord: Answer = { mode: 'major', kind: 'chord', asked: '5', answered: '5' };
    const after = Array.from({ length: RECENT_CAP }, () => chord).reduce((d, a) => recordAnswer(d, a, day1, 1), withDegrees);
    expect(after.recent).toEqual(withDegrees.recent);
    expect(levelUpFor(after.recent, 1)).toBe(levelUpFor(withDegrees.recent, 1));
    expect(levelUpFor(after.recent, 1)).toBe(2);
  });
});

describe('custom degree set (#139, decision D33)', () => {
  it('is absent by default; setCustom stores it in pitch order as the level asked, and the same set again changes nothing', () => {
    const empty = emptyFunctionalData();
    expect(empty).not.toHaveProperty('custom');
    const set = setCustom(empty, ['5', '1', 'b3']);
    expect(set.custom).toEqual({ degrees: ['1', 'b3', '5'], active: true });
    expect(set.level).toBe(DEFAULT_LEVEL);
    expect(setCustom(set, ['1', 'b3', '5'])).toBe(set);
    expect(setCustom(set, ['1', '5']).custom?.degrees).toEqual(['1', '5']);
  });

  it('ignores a set below the minimum', () => {
    const empty = emptyFunctionalData();
    expect(setCustom(empty, ['1'])).toBe(empty);
    expect(setCustom(empty, [])).toBe(empty);
  });

  it('is switched off by a numbered level, even the same one, keeping its degrees', () => {
    const set = setCustom(emptyFunctionalData(), ['1', '3', '5']);
    const off = setLevel(set, set.level);
    expect(off).not.toBe(set);
    expect(off.custom).toEqual({ degrees: ['1', '3', '5'], active: false });
    expect(setLevel(off, off.level)).toBe(off);
    expect(setLevel(set, 4)).toMatchObject({ level: 4, custom: { active: false } });
    // Chosen again, it is back on with the same degrees.
    expect(setCustom(off, ['1', '3', '5']).custom?.active).toBe(true);
  });

  it('is kept by the statistics reset, and logs its answers without a level', () => {
    const set = recordAnswer(setCustom(emptyFunctionalData(), ['1', '3', '5']), right('3'), day1, undefined);
    expect(set.recent[0]).not.toHaveProperty('level');
    expect(resetProgress(set)).toEqual({ ...emptyFunctionalData(), custom: { degrees: ['1', '3', '5'], active: true } });
  });

  it('is sanitized: ids are validated and ordered, a set below the minimum is dropped, active is a strict boolean', () => {
    const base = emptyFunctionalData();
    expect(sanitizeFunctionalData({ ...base, custom: { degrees: ['5', 'x', '1', '1'], active: true } }).custom).toEqual({ degrees: ['1', '5'], active: true });
    expect(sanitizeFunctionalData({ ...base, custom: { degrees: ['1', '5'], active: 'yes' } }).custom?.active).toBe(false);
    for (const custom of [{ degrees: ['1'], active: true }, { degrees: 'ab' }, { active: true }, 'x', null, 3]) {
      expect(sanitizeFunctionalData({ ...base, custom })).not.toHaveProperty('custom');
    }
  });

  it('records a sung round without a level when it has none', () => {
    const data = recordSung(setCustom(emptyFunctionalData(), ['1', '5']), { mode: 'major', degree: '5', points: 3 }, day1, undefined);
    expect(data.sung?.recent[0]).not.toHaveProperty('level');
  });
});

describe('prompts (review #09: one result per prompt, next to the one per note)', () => {
  const when = new Date(2026, 11, 19, 12);

  // One missed degree, a melody of two notes with one right, one chord right: three prompts, four answers.
  function reviewRun() {
    let data = emptyFunctionalData();
    data = recordAnswer(data, { mode: 'major', kind: 'degree', asked: '3', answered: '4' }, when, 1);
    data = recordPrompt(data, { mode: 'major', kind: 'degree', right: false }, when);
    data = recordAnswer(data, { mode: 'major', kind: 'melody', asked: '3', answered: '3' }, when, 1);
    data = recordAnswer(data, { mode: 'major', kind: 'melody', asked: '1', answered: '5' }, when, 1);
    data = recordPrompt(data, { mode: 'major', kind: 'melody', right: false }, when);
    data = recordAnswer(data, { mode: 'major', kind: 'chord', asked: '4', answered: '4' }, when, 1);
    data = recordPrompt(data, { mode: 'major', kind: 'chord', right: true }, when);
    return data;
  }

  it('counts a melody once, right only when every note is, while the per-note history keeps its four answers', () => {
    const data = reviewRun();
    expect(promptTotals(data.prompts)).toEqual({ right: 1, total: 3 });
    expect(totals(data.history)).toEqual({ right: 2, total: 4 });
  });

  it('has no prompts for data recorded before they existed, and the statistics reset clears them', () => {
    const legacy = recordAnswer(emptyFunctionalData(), { mode: 'major', kind: 'degree', asked: '3', answered: '3' }, when, 1);
    expect(legacy).not.toHaveProperty('prompts');
    expect(promptTotals(legacy.prompts)).toEqual({ right: 0, total: 0 });
    expect(resetProgress(reviewRun())).not.toHaveProperty('prompts');
  });

  it('survives a save and reload, and is repaired field by field when stored damaged', () => {
    const data = reviewRun();
    expect(sanitizeFunctionalData(JSON.parse(JSON.stringify(data))).prompts).toEqual(data.prompts);

    const key = dayKey(when);
    const damaged = {
      ...data,
      prompts: {
        [key]: {
          major: { melody: { right: 1, total: 2 }, chord: { right: 3, total: 2 }, degree: 'x', bogus: { right: 1, total: 1 } },
          dorian: { degree: { right: 1, total: 1 } },
        },
        'not-a-day': { major: { degree: { right: 1, total: 1 } } },
      },
    };
    expect(sanitizeFunctionalData(damaged).prompts).toEqual({ [key]: { major: { melody: { right: 1, total: 2 } } } });
    for (const prompts of [null, 3, 'x', [], {}, { [key]: 4 }]) {
      expect(sanitizeFunctionalData({ ...data, prompts })).not.toHaveProperty('prompts');
    }
  });
});
