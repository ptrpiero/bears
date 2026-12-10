import { describe, expect, it } from 'vitest';
import { addDays, CHART_DAYS, dayKey } from '../../logic/days';
import { dailySeries, emptyHistory, recordInHistory, type Answer, type FunctionalHistory } from './stats';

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
