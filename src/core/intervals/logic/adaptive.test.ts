import { describe, expect, it } from 'vitest';
import {
  ALPHA,
  confusionOf,
  pairKey,
  chooseMiss,
  decayScores,
  emptyScores,
  HALF_LIFE_DAYS,
  isRepeatBlocked,
  itemKey,
  itemWeights,
  MAX_BOOST,
  MAX_SHARE,
  pickItem,
  PRIOR,
  sanitizeScores,
  scoreOf,
  singMiss,
  updateScore,
  type Item,
} from './adaptive';
import { candidateItems, generateQuestion, type Rng } from './question';
import { intervalsForLevel } from './levels';
import { SING_DIRECTIONS } from './modes';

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

const NOW = new Date(2026, 11, 7, 12);
const m3Down: Item = { intervalId: 'm3', direction: 'descending' };
const m3Up: Item = { intervalId: 'm3', direction: 'ascending' };

function sum(values: readonly number[]): number {
  return values.reduce((a, b) => a + b, 0);
}

describe('misses', () => {
  it('listening: 0 when right, 1 when wrong', () => {
    expect(chooseMiss(true)).toBe(0);
    expect(chooseMiss(false)).toBe(1);
  });

  it('singing: fewer points, bigger miss', () => {
    expect([3, 2, 1, 0].map((p) => singMiss(p as 0 | 1 | 2 | 3))).toEqual([0, 1 - 2 / 3, 1 - 1 / 3, 1]);
  });
});

describe('updateScore', () => {
  it('starts from the prior and moves by ALPHA towards the miss', () => {
    const s = updateScore(emptyScores(), 'choose', m3Down, 1, NOW);
    expect(scoreOf(s, 'choose', m3Down)).toBeCloseTo((1 - ALPHA) * PRIOR + ALPHA);
    expect(s.updatedAt).toBe(NOW.getTime());
  });

  it('tracks each direction and practice on its own', () => {
    const s = updateScore(emptyScores(), 'choose', m3Down, 1, NOW);
    expect(scoreOf(s, 'choose', m3Up)).toBe(PRIOR);
    expect(scoreOf(s, 'sing', m3Down)).toBe(PRIOR);
  });

  it('recovers quickly: from 1, four right answers bring it below 0.25', () => {
    let s = { updatedAt: NOW.getTime(), items: { [itemKey('choose', m3Down)]: 1 } };
    for (let i = 0; i < 4; i++) s = updateScore(s, 'choose', m3Down, 0, NOW);
    expect(scoreOf(s, 'choose', m3Down)).toBeLessThan(0.25);
  });

  it('one mistake on a known item changes it only a little', () => {
    const s = updateScore({ updatedAt: NOW.getTime(), items: { [itemKey('choose', m3Down)]: 0 } }, 'choose', m3Down, 1, NOW);
    expect(scoreOf(s, 'choose', m3Down)).toBeCloseTo(ALPHA);
  });

  // Regression (#63): the decay used to be applied only on load, so a session open for days kept old scores.
  it('first decays every score for the time elapsed since the last update', () => {
    const start = { updatedAt: NOW.getTime(), items: { [itemKey('choose', m3Down)]: 1, [itemKey('choose', m3Up)]: 0 } };
    const later = new Date(NOW.getTime() + HALF_LIFE_DAYS * 86_400_000);
    const s = updateScore(start, 'choose', m3Down, 0, later);
    expect(scoreOf(s, 'choose', m3Up)).toBeCloseTo(0.25);
    expect(scoreOf(s, 'choose', m3Down)).toBeCloseTo((1 - ALPHA) * 0.75);
    expect(s.updatedAt).toBe(later.getTime());
    // Without time elapsed nothing decays.
    expect(scoreOf(updateScore(start, 'choose', m3Down, 0, NOW), 'choose', m3Up)).toBe(0);
  });
});

