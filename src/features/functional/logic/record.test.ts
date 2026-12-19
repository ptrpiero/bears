import { describe, expect, it } from 'vitest';
import { dayKey } from '../../../shared/logic/days';
import { fc, fm, fq } from '../../../test/functionalQuestions';
import { adaptiveOf, emptyFunctionalData, RECENT_CAP, type FunctionalData } from './data';
import { isRoundRight, recordRound, type RoundOutcome } from './record';
import { dayResults, melodyNoteTotals, perChord, perDegree, roundTotals, totals } from './stats';

const when = new Date(2026, 11, 19, 12);
const record = (data: FunctionalData, outcome: RoundOutcome, date = when) => recordRound(data, outcome, date);

describe('recordRound: a degree round', () => {
  it('tallies the answer, logs it with its day, level and position, and counts one round', () => {
    const { data, right } = record(emptyFunctionalData(), { question: fq('5', { midi: 67 }), entries: ['3'], level: 4 });
    expect(right).toBe(false);
    expect(data.history[dayKey(when)]).toEqual({ major: { degree: { '5': { right: 0, total: 1 } } } });
    expect(data.recent).toEqual([{ mode: 'major', kind: 'degree', asked: '5', answered: '3', right: false, day: dayKey(when), level: 4, position: 'high' }]);
    expect(data.rounds?.[dayKey(when)]).toEqual({ major: { degree: { right: 0, total: 1 } } });
    expect(adaptiveOf(data, when).scores).not.toEqual({});
  });

  it('logs a note below the tonic as low, and no level on a custom set', () => {
    const { data } = record(emptyFunctionalData(), { question: fq('5', { midi: 55 }), entries: ['5'], level: undefined });
    expect(data.recent[0]).toMatchObject({ position: 'low' });
    expect(data.recent[0]).not.toHaveProperty('level');
  });

  it('caps the recent log, newest last, while every round is counted', () => {
    let data = emptyFunctionalData();
    for (let i = 0; i < RECENT_CAP + 5; i++) data = record(data, { question: fq('1'), entries: [i % 2 ? '1' : '2'], level: 1 }).data;
    expect(data.recent).toHaveLength(RECENT_CAP);
    expect(totals(data.history).total).toBe(RECENT_CAP + 5);
    expect(roundTotals(data.rounds).total).toBe(RECENT_CAP + 5);
  });
});

describe('recordRound: a melody round', () => {
  const question = fm(['3', '1']);

  it('records one answer per note and one round, right only when every note is', () => {
    const missed = record(emptyFunctionalData(), { question, entries: ['3', '5'], level: 2 });
    expect(missed.right).toBe(false);
    expect(missed.data.recent.map((e) => [e.asked, e.answered, e.right, e.level])).toEqual([['3', '3', true, 2], ['1', '5', false, 2]]);
    expect(totals(missed.data.history)).toEqual({ right: 1, total: 2 });
    expect(roundTotals(missed.data.rounds)).toEqual({ right: 0, total: 1 });
    expect(melodyNoteTotals(missed.data.history)).toEqual({ right: 1, total: 2 });

    const clean = record(missed.data, { question, entries: ['3', '1'], level: 2 });
    expect(clean.right).toBe(true);
    expect(roundTotals(clean.data.rounds)).toEqual({ right: 1, total: 2 });
  });

  it('feeds the notes to the adaptive data like single degrees', () => {
    const { data } = record(emptyFunctionalData(), { question, entries: ['3', '5'], level: 2 });
    expect(Object.keys(adaptiveOf(data, when).scores)).toHaveLength(2);
  });
});

describe('recordRound: a chord round', () => {
  it('goes to the history only, at the chord level it was asked at, and counts one round', () => {
    const start = record(emptyFunctionalData(), { question: fq('5'), entries: ['5'], level: 1 }).data;
    const { data, right } = record(start, { question: fc('4', { chordLevel: 3 }), entries: ['4'], level: 6 });
    expect(right).toBe(true);
    expect(data.recent).toEqual(start.recent);
    expect(data.adaptive).toEqual(start.adaptive);
    expect(perChord(data.history)).toBeDefined();
    expect(perDegree(data.history)['4']).toBeUndefined();
    expect(roundTotals(data.rounds)).toEqual({ right: 2, total: 2 });
  });
});

describe('recordRound: a round that is not finished', () => {
  it('records nothing and is not right', () => {
    const data = emptyFunctionalData();
    expect(record(data, { question: fq('5'), entries: [], level: 1 })).toEqual({ data, right: false });
    expect(record(data, { question: fm(['3', '1']), entries: ['3'], level: 1 })).toEqual({ data, right: false });
  });
});

describe('recordRound: the verdict and Stats agree (review #09)', () => {
  it('returns the same right that the day results read back, for every kind of round', () => {
    const rounds: RoundOutcome[] = [
      { question: fq('3'), entries: ['4'], level: 1 },
      { question: fq('5'), entries: ['5'], level: 1 },
      { question: fm(['3', '1']), entries: ['3', '5'], level: 1 },
      { question: fm(['3', '1']), entries: ['3', '1'], level: 1 },
      { question: fc('4'), entries: ['4'], level: 1 },
      { question: fc('4'), entries: ['5'], level: 1 },
    ];
    let data = emptyFunctionalData();
    let session = 0;
    for (const round of rounds) {
      const result = record(data, round);
      data = result.data;
      expect(result.right).toBe(isRoundRight(round));
      if (result.right) session++;
    }
    expect(dayResults(data.history, data.rounds)[dayKey(when)]).toEqual({ right: session, total: rounds.length });
  });
});
