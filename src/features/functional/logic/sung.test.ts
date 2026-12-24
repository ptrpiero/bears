import { describe, expect, it } from 'vitest';
import { CHART_DAYS, dayKey } from '../../../shared/logic/days';
import { MAX_POINTS } from '../../../core/singing/logic/points';
import { isFunctionalLevelNumber } from './data';
import { currentStint } from './mastery';
import {
  emptySung,
  recordSungRound,
  sanitizeSung,
  SUNG_RECENT_CAP,
  sungBestDay,
  sungDailySeries,
  sungDayPoints,
  sungDays,
  sungPerDegree,
  sungTotals,
  type SungResult,
} from './sung';

const day1 = new Date(2026, 5, 14, 12);
const day2 = new Date(2026, 5, 15, 12);
const round = (degree: SungResult['degree'], points: SungResult['points'], mode: SungResult['mode'] = 'major'): SungResult => ({ mode, degree, points });

function sample() {
  let sung = emptySung();
  sung = recordSungRound(sung, round('5', 3), day1, 1);
  sung = recordSungRound(sung, round('5', 0), day1, 1);
  sung = recordSungRound(sung, round('3', 2), day2, 2);
  sung = recordSungRound(sung, round('b3', 1, 'minor'), day2, 5);
  return sung;
}

describe('recordSungRound', () => {
  it('tallies rounds and stars per day, mode and degree, and logs the round with its day and level', () => {
    const sung = sample();
    expect(sung.history[dayKey(day1)]).toEqual({ major: { '5': { rounds: 2, points: 3 } } });
    expect(sung.history[dayKey(day2)]).toEqual({ major: { '3': { rounds: 1, points: 2 } }, minor: { b3: { rounds: 1, points: 1 } } });
    expect(sung.recent).toEqual([
      { mode: 'major', degree: '5', points: 3, day: dayKey(day1), level: 1 },
      { mode: 'major', degree: '5', points: 0, day: dayKey(day1), level: 1 },
      { mode: 'major', degree: '3', points: 2, day: dayKey(day2), level: 2 },
      { mode: 'minor', degree: 'b3', points: 1, day: dayKey(day2), level: 5 },
    ]);
  });

  it('keeps the newest SUNG_RECENT_CAP rounds', () => {
    let sung = emptySung();
    for (let i = 0; i <= SUNG_RECENT_CAP; i++) sung = recordSungRound(sung, round(i === 0 ? '1' : '5', 3), day1, 1);
    expect(sung.recent).toHaveLength(SUNG_RECENT_CAP);
    expect(sung.recent.every((e) => e.degree === '5')).toBe(true);
    expect(sung.history[dayKey(day1)]?.major?.['1']).toEqual({ rounds: 1, points: 3 });
  });
});

describe('sung statistics', () => {
  it('totals, per degree per mode, days, best day and the day series', () => {
    const { history } = sample();
    expect(sungTotals(history)).toEqual({ rounds: 4, points: 6 });
    expect(sungPerDegree(history, 'major')).toEqual({ '5': { rounds: 2, points: 3 }, '3': { rounds: 1, points: 2 } });
    expect(sungPerDegree(history, 'minor')).toEqual({ b3: { rounds: 1, points: 1 } });
    expect(sungDays(history).sort()).toEqual([dayKey(day1), dayKey(day2)]);
    // A tie: the earliest day keeps the record.
    expect(sungBestDay(history)).toEqual({ key: dayKey(day1), points: 3 });
    expect(sungDayPoints(history, day2)).toBe(3);
    const series = sungDailySeries(history, day2);
    expect(series).toHaveLength(CHART_DAYS);
    expect(series.at(-1)).toEqual({ key: dayKey(day2), attempts: 2, points: 3 });
    expect(series.at(-2)).toEqual({ key: dayKey(day1), attempts: 2, points: 3 });
    expect(series.at(-3)?.attempts).toBe(0);
  });

  it('is empty without rounds; a day of 0-star rounds counts as practised but sets no record', () => {
    expect(sungTotals({})).toEqual({ rounds: 0, points: 0 });
    expect(sungBestDay({})).toBeNull();
    const { history } = recordSungRound(emptySung(), round('1', 0), day1, 1);
    expect(sungDays(history)).toEqual([dayKey(day1)]);
    expect(sungBestDay(history)).toBeNull();
  });
});

describe('sanitizeSung', () => {
  it('round-trips valid data and is undefined for anything but an object', () => {
    const sung = sample();
    expect(sanitizeSung(JSON.parse(JSON.stringify(sung)), isFunctionalLevelNumber)).toEqual(sung);
    for (const raw of [undefined, null, 3, 'x', []]) expect(sanitizeSung(raw, isFunctionalLevelNumber)).toBeUndefined();
    expect(sanitizeSung({}, isFunctionalLevelNumber)).toEqual(emptySung());
  });

  it('drops invalid days, modes, degrees, tallies and log entries one by one', () => {
    const key = dayKey(day1);
    const raw = {
      history: {
        [key]: {
          major: { '5': { rounds: 2, points: 5 }, '3': { rounds: 1, points: MAX_POINTS + 1 }, '4': { rounds: 0, points: 0 }, x: { rounds: 1, points: 1 } },
          lydian: { '1': { rounds: 1, points: 1 } },
        },
        'not-a-day': { major: { '1': { rounds: 1, points: 1 } } },
      },
      recent: [
        { mode: 'major', degree: '5', points: 3, day: key, level: 1 },
        { mode: 'major', degree: '5', points: 4 },
        { mode: 'major', degree: '5', points: 1.5 },
        { mode: 'major', degree: 'x', points: 1 },
        { mode: 'dorian', degree: '5', points: 1 },
        { mode: 'major', degree: '2', points: 0, day: 'yesterday', level: 99 },
        'junk',
      ],
    };
    expect(sanitizeSung(raw, isFunctionalLevelNumber)).toEqual({
      history: { [key]: { major: { '5': { rounds: 2, points: 5 } } } },
      recent: [
        // Dropped entries follow it, so it joins no stint.
        { mode: 'major', degree: '5', points: 3, day: key },
        { mode: 'major', degree: '2', points: 0 },
      ],
    });
  });

  it('breaks the stint at a dropped entry: the ones before it lose their level', () => {
    const at1 = (degree: string) => ({ mode: 'major', degree, points: 3, level: 1 });
    const sung = sanitizeSung({ history: {}, recent: [at1('1'), at1('3'), { mode: 'major', degree: 'x', points: 3, level: 2 }, at1('5'), at1('1')] }, isFunctionalLevelNumber);
    expect(sung?.recent.map((e) => e.level)).toEqual([undefined, undefined, 1, 1]);
    expect(currentStint(sung?.recent ?? [], 1).map((e) => e.degree)).toEqual(['5', '1']);
  });
});