describe('decayScores', () => {
  it('halves the distance from the prior every HALF_LIFE_DAYS', () => {
    const start = { updatedAt: NOW.getTime(), items: { a: 1, b: 0 } };
    const later = new Date(NOW.getTime() + HALF_LIFE_DAYS * 86_400_000);
    const d = decayScores(start, later);
    expect(d.items.a).toBeCloseTo(0.75);
    expect(d.items.b).toBeCloseTo(0.25);
    expect(d.updatedAt).toBe(later.getTime());
  });

  it('retains about 79% after a day and 20% after a week', () => {
    const start = { updatedAt: NOW.getTime(), items: { a: 1 } };
    expect(decayScores(start, new Date(NOW.getTime() + 86_400_000)).items.a).toBeCloseTo(PRIOR + 0.5 * 0.794);
    expect(decayScores(start, new Date(NOW.getTime() + 7 * 86_400_000)).items.a).toBeCloseTo(PRIOR + 0.1);
  });

  it('two decays compose like one', () => {
    const start = { updatedAt: NOW.getTime(), items: { a: 0.9 } };
    const day = 86_400_000;
    const once = decayScores(start, new Date(NOW.getTime() + 10 * day));
    const twice = decayScores(decayScores(start, new Date(NOW.getTime() + 4 * day)), new Date(NOW.getTime() + 10 * day));
    expect(twice.items.a).toBeCloseTo(once.items.a!);
  });

  it('does nothing when no time has passed (or the clock went back)', () => {
    const start = { updatedAt: NOW.getTime(), items: { a: 1 } };
    expect(decayScores(start, NOW)).toBe(start);
    expect(decayScores(start, new Date(NOW.getTime() - 1000))).toBe(start);
  });
});

describe('itemWeights', () => {
  it('is uniform with equal scores', () => {
    for (const e of [0, 0.5, 1]) {
      const w = itemWeights(new Array(7).fill(e));
      for (const p of w) expect(p).toBeCloseTo(1 / 7);
    }
  });

  it('bounds the boost: the weakest item is at most MAX_BOOST times a mastered one', () => {
    const w = itemWeights([1, ...new Array(11).fill(0)]);
    expect(sum(w)).toBeCloseTo(1);
    expect(w[0]! / w[1]!).toBeCloseTo(MAX_BOOST);
    // Example from the issue: 3/14 ≈ 21% instead of 8%.
    expect(w[0]).toBeCloseTo(3 / 14);
  });

  it('caps the share of any item and redistributes the excess', () => {
    const w = itemWeights([1, 0, 0]);
    expect(w[0]).toBeCloseTo(MAX_SHARE);
    expect(w[1]).toBeCloseTo(0.3);
    expect(w[2]).toBeCloseTo(0.3);
  });

  it('with two items keeps the choice uniform', () => {
    const w = itemWeights([1, 0]);
    expect(w[0]).toBeCloseTo(0.5);
    expect(w[1]).toBeCloseTo(0.5);
  });

  it('never exceeds the cap and always sums to 1', () => {
    const rng = seeded(5);
    for (let k = 0; k < 200; k++) {
      const n = 1 + Math.floor(rng() * 24);
      const errors = Array.from({ length: n }, () => rng());
      const w = itemWeights(errors);
      expect(sum(w)).toBeCloseTo(1);
      for (const p of w) expect(p).toBeLessThanOrEqual(Math.max(1 / n, MAX_SHARE) + 1e-9);
    }
  });
});

describe('pickItem', () => {
  it('never asks the same item more than twice in a row', () => {
    const rng = seeded(7);
    const candidates = candidateItems(['M3', 'P5'], 'mixed', SING_DIRECTIONS);
    // The first item is very weak: it is favoured, but not repeated forever.
    const errors = [1, 0, 0, 0];
    const recent: Item[] = [];
    for (let i = 0; i < 2000; i++) {
      const item = pickItem(candidates, errors, recent, rng);
      expect(isRepeatBlocked(item, recent)).toBe(false);
      recent.push(item);
      if (recent.length > 2) recent.shift();
    }
  });

  it('allows repeats when the pool has a single item', () => {
    expect(pickItem([m3Up], [0.5], [m3Up, m3Up], () => 0.3)).toEqual(m3Up);
  });

  it('handles rng() close to 1', () => {
    const candidates = [m3Up, m3Down];
    expect(pickItem(candidates, [0.5, 0.5], [], () => 0.9999999999)).toEqual(m3Down);
    expect(pickItem(candidates, [0.5, 0.5], [m3Down, m3Down], () => 0.9999999999)).toEqual(m3Up);
  });

  it('favours weak items in the long run, within the bounds', () => {
    const rng = seeded(9);
    const candidates = candidateItems(intervalsForLevel(4), 'ascending');
    const errors = candidates.map((c) => (c.intervalId === 'm3' ? 1 : 0));
    let weak = 0;
    const runs = 20000;
    for (let i = 0; i < runs; i++) if (pickItem(candidates, errors, [], rng).intervalId === 'm3') weak++;
    // 12 items, one weak: 3/14 ≈ 0.214.
    expect(weak / runs).toBeGreaterThan(0.19);
    expect(weak / runs).toBeLessThan(0.24);
  });
});

