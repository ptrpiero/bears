import { describe, expect, it } from 'vitest';
import { CHOOSE_INTERVAL_IDS, getInterval, INTERVAL_IDS } from './intervals';
import { intervalsForLevel } from './levels';
import { DIRECTIONS, modeForPractice, SING_DIRECTIONS } from './modes';
import { VOICE_RANGES, VOICES } from './voices';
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
    const intervals = [...CHOOSE_INTERVAL_IDS];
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

describe('generateQuestion con estensione vocale', () => {
  it('mantiene entrambe le note dentro l’estensione di ogni voce', () => {
    const rng = seeded(11);
    const intervals = [...INTERVAL_IDS];
    for (const voice of VOICES) {
      const range = VOICE_RANGES[voice];
      for (let i = 0; i < 1500; i++) {
        const q = generateQuestion({ intervals, mode: 'mixed', range, rng });
        for (const n of [q.startMidi, q.endMidi]) {
          expect(n, voice).toBeGreaterThanOrEqual(range.low);
          expect(n, voice).toBeLessThanOrEqual(range.high);
        }
      }
    }
  });

  it('ogni voce ha candidati per ogni intervallo e direzione', () => {
    for (const voice of VOICES) {
      for (const id of INTERVAL_IDS) {
        for (const direction of DIRECTIONS) {
          const { semitones } = getInterval(id);
          expect(startCandidates(direction, semitones, VOICE_RANGES[voice]).length, `${voice} ${id} ${direction}`).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe('generateQuestion cantando', () => {
  it('in modalità mista usa solo le direzioni indicate', () => {
    const rng = seeded(21);
    const seen = new Set<string>();
    for (let i = 0; i < 400; i++) {
      seen.add(generateQuestion({ intervals: intervalsForLevel(2), mode: 'mixed', directions: SING_DIRECTIONS, rng }).direction);
    }
    expect([...seen].sort()).toEqual(['ascending', 'descending']);
  });
});

describe('modeForPractice', () => {
  it('cantando "armonico" diventa "ascendente"; il resto non cambia', () => {
    expect(modeForPractice('harmonic', true)).toBe('ascending');
    expect(modeForPractice('harmonic', false)).toBe('harmonic');
    expect(modeForPractice('mixed', true)).toBe('mixed');
    expect(modeForPractice('descending', true)).toBe('descending');
  });
});

describe('unisono', () => {
  it('partenza e arrivo coincidono, dentro l’estensione', () => {
    const rng = seeded(31);
    for (let i = 0; i < 200; i++) {
      const q = generateQuestion({ intervals: ['P1'], mode: 'mixed', directions: SING_DIRECTIONS, range: VOICE_RANGES.B, rng });
      expect(q.endMidi).toBe(q.startMidi);
      expect(q.startMidi).toBeGreaterThanOrEqual(VOICE_RANGES.B.low);
      expect(q.startMidi).toBeLessThanOrEqual(VOICE_RANGES.B.high);
    }
  });
});
