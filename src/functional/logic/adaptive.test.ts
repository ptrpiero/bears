import { describe, expect, it } from 'vitest';
import { seededRng } from '../../test/rng';
import {
  adaptiveFromRecent,
  afterQuestion,
  ALPHA,
  CONFUSION_BETA,
  CONFUSION_FIRST,
  CONFUSION_LAST,
  confusionOf,
  decayAdaptive,
  degreeKey,
  degreeProbabilities,
  degreeWeight,
  dueDegree,
  EMPTY_QUEUE,
  emptyAdaptive,
  HALF_LIFE_DAYS,
  MAX_BOOST,
  MAX_SHARE,
  pairKey,
  PRIOR,
  sanitizeAdaptive,
  scheduleConfusion,
  scoreOf,
  updateAdaptive,
  type AdaptiveData,
  type ConfusionQueue,
} from './adaptive';
import { adaptiveOf, emptyFunctionalData, recordAnswer, resetProgress, sanitizeFunctionalData } from './data';
import type { DegreeId } from './degrees';
import { FUNCTIONAL_LEVEL_IDS, FUNCTIONAL_LEVELS, type FunctionalLevel } from './levels';
import { generateFunctionalQuestion, listeningRange, MAX_DEGREE_REPEATS, type FunctionalQuestion } from './question';

const NOW = new Date(2026, 5, 14, 12);
const DAY_MS = 86_400_000;
const answer = (asked: DegreeId, answered: DegreeId, mode: 'major' | 'minor' = 'major') => ({ mode, asked, answered });

describe('updateAdaptive', () => {
  it('moves the asked degree towards 1 on a miss and towards 0 on a hit, by ALPHA', () => {
    const missed = updateAdaptive(emptyAdaptive(NOW.getTime()), answer('5', '4'), NOW);
    expect(scoreOf(missed, 'major', '5')).toBeCloseTo((1 - ALPHA) * PRIOR + ALPHA);
    const hit = updateAdaptive(emptyAdaptive(NOW.getTime()), answer('5', '5'), NOW);
    expect(scoreOf(hit, 'major', '5')).toBeCloseTo((1 - ALPHA) * PRIOR);
    expect(scoreOf(missed, 'major', '4')).toBe(PRIOR);
  });

  it('keeps every score in [0, 1] over many answers', () => {
    let data = emptyAdaptive(NOW.getTime());
    for (let i = 0; i < 200; i++) data = updateAdaptive(data, answer('2', i % 3 ? '3' : '2'), NOW);
    for (const e of Object.values(data.scores)) expect(e).toBeGreaterThanOrEqual(0);
    for (const e of [...Object.values(data.scores), ...Object.values(data.confusion)]) expect(e).toBeLessThanOrEqual(1);
  });

  it('keeps the modes apart', () => {
    const data = updateAdaptive(emptyAdaptive(NOW.getTime()), answer('5', '4', 'minor'), NOW);
    expect(scoreOf(data, 'major', '5')).toBe(PRIOR);
    expect(scoreOf(data, 'minor', '5')).toBeGreaterThan(PRIOR);
    expect(confusionOf(data, 'major', '5')).toBe(0);
    expect(confusionOf(data, 'minor', '5')).toBeGreaterThan(0);
  });

  it('records a confusion symmetrically and lowers it on a right answer to either degree', () => {
    let data = updateAdaptive(emptyAdaptive(NOW.getTime()), answer('4', '5'), NOW);
    expect(confusionOf(data, 'major', '4')).toBeCloseTo(ALPHA);
    expect(confusionOf(data, 'major', '5')).toBeCloseTo(ALPHA);
    expect(pairKey('major', '5', '4')).toBe(pairKey('major', '4', '5'));
    data = updateAdaptive(data, answer('5', '5'), NOW);
    expect(confusionOf(data, 'major', '4')).toBeCloseTo(ALPHA * (1 - ALPHA));
    data = updateAdaptive(data, answer('2', '2'), NOW);
    expect(confusionOf(data, 'major', '4')).toBeCloseTo(ALPHA * (1 - ALPHA));
  });
});

