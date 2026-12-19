import { seededRng } from '../../../test/rng';
import { describe, expect, it } from 'vitest';
import { CHOOSE_INTERVAL_IDS, COMPOUND_IDS, getInterval, SING_INTERVAL_IDS } from './intervals';
import { intervalsForLevel, LISTEN_LEVELS, MAX_LEVEL } from './levels';
import { DIRECTIONS, modeForPractice, SING_DIRECTIONS } from './modes';
import { VOICE_RANGES, VOICES } from '../../music/logic/voices';
import { comparisonQuestion, generateQuestion, HARMONIC_MIN, LISTEN_HIGHEST, LOWEST_NOTE, START_MAX, START_MIN, startCandidates, type Rng } from './question';

/** Deterministic RNG (mulberry32). */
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

it('lifts both comparison notes by an octave only below the listening floor', () => {
  const root = LOWEST_NOTE + 7;
  const question = { intervalId: 'P5', direction: 'descending', startMidi: root, endMidi: LOWEST_NOTE } as const;
  expect(comparisonQuestion(question, 'P5')).toEqual(question);
  expect(comparisonQuestion(question, 'P8')).toMatchObject({ startMidi: root + 12, endMidi: root });
});

describe('generateQuestion', () => {
  it('respects intervals, direction and distance in semitones', () => {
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

  it('start note between C3 and C5 and never below LOWEST_NOTE', () => {
    const rng = seeded(2);
    const intervals = [...CHOOSE_INTERVAL_IDS];
    for (let i = 0; i < 2000; i++) {
      const q = generateQuestion({ intervals, mode: 'mixed', rng });
      expect(q.startMidi).toBeGreaterThanOrEqual(START_MIN);
      expect(q.startMidi).toBeLessThanOrEqual(START_MAX);
      expect(Math.min(q.startMidi, q.endMidi)).toBeGreaterThanOrEqual(LOWEST_NOTE);
    }
  });

  it('never repeats the same start note twice in a row', () => {
    const rng = seeded(3);
    let previous: number | null = null;
    for (let i = 0; i < 3000; i++) {
      const q = generateQuestion({ intervals: ['P8'], mode: 'mixed', previousStart: previous, rng });
      expect(q.startMidi).not.toBe(previous);
      previous = q.startMidi;
    }
  });

  it('avoids the previous note even with an RNG that always returns the same value', () => {
    const q = generateQuestion({
      intervals: ['M3'],
      mode: 'ascending',
      previousStart: START_MIN,
      rng: () => 0,
    });
    expect(q.startMidi).toBe(START_MIN + 1);
  });

  it('handles rng() close to 1 without going out of bounds', () => {
    const q = generateQuestion({ intervals: ['M3', 'P5'], mode: 'mixed', rng: () => 0.9999999999 });
    expect(q.intervalId).toBe('P5');
    expect(q.direction).toBe('harmonic');
  });

  it('spreads over all the selected intervals', () => {
    const rng = seeded(4);
    const intervals = intervalsForLevel(2);
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) seen.add(generateQuestion({ intervals, mode: 'ascending', rng }).intervalId);
    expect(seen.size).toBe(intervals.length);
  });

  it('throws without intervals', () => {
    expect(() => generateQuestion({ intervals: [], mode: 'ascending' })).toThrow();
  });
});

describe('compound listening intervals', () => {
  it('asks every compound in every level 8 direction with both notes in range', () => {
    const rng = seeded(42);
    const seen = new Set<string>();
    const intervals = intervalsForLevel(MAX_LEVEL);
    for (let i = 0; i < 1000; i++) {
      const q = generateQuestion({ intervals, mode: 'mixed', directions: LISTEN_LEVELS[MAX_LEVEL].directions, rng });
      for (const note of [q.startMidi, q.endMidi]) {
        expect(note).toBeGreaterThanOrEqual(LOWEST_NOTE);
        expect(note).toBeLessThanOrEqual(LISTEN_HIGHEST);
      }
      if (q.direction === 'harmonic') expect(q.startMidi).toBeGreaterThanOrEqual(HARMONIC_MIN);
      seen.add(`${q.intervalId}:${q.direction}`);
    }
    for (const id of COMPOUND_IDS) {
      for (const direction of DIRECTIONS) expect(seen).toContain(`${id}:${direction}`);
    }
  });

  it('caps the roots of wide intervals in each direction', () => {
    expect(startCandidates('ascending', getInterval('P12').semitones)).toEqual(
      Array.from({ length: 65 - START_MIN + 1 }, (_, i) => START_MIN + i),
    );
    expect(startCandidates('descending', getInterval('M9').semitones)[0]).toBe(59);
    const harmonic = startCandidates('harmonic', getInterval('P12').semitones);
    expect(harmonic[0]).toBe(HARMONIC_MIN);
    expect(harmonic.at(-1)).toBe(65);
  });

  it('transposes comparisons by octaves only when necessary to stay in the listening register', () => {
    const upper = comparisonQuestion({ intervalId: 'M3', direction: 'harmonic', startMidi: START_MAX, endMidi: START_MAX + 4 }, 'P12');
    const lower = comparisonQuestion({ intervalId: 'm2', direction: 'descending', startMidi: START_MIN, endMidi: START_MIN - 1 }, 'P12');
    expect(upper).toMatchObject({ intervalId: 'P12', startMidi: START_MAX - 12, endMidi: START_MAX - 12 + 19 });
    expect(lower).toMatchObject({ intervalId: 'P12', startMidi: START_MIN + 24, endMidi: START_MIN + 24 - 19 });
  });
});

describe('startCandidates', () => {
  it('excludes start notes that are too low for descending', () => {
    const c = startCandidates('descending', 12);
    expect(c[0]).toBe(LOWEST_NOTE + 12);
    expect(c.at(-1)).toBe(START_MAX);
  });
});

describe('generateQuestion with a vocal range', () => {
  it('keeps both notes within the range of every voice', () => {
    const rng = seeded(11);
    const intervals = [...SING_INTERVAL_IDS];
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

  it('every voice has candidates for every interval and direction', () => {
    for (const voice of VOICES) {
      for (const id of SING_INTERVAL_IDS) {
        for (const direction of DIRECTIONS) {
          const { semitones } = getInterval(id);
          expect(startCandidates(direction, semitones, VOICE_RANGES[voice]).length, `${voice} ${id} ${direction}`).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe('generateQuestion when singing', () => {
  it('in mixed mode uses only the given directions', () => {
    const rng = seeded(21);
    const seen = new Set<string>();
    for (let i = 0; i < 400; i++) {
      seen.add(generateQuestion({ intervals: intervalsForLevel(2), mode: 'mixed', directions: SING_DIRECTIONS, rng }).direction);
    }
    expect([...seen].sort()).toEqual(['ascending', 'descending']);
  });
});

describe('modeForPractice', () => {
  it('when singing "harmonic" becomes "ascending"; the rest is unchanged', () => {
    expect(modeForPractice('harmonic', true)).toBe('ascending');
    expect(modeForPractice('harmonic', false)).toBe('harmonic');
    expect(modeForPractice('mixed', true)).toBe('mixed');
    expect(modeForPractice('descending', true)).toBe('descending');
  });
});

describe('unison', () => {
  it('start and target are the same note, within the range', () => {
    const rng = seeded(31);
    for (let i = 0; i < 200; i++) {
      const q = generateQuestion({ intervals: ['P1'], mode: 'mixed', directions: SING_DIRECTIONS, range: VOICE_RANGES.B, rng });
      expect(q.endMidi).toBe(q.startMidi);
      expect(q.startMidi).toBeGreaterThanOrEqual(VOICE_RANGES.B.low);
      expect(q.startMidi).toBeLessThanOrEqual(VOICE_RANGES.B.high);
    }
  });
});

it('keeps a thousand seeded harmonic draws within the listening register', () => {
  const rng = seededRng(241);
  for (let i = 0; i < 1000; i++) {
    const { startMidi, endMidi } = generateQuestion({ intervals: intervalsForLevel(8), mode: 'harmonic', rng });
    expect(startMidi).toBeGreaterThanOrEqual(HARMONIC_MIN);
    expect(endMidi).toBeLessThanOrEqual(LISTEN_HIGHEST);
  }
  const compared = comparisonQuestion({ intervalId: 'M3', direction: 'harmonic', startMidi: 66, endMidi: 70 }, 'P12');
  expect(compared.startMidi).toBeGreaterThanOrEqual(HARMONIC_MIN);
  expect(compared.endMidi).toBeLessThanOrEqual(LISTEN_HIGHEST);
});
