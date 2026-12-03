import { describe, expect, it } from 'vitest';
import { getInterval, INTERVAL_IDS } from './intervals';
import { intervalsForLevel } from './levels';
import { DIRECTIONS } from './modes';
import { generateQuestion, LOWEST_NOTE, START_MAX, START_MIN, startCandidates, type Rng } from './question';

/** RNG deterministico (mulberry32). */
function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('generateQuestion', () => {
  it('rispetta intervalli, direzione e distanza in semitoni', () => {
    const rng = seeded(1);
    const intervals = intervalsForLevel(4);
    for (const mode of [...DIRECTIONS, 'mixed'] as const) {
      for (let i = 0; i < 500; i++) {
        const q = generateQuestion({ intervals, mode, rng });
        expect(intervals).toContain(q.intervalId);
        if (mode !== 'mixed') expect(q.direction).toBe(mode);
        const { semitones } = getInterval(q.intervalId);
        expect(Math.abs(q.endMidi - q.startMidi)).toBe(semitones);
        if (q.direction === 'descending') expect(q.endMidi).toBeLessThan(q.startMidi);
        else expect(q.endMidi).toBeGreaterThan(q.startMidi);
      }
    }
  });

  it('nota di partenza tra C3 e C5 e mai sotto LOWEST_NOTE', () => {
    const rng = seeded(2);
    const intervals = [...INTERVAL_IDS];
    for (let i = 0; i < 2000; i++) {
      const q = generateQuestion({ intervals, mode: 'mixed', rng });
      expect(q.startMidi).toBeGreaterThanOrEqual(START_MIN);
      expect(q.startMidi).toBeLessThanOrEqual(START_MAX);
      expect(Math.min(q.startMidi, q.endMidi)).toBeGreaterThanOrEqual(LOWEST_NOTE);
    }
  });

  it('non ripete mai la stessa nota di partenza due volte di fila', () => {
    const rng = seeded(3);
    let previous: number | null = null;
    for (let i = 0; i < 3000; i++) {
      const q = generateQuestion({ intervals: ['P8'], mode: 'mixed', previousStart: previous, rng });
      expect(q.startMidi).not.toBe(previous);
      previous = q.startMidi;
    }
  });

  it('evita la nota precedente anche con RNG che restituisce sempre lo stesso valore', () => {
    const q = generateQuestion({
      intervals: ['M3'],
      mode: 'ascending',
      previousStart: START_MIN,
      rng: () => 0,
    });
    expect(q.startMidi).toBe(START_MIN + 1);
  });

  it('gestisce rng() vicino a 1 senza uscire dai limiti', () => {
    const q = generateQuestion({ intervals: ['M3', 'P5'], mode: 'mixed', rng: () => 0.9999999999 });
    expect(q.intervalId).toBe('P5');
    expect(q.direction).toBe('harmonic');
  });

  it('distribuisce tutti gli intervalli selezionati', () => {
    const rng = seeded(4);
    const intervals = intervalsForLevel(2);
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) seen.add(generateQuestion({ intervals, mode: 'ascending', rng }).intervalId);
    expect(seen.size).toBe(intervals.length);
  });

  it('lancia un errore senza intervalli', () => {
    expect(() => generateQuestion({ intervals: [], mode: 'ascending' })).toThrow();
  });
});

describe('startCandidates', () => {
  it('per i discendenti esclude le partenze troppo gravi', () => {
    const c = startCandidates('descending', 12);
    expect(c[0]).toBe(LOWEST_NOTE + 12);
    expect(c.at(-1)).toBe(START_MAX);
  });
});