describe('decayAdaptive', () => {
  it('halves the distance to the resting value after HALF_LIFE_DAYS and never moves the clock backwards', () => {
    const data = updateAdaptive(emptyAdaptive(NOW.getTime()), answer('5', '4'), NOW);
    const later = new Date(NOW.getTime() + HALF_LIFE_DAYS * DAY_MS);
    const decayed = decayAdaptive(data, later);
    expect(scoreOf(decayed, 'major', '5') - PRIOR).toBeCloseTo((scoreOf(data, 'major', '5') - PRIOR) / 2);
    expect(confusionOf(decayed, 'major', '5')).toBeCloseTo(confusionOf(data, 'major', '5') / 2);
    expect(decayAdaptive(data, new Date(NOW.getTime() - DAY_MS))).toBe(data);
  });

  it('drops confusions that faded away', () => {
    const data = updateAdaptive(emptyAdaptive(NOW.getTime()), answer('5', '4'), NOW);
    const much = decayAdaptive(data, new Date(NOW.getTime() + 30 * DAY_MS));
    expect(Object.keys(much.confusion)).toEqual([]);
  });
});

describe('degreeProbabilities', () => {
  const degrees: DegreeId[] = ['1', '2', '3', '4', '5', '6', '7'];

  it('is uniform without history', () => {
    const probs = degreeProbabilities(emptyAdaptive(NOW.getTime()), 'major', degrees, NOW);
    for (const p of probs) expect(p).toBeCloseTo(1 / degrees.length);
  });

  it('asks a weak degree more often, within the boost and share caps', () => {
    let data = emptyAdaptive(NOW.getTime());
    for (let i = 0; i < 50; i++) data = updateAdaptive(data, answer('6', '5'), NOW);
    for (const d of ['1', '2', '3', '4', '5', '7'] as const) data = updateAdaptive(data, answer(d, d), NOW);
    const probs = degreeProbabilities(data, 'major', degrees, NOW);
    expect(probs.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    const weak = probs[degrees.indexOf('6')] as number;
    expect(weak).toBeGreaterThan(1 / degrees.length);
    for (const p of probs) expect(p).toBeLessThanOrEqual(Math.max(1 / degrees.length, MAX_SHARE) + 1e-9);
    // Unconfused strong degrees are never starved: at least 1 / MAX_BOOST of a uniform share before the cap.
    for (const p of probs) expect(p).toBeGreaterThan(0.2 / degrees.length / MAX_BOOST);
  });

  it('caps the weight at MAX_BOOST, confusions included', () => {
    expect(degreeWeight(1, 1)).toBe(MAX_BOOST);
    expect(degreeWeight(0, 0)).toBe(1);
    expect(degreeWeight(0, 1)).toBeCloseTo(1 + CONFUSION_BETA);
  });

  it('keeps a small pool at the share cap of 1/n', () => {
    let data = emptyAdaptive(NOW.getTime());
    for (let i = 0; i < 50; i++) data = updateAdaptive(data, answer('5', '3'), NOW);
    const probs = degreeProbabilities(data, 'major', ['1', '3', '5'], NOW);
    for (const p of probs) expect(p).toBeLessThanOrEqual(Math.max(1 / 3, MAX_SHARE) + 1e-9);
    expect(probs.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
  });

  it('applies the decay: an old mistake weighs less', () => {
    const data = updateAdaptive(emptyAdaptive(NOW.getTime()), answer('5', '4'), NOW);
    const fresh = degreeProbabilities(data, 'major', degrees, NOW)[degrees.indexOf('5')] as number;
    const old = degreeProbabilities(data, 'major', degrees, new Date(NOW.getTime() + 10 * DAY_MS))[degrees.indexOf('5')] as number;
    expect(fresh).toBeGreaterThan(old);
  });
});

describe('confusion schedule', () => {
  const asked: DegreeId = '4';
  const answered: DegreeId = '5';

  it('schedules the degree answered, then the one asked, within CONFUSION_LAST rounds', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const queue = scheduleConfusion(EMPTY_QUEUE, answer(asked, answered), seededRng(seed));
      const y = queue.entries.find((e) => e.degree === answered);
      const x = queue.entries.find((e) => e.degree === asked);
      expect(y?.due).toBeGreaterThanOrEqual(CONFUSION_FIRST.min);
      expect(y?.due).toBeLessThanOrEqual(CONFUSION_FIRST.max);
      expect(x?.due).toBeGreaterThan(y?.due ?? Infinity);
      expect(x?.due).toBeLessThanOrEqual(CONFUSION_LAST);
    }
  });

  it('schedules nothing for a right answer', () => {
    expect(scheduleConfusion(EMPTY_QUEUE, answer('4', '4'), seededRng(1))).toBe(EMPTY_QUEUE);
  });

  it('forces a due degree of the level only, and settles it when asked', () => {
    let queue: ConfusionQueue = { round: 3, entries: [{ mode: 'major', degree: '6', due: 4 }] };
    expect(dueDegree(queue, 'major', ['1', '3', '5'])).toBeNull();
    expect(dueDegree(queue, 'minor', ['6'])).toBeNull();
    expect(dueDegree(queue, 'major', ['5', '6'])).toBe('6');
    queue = afterQuestion(queue, 'major', '6');
    expect(queue.round).toBe(4);
    expect(queue.entries).toEqual([]);
  });

  it('drops entries that stayed out of reach for long', () => {
    let queue: ConfusionQueue = { round: 0, entries: [{ mode: 'major', degree: '6', due: 2 }] };
    for (let i = 0; i < CONFUSION_LAST + 2; i++) queue = afterQuestion(queue, 'major', '1');
    expect(queue.entries).toEqual([]);
  });

  /**
   * Plays an exercise at `level`: the first answer is wrong (`y` for the degree asked `x`), the next rounds are right.
   * Returns the degrees asked after the confusion, and the confusion.
   */
  function confusionRun(level: FunctionalLevel, seed: number) {
    const rng = seededRng(seed);
    const { mode, degrees, register } = FUNCTIONAL_LEVELS[level];
    let adaptive = emptyAdaptive(NOW.getTime());
    let queue: ConfusionQueue = EMPTY_QUEUE;
    const asked: FunctionalQuestion[] = [];
    let confusion: { x: DegreeId; y: DegreeId } | null = null;
    for (let round = 0; round < 40; round++) {
      const question = generateFunctionalQuestion({
        level,
        previous: asked.at(-1) ?? null,
        recent: asked.map((q) => q.degree),
        range: listeningRange(register),
        rng,
        selection: { weigh: (offered) => degreeProbabilities(adaptive, mode, offered, NOW), forced: dueDegree(queue, mode, degrees) },
      });
      queue = afterQuestion(queue, mode, question.degree);
      asked.push(question);
      if (round === 0) {
        const y = degrees.find((d) => d !== question.degree) as DegreeId;
        confusion = { x: question.degree, y };
      }
      const given = round === 0 && confusion ? confusion.y : question.degree;
      adaptive = updateAdaptive(adaptive, { mode, asked: question.degree, answered: given }, NOW);
      queue = scheduleConfusion(queue, { mode, asked: question.degree, answered: given }, rng);
    }
    return { asked, confusion: confusion as { x: DegreeId; y: DegreeId }, degrees };
  }

  // Levels 1-3 (major) and, once they exist, the minor ones: every level is covered.
  it.each(FUNCTIONAL_LEVEL_IDS)('brings y and x back within CONFUSION_LAST rounds at level %i, in the level, at most twice in a row', (level) => {
    for (let seed = 1; seed <= 150; seed++) {
      const { asked, confusion, degrees } = confusionRun(level, seed);
      // Round 0 asked x and was answered y; rounds 1..CONFUSION_LAST follow.
      const next = asked.slice(1, 1 + CONFUSION_LAST).map((q) => q.degree);
      expect(next, `seed ${seed}`).toContain(confusion.y);
      expect(next, `seed ${seed}`).toContain(confusion.x);
      for (const q of asked) expect(degrees).toContain(q.degree);
      let run = 1;
      asked.forEach((q, i) => {
        run = i > 0 && q.degree === asked[i - 1]?.degree ? run + 1 : 1;
        expect(run).toBeLessThanOrEqual(MAX_DEGREE_REPEATS);
      });
    }
  });
});

