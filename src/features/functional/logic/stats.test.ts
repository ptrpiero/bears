import { describe, expect, it } from 'vitest';
import { addDays, CHART_DAYS, dayKey } from '../../../shared/logic/days';
import { dailySeries, emptyHistory, perChord, perDegree, recordInHistory, sanitizeHistory, totals, type Answer, type FunctionalHistory } from './stats';

const TODAY = new Date(2026, 5, 15, 12);
const daysAgo = (n: number) => new Date(2026, 5, 15 - n, 12);
const answer = (asked: Answer['asked'], answered: Answer['asked']): Answer => ({
  mode: 'major',
  kind: 'degree',
  asked,
  answered,
});

function history(...entries: [Date, Answer][]): FunctionalHistory {
  return entries.reduce((h, [date, a]) => recordInHistory(h, a, date), emptyHistory());
}

describe('dailySeries', () => {
  it('has one entry per day, oldest first, ending today, with the empty days included', () => {
    const series = dailySeries(emptyHistory(), TODAY);
    expect(series).toHaveLength(CHART_DAYS);
    expect(series[CHART_DAYS - 1]!.key).toBe(dayKey(TODAY));
    expect(series[0]!.key).toBe(addDays(dayKey(TODAY), -(CHART_DAYS - 1)));
    expect(series.every((p) => p.attempts === 0 && p.points === 0)).toBe(true);
  });

  it('counts the right answers as points and every answer as an attempt, per day', () => {
    const h = history(
      [daysAgo(2), answer('1', '1')],
      [daysAgo(2), answer('3', '5')],
      [daysAgo(2), answer('4', '4')],
      [TODAY, answer('5', '5')],
    );
    const series = dailySeries(h, TODAY);
    expect(series.slice(-4).map((p) => [p.attempts, p.points])).toEqual([
      [0, 0],
      [3, 2],
      [0, 0],
      [1, 1],
    ]);
  });

  it('drops the days before the window', () => {
    const h = history([daysAgo(CHART_DAYS), answer('1', '1')]);
    expect(dailySeries(h, TODAY).every((p) => p.attempts === 0)).toBe(true);
    expect(dailySeries(h, TODAY, CHART_DAYS + 1)[0]!.attempts).toBe(1);
  });
});

describe('statistics per mode', () => {
  const minor = (asked: Answer['asked'], answered: Answer['asked']): Answer => ({ ...answer(asked, answered), mode: 'minor' });
  const mixed = history(
    [TODAY, answer('5', '5')],
    [TODAY, answer('5', '4')],
    [TODAY, minor('5', '5')],
    [TODAY, minor('b3', 'b3')],
    [TODAY, minor('b3', '2')],
    [daysAgo(1), minor('b6', 'b6')],
  );

  it('keeps the answers of each mode in its own bucket, the degrees written against major', () => {
    expect(perDegree(mixed, 'major')).toEqual({ '5': { right: 1, total: 2 } });
    expect(perDegree(mixed, 'minor')).toEqual({
      '5': { right: 1, total: 1 },
      b3: { right: 1, total: 2 },
      b6: { right: 1, total: 1 },
    });
  });

  it('sums the modes without one, and counts both in the totals and the chart', () => {
    expect(perDegree(mixed)['5']).toEqual({ right: 2, total: 3 });
    expect(totals(mixed)).toEqual({ right: 4, total: 6 });
    expect(dailySeries(mixed, TODAY).slice(-2).map((p) => [p.attempts, p.points])).toEqual([[1, 1], [5, 3]]);
  });

  it('reads phase 1 data, stored as major, without an unknown bucket', () => {
    const stored = sanitizeHistory({ '2026-06-15': { major: { degree: { '3': { right: 2, total: 3 } } } } });
    expect(perDegree(stored, 'major')).toEqual({ '3': { right: 2, total: 3 } });
    expect(perDegree(stored, 'minor')).toEqual({});
  });

  it('keeps a minor flat degree through the sanitizer', () => {
    const stored = sanitizeHistory(mixed);
    expect(perDegree(stored, 'minor').b3).toEqual({ right: 1, total: 2 });
  });
});

describe('chords (#143)', () => {
  it('keeps chord answers out of the degrees and tallies them per root and mode', () => {
    const day = new Date(2026, 5, 14, 12);
    const answers: Answer[] = [
      { mode: 'major', kind: 'degree', asked: '5', answered: '5' },
      { mode: 'major', kind: 'chord', asked: '5', answered: '5' },
      { mode: 'major', kind: 'chord', asked: '5', answered: '4' },
      { mode: 'minor', kind: 'chord', asked: 'b6', answered: 'b6' },
    ];
    const history = answers.reduce((h, a) => recordInHistory(h, a, day), emptyHistory());
    expect(totals(history)).toEqual({ right: 3, total: 4 });
    expect(perDegree(history)).toEqual({ '5': { right: 1, total: 1 } });
    expect(perChord(history, 'major')).toEqual({ '5': { right: 1, total: 2 } });
    expect(perChord(history, 'minor')).toEqual({ b6: { right: 1, total: 1 } });
    expect(sanitizeHistory(JSON.parse(JSON.stringify(history)))).toEqual(history);
  });
});
