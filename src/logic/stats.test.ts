import { describe, expect, it } from 'vitest';
import {
  addDays,
  bestStreak,
  cumulativeCorrect,
  currentStreak,
  dailySeries,
  dayKey,
  emptyHistory,
  intervalTotals,
  isEmptyHistory,
  practiceTotals,
  recordAttempt,
  sanitizeHistory,
  type StatsHistory,
} from './stats';

const at = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y!, m! - 1, d!, 15);
};

function withDays(keys: string[]): StatsHistory {
  return keys.reduce(
    (h, key) => recordAttempt(h, { practice: 'choose', intervalId: 'P5', correct: true, date: at(key) }),
    emptyHistory(),
  );
}

describe('stats', () => {
  it('calcola chiavi di data locali e somma giorni', () => {
    expect(dayKey(at('2026-03-09'))).toBe('2026-03-09');
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30'); // cambio d'ora in Europa
  });

  it('registra tentativi per giorno, esercizio e intervallo', () => {
    let h = emptyHistory();
    h = recordAttempt(h, { practice: 'choose', intervalId: 'M3', correct: true, date: at('2026-12-01') });
    h = recordAttempt(h, { practice: 'choose', intervalId: 'M3', correct: false, date: at('2026-12-01') });
    h = recordAttempt(h, { practice: 'sing', intervalId: 'P5', correct: true, date: at('2026-12-01') });
    expect(h.days['2026-12-01']).toEqual({ choose: { M3: [2, 1] }, sing: { P5: [1, 1] } });
    expect(practiceTotals(h, 'choose')).toEqual({ attempts: 2, correct: 1 });
    expect(practiceTotals(h, 'sing')).toEqual({ attempts: 1, correct: 1 });
  });

  it('non modifica lo storico di partenza', () => {
    const h = emptyHistory();
    recordAttempt(h, { practice: 'choose', intervalId: 'M3', correct: true, date: at('2026-12-01') });
    expect(h).toEqual(emptyHistory());
    expect(isEmptyHistory(h)).toBe(true);
  });

  it('serie corrente: include oggi, oppure resta valida fino a ieri', () => {
    const h = withDays(['2026-12-01', '2026-12-02', '2026-12-03']);
    expect(currentStreak(h, at('2026-12-03'))).toBe(3);
    expect(currentStreak(h, at('2026-12-04'))).toBe(3);
    expect(currentStreak(h, at('2026-12-05'))).toBe(0);
    expect(currentStreak(emptyHistory(), at('2026-12-05'))).toBe(0);
  });

  it('record della serie', () => {
    const h = withDays(['2026-11-01', '2026-11-02', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-09']);
    expect(bestStreak(h)).toBe(3);
    expect(bestStreak(emptyHistory())).toBe(0);
  });

  it('serie giornaliera degli ultimi 30 giorni e cumulata', () => {
    const h = withDays(['2026-11-01', '2026-12-04', '2026-12-04', '2026-12-05']);
    const series = dailySeries(h, 'choose', at('2026-12-05'));
    expect(series).toHaveLength(30);
    expect(series[0]!.key).toBe('2026-11-06');
    expect(series.at(-1)).toEqual({ key: '2026-12-05', attempts: 1, correct: 1 });
    expect(cumulativeCorrect(series).at(-1)).toBe(3);
    expect(dailySeries(h, 'sing', at('2026-12-05')).every((p) => p.attempts === 0)).toBe(true);
  });

  it('totali per intervallo in ordine di ampiezza', () => {
    let h = emptyHistory();
    for (const [id, correct] of [['P8', true], ['m3', false], ['m3', true]] as const) {
      h = recordAttempt(h, { practice: 'choose', intervalId: id, correct, date: at('2026-12-01') });
    }
    h = recordAttempt(h, { practice: 'choose', intervalId: 'm3', correct: true, date: at('2026-12-02') });
    expect(intervalTotals(h, 'choose')).toEqual([
      { id: 'm3', attempts: 3, correct: 2 },
      { id: 'P8', attempts: 1, correct: 1 },
    ]);
  });

  it('scarta i dati non validi', () => {
    expect(sanitizeHistory(null)).toEqual(emptyHistory());
    expect(sanitizeHistory({ days: 'x' })).toEqual(emptyHistory());
    expect(
      sanitizeHistory({
        days: {
          '2026-12-01': { choose: { M3: [3, 2], XX: [1, 1], P5: [1, 2], P4: [-1, 0] }, foo: { M3: [1, 1] } },
          'ieri': { choose: { M3: [1, 1] } },
          '2026-12-02': { sing: { P8: [0, 0] } },
        },
      }),
    ).toEqual({ days: { '2026-12-01': { choose: { M3: [3, 2] } } } });
  });

  it('scarta date inesistenti e conteggi non sicuri', () => {
    expect(
      sanitizeHistory({
        days: {
          '2026-13-01': { choose: { M3: [1, 1] } },
          '2026-02-30': { choose: { M3: [1, 1] } },
          '0000-01-01': { choose: { M3: [1, 1] } },
          '2024-02-29': { choose: { M3: [1, 1], P5: [1e300, 0], P4: [2 ** 53, 1] } },
        },
      }),
    ).toEqual({ days: { '2024-02-29': { choose: { M3: [1, 1] } } } });
  });
});