describe('sanitizeAdaptive', () => {
  it('keeps valid entries and drops invalid keys and values one by one', () => {
    const data = sanitizeAdaptive({
      updatedAt: 5,
      scores: { 'major:5': 0.7, 'minor:b3': 0.2, 'major:x': 0.4, 'major:3': 2, 'minor:5': 'a', '5': 0.5, 'major:5:1': 0.5 },
      confusion: { 'major:4:5': 0.3, 'major:5:4': 0.3, 'major:4:4': 0.3, 'major:1:2': -1, 'major:4': 0.3 },
    });
    expect(data).toEqual({ updatedAt: 5, scores: { 'major:5': 0.7, 'minor:b3': 0.2 }, confusion: { 'major:4:5': 0.3 } });
  });

  it('repairs a bad clock and missing sections, and is undefined for no object', () => {
    expect(sanitizeAdaptive({ updatedAt: -3, scores: 'x' })).toEqual({ updatedAt: 0, scores: {}, confusion: {} });
    expect(sanitizeAdaptive(null)).toBeUndefined();
    expect(sanitizeAdaptive([])).toBeUndefined();
    expect(sanitizeAdaptive(7)).toBeUndefined();
  });

  it('round-trips what the updates produce', () => {
    const data = updateAdaptive(updateAdaptive(emptyAdaptive(NOW.getTime()), answer('4', '5'), NOW), answer('2', '2', 'minor'), NOW);
    expect(sanitizeAdaptive(JSON.parse(JSON.stringify(data)))).toEqual(data);
  });
});