describe('generateQuestion with adaptive scores', () => {
  it('only picks items of the pool and keeps every item reachable', () => {
    const rng = seeded(13);
    const intervals = intervalsForLevel(2);
    let scores = emptyScores();
    // Every descending interval missed many times.
    for (const intervalId of intervals) {
      for (let i = 0; i < 10; i++) scores = updateScore(scores, 'choose', { intervalId, direction: 'descending' }, 1, NOW);
    }
    const seen = new Set<string>();
    const recent: Item[] = [];
    for (let i = 0; i < 3000; i++) {
      const q = generateQuestion({ intervals, mode: 'mixed', rng, adaptive: { practice: 'choose', scores, recent } });
      expect(intervals).toContain(q.intervalId);
      seen.add(`${q.intervalId}:${q.direction}`);
      recent.push(q);
      if (recent.length > 2) recent.shift();
    }
    expect(seen.size).toBe(intervals.length * 3);
  });

  it('respects a fixed direction', () => {
    const rng = seeded(17);
    for (let i = 0; i < 200; i++) {
      const q = generateQuestion({
        intervals: ['M3', 'P5'],
        mode: 'descending',
        rng,
        adaptive: { practice: 'sing', scores: emptyScores(), recent: [] },
      });
      expect(q.direction).toBe('descending');
    }
  });
});

describe('sanitizeScores', () => {
  it('keeps valid entries and drops the rest', () => {
    const s = sanitizeScores({
      updatedAt: 123,
      items: {
        'choose:m3:descending': 0.4,
        'sing:P1:ascending': 0.2,
        'choose:P12:harmonic': 0.3,
        'sing:P12:ascending': 0.3,
        'choose:P1:ascending': 0.2, // no unison in listening
        'sing:m3:sideways': 0.2,
        'dance:m3:ascending': 0.2,
        'choose:M3:harmonic': 1.5,
        'choose:M2:harmonic': Number.NaN,
        'choose:M2:ascending:x': 0.1,
      },
    });
    expect(s).toEqual({ updatedAt: 123, items: { 'choose:m3:descending': 0.4, 'sing:P1:ascending': 0.2, 'choose:P12:harmonic': 0.3 } });
  });

  it('falls back to empty scores', () => {
    expect(sanitizeScores(null)).toEqual(emptyScores());
    expect(sanitizeScores({ updatedAt: 'x', items: 3 })).toEqual(emptyScores());
  });
});

describe('directional confusion memory', () => {
  const fourth: Item = { intervalId: 'P4', direction: 'ascending' };
  const tritone: Item = { intervalId: 'TT', direction: 'ascending' };
  const key = pairKey(fourth, 'TT');
  const once = updateScore(emptyScores(), 'choose', fourth, 1, NOW, 'TT');
  it('shares one symmetric score and fades only matching listening pairs', () => {
    expect(key).toBe('choose:ascending:P4:TT');
    expect(once.confusion?.[key]).toBe(ALPHA);
    const twice = updateScore(once, 'choose', tritone, 1, NOW, 'P4');
    expect(confusionOf(twice, fourth)).toBeCloseTo(0.51);
    expect(confusionOf(twice, { ...fourth, direction: 'descending' })).toBe(0);
    expect(updateScore(twice, 'sing', tritone, 0, NOW).confusion).toEqual(twice.confusion);
    let next = updateScore(twice, 'choose', tritone, 0, NOW);
    expect(confusionOf(next, fourth)).toBeCloseTo(0.51 * (1 - ALPHA));
    for (let i = 0; i < 10; i++) next = updateScore(next, 'choose', fourth, 0, NOW);
    expect(next.confusion).toEqual({});
  });

  it('decays towards zero and caps the combined weight', () => {
    expect(decayScores(once, new Date(+NOW + 3 * 86400000)).confusion?.[key]).toBeCloseTo(ALPHA / 2);
    const weights = itemWeights([1, 0, 0, 0, 0, 0], [1, 1]);
    expect(weights[0]! / weights[2]!).toBeCloseTo(MAX_BOOST);
    expect(weights[1]! / weights[2]!).toBeCloseTo(1.5);
  });

  it('rejects malformed, unordered and invalid pairs independently', () => {
    const confusion = { [key]: ALPHA, 'choose:ascending:TT:P4': 1, 'choose:up:M3:P5': 1,
      'choose:ascending:P1:M2': 1, 'choose:ascending:M2:M3': 2, 'sing:ascending:P4:P5': 1 };
    expect(sanitizeScores({ confusion }).confusion).toEqual({ [key]: ALPHA });
    expect(sanitizeScores({ confusion: 'bad' })).toEqual(emptyScores());
  });
});