describe('adaptiveFromRecent', () => {
  it('replays the log oldest first, without decay', () => {
    const log = [answer('4', '5'), answer('4', '4'), answer('1', '3')].map((a) => ({ ...a, kind: 'degree' }));
    const data = adaptiveFromRecent(log, NOW);
    const manual = log.reduce((d: AdaptiveData, a) => updateAdaptive(d, a, NOW), emptyAdaptive(NOW.getTime()));
    expect(data).toEqual(manual);
    expect(scoreOf(data, 'major', '1')).toBeGreaterThan(PRIOR);
  });
});

describe('the functional data', () => {
  const key = degreeKey('major', '5');

  it('starts from the recent log when absent and stores the field with the first answer', () => {
    let data = emptyFunctionalData();
    expect(data.adaptive).toBeUndefined();
    // A log written before the field existed.
    data = { ...data, recent: [{ mode: 'major', kind: 'degree', asked: '5', answered: '3', right: false }] };
    expect(scoreOf(adaptiveOf(data, NOW), 'major', '5')).toBeGreaterThan(PRIOR);
    const next = recordAnswer(data, { mode: 'major', kind: 'degree', asked: '5', answered: '5' }, NOW, 1, 'high');
    // The earlier miss counts, then the hit lowers it.
    const expected = (1 - ALPHA) * ((1 - ALPHA) * PRIOR + ALPHA);
    expect(next.adaptive?.scores[key]).toBeCloseTo(expected);
  });

  it('sanitizes the stored field and leaves it out when invalid', () => {
    const stored = { ...emptyFunctionalData(), adaptive: { updatedAt: 1, scores: { [key]: 0.9, bad: 1 }, confusion: {} } };
    expect(sanitizeFunctionalData(JSON.parse(JSON.stringify(stored))).adaptive?.scores).toEqual({ [key]: 0.9 });
    expect('adaptive' in sanitizeFunctionalData({ level: 2, adaptive: 'x' })).toBe(false);
    expect('adaptive' in sanitizeFunctionalData(JSON.parse(JSON.stringify(emptyFunctionalData())))).toBe(false);
  });

  it('is cleared by the statistics reset, which keeps the level', () => {
    let data = recordAnswer({ ...emptyFunctionalData(), level: 3 }, { mode: 'major', kind: 'degree', asked: '5', answered: '3' }, NOW, 3, 'high');
    expect(data.adaptive).toBeDefined();
    data = resetProgress(data);
    expect(data.adaptive).toBeUndefined();
    expect(data.level).toBe(3);
  });
});
