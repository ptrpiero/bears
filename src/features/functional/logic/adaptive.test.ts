import { describe, expect, it } from 'vitest';
import { dayKey } from '../../../shared/logic/days';
import { seededRng } from '../../../test/rng';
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
  dueDegrees,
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
  SHARE_WINDOW,
  updateAdaptive,
  type AdaptiveData,
  type ConfusionQueue,
} from './adaptive';
import { adaptiveOf, emptyFunctionalData, resetProgress, sanitizeFunctionalData } from './data';
import { recordOneAnswer } from '../../../test/functional';
import type { DegreeId } from '../../../core/music/logic/degrees';
import { FUNCTIONAL_LEVEL_IDS, FUNCTIONAL_LEVELS, type FunctionalLevel } from './levels';
import { generateFunctionalQuestion, listeningRange, MAX_DEGREE_REPEATS, type FunctionalQuestion } from './question';

const NOW = new Date(2026, 5, 14, 12);
const DAY_MS = 86_400_000;
/** Slack on the share check: the window gate and the sampling of 300 rounds are not exact. */
const SHARE_MARGIN = 0.05;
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

  it('forces due degrees in order, only those of the level and the mode', () => {
    const queue: ConfusionQueue = {
      round: 3,
      entries: [
        { mode: 'major', degree: '6', due: 4 },
        { mode: 'major', degree: '2', due: 3 },
      ],
      asked: [],
    };
    expect(dueDegrees(queue, 'major', ['1', '3', '5'])).toEqual([]);
    expect(dueDegrees(queue, 'minor', ['2', '6'])).toEqual([]);
    expect(dueDegrees(queue, 'major', ['2', '5', '6'])).toEqual(['2', '6']);
    expect(dueDegrees({ ...queue, round: 2 }, 'major', ['2', '6'])).toEqual(['2']);
  });

  it('does not force a degree beyond the share cap of the latest questions, in a window not yet full too', () => {
    const entries = [{ mode: 'major', degree: '6', due: 1 } as const];
    const sixes = (count: number, length: number) => Array.from({ length }, (_, i): DegreeId => (i < count ? '6' : '1'));
    // Three degrees: the cap is max(1/3, MAX_SHARE), rounded up over a full window.
    const level = ['1', '3', '6'] as const;
    const most = Math.ceil(MAX_SHARE * SHARE_WINDOW);
    expect(dueDegrees({ round: 10, entries, asked: sixes(most, SHARE_WINDOW) }, 'major', level)).toEqual(['6']);
    expect(dueDegrees({ round: 10, entries, asked: sixes(most + 1, SHARE_WINDOW) }, 'major', level)).toEqual([]);
    // Early in the exercise the share is measured against a full window: no degree is forced `most` times in a few rounds.
    expect(dueDegrees({ round: most, entries, asked: sixes(most - 1, most) }, 'major', level)).toEqual(['6']);
    expect(dueDegrees({ round: most, entries, asked: sixes(most, most) }, 'major', level)).toEqual([]);
    // Two degrees: the cap is a half.
    expect(dueDegrees({ round: 10, entries, asked: sixes(SHARE_WINDOW / 2, SHARE_WINDOW) }, 'major', ['1', '6'])).toEqual(['6']);
    expect(dueDegrees({ round: 10, entries, asked: sixes(SHARE_WINDOW / 2 + 1, SHARE_WINDOW) }, 'major', ['1', '6'])).toEqual([]);
  });

  it('does not hold x back when y cannot be forced', () => {
    const y = { mode: 'major', degree: '5', due: 4 } as const;
    const x = { mode: 'major', degree: '4', due: 5 } as const;
    const queue: ConfusionQueue = { round: 4, entries: [y, x], asked: [] };
    // y outside the level: x comes at its own due round.
    expect(dueDegrees(queue, 'major', ['1', '4'])).toEqual(['4']);
    // y over the share cap: x too is only held by its own share.
    const crowded = { ...queue, asked: Array<DegreeId>(SHARE_WINDOW).fill('5') };
    expect(dueDegrees(crowded, 'major', ['1', '4', '5'])).toEqual(['4']);
    expect(dueDegrees({ ...queue, round: 3 }, 'major', ['1', '4', '5'])).toEqual(['5']);
  });

  it('consumes a due entry by the question that asks its degree, answered or not, and an early ask consumes nothing', () => {
    const y = { mode: 'major', degree: '5', due: 4 } as const;
    const x = { mode: 'major', degree: '4', due: 5 } as const;
    let queue: ConfusionQueue = { round: 1, entries: [y, x], asked: [] };
    queue = afterQuestion(queue, 'major', '4'); // round 2: x by chance, before its due round
    expect(queue.entries).toEqual([y, x]);
    queue = afterQuestion(queue, 'major', '2'); // round 3
    queue = afterQuestion(queue, 'minor', '5'); // round 4: the other mode's 5 is not y
    expect(queue.entries).toEqual([y, x]);
    queue = afterQuestion(queue, 'major', '5'); // round 5: y, due since round 4
    expect(queue.entries).toEqual([x]);
    expect(dueDegrees(queue, 'major', ['4', '5'])).toEqual(['4']);
    queue = afterQuestion(queue, 'major', '4'); // round 6: x, due since round 5
    expect(queue.entries).toEqual([]);
  });

  it('counts the questions, keeps a window of what was asked and drops entries that stayed out of reach', () => {
    let queue: ConfusionQueue = { round: 0, entries: [{ mode: 'major', degree: '6', due: 2 }], asked: [] };
    for (let i = 0; i < CONFUSION_LAST + 2; i++) queue = afterQuestion(queue, 'major', '1');
    expect(queue.entries).toEqual([]);
    expect(queue.round).toBe(CONFUSION_LAST + 2);
    for (let i = 0; i < SHARE_WINDOW; i++) queue = afterQuestion(queue, 'major', '3');
    expect(queue.asked).toEqual(Array(SHARE_WINDOW).fill('3'));
  });

  /**
   * An exercise at `level` of `rounds` questions as the app runs it: weights and forced degrees from the adaptive data
   * and the queue, each question answered with `respond(question, round)`, then the data and the schedule updated.
   */
  function simulate(level: FunctionalLevel, seed: number, rounds: number, respond: (question: FunctionalQuestion, round: number) => DegreeId) {
    const rng = seededRng(seed);
    const { mode, degrees, register } = FUNCTIONAL_LEVELS[level];
    let adaptive = emptyAdaptive(NOW.getTime());
    let queue: ConfusionQueue = EMPTY_QUEUE;
    const asked: FunctionalQuestion[] = [];
    for (let round = 0; round < rounds; round++) {
      const question = generateFunctionalQuestion({
        level,
        previous: asked.at(-1) ?? null,
        recent: asked.map((q) => q.degree),
        range: listeningRange(register),
        rng,
        selection: { weigh: (offered) => degreeProbabilities(adaptive, mode, offered, NOW), forced: dueDegrees(queue, mode, degrees) },
      });
      queue = afterQuestion(queue, mode, question.degree);
      asked.push(question);
      const given = respond(question, round);
      adaptive = updateAdaptive(adaptive, { mode, asked: question.degree, answered: given }, NOW);
      queue = scheduleConfusion(queue, { mode, asked: question.degree, answered: given }, rng);
    }
    return { asked, degrees };
  }

  const longestRun = (asked: readonly FunctionalQuestion[]) =>
    asked.reduce(
      ({ best, run }, q, i) => {
        const next = i > 0 && q.degree === asked[i - 1]?.degree ? run + 1 : 1;
        return { best: Math.max(best, next), run: next };
      },
      { best: 0, run: 0 },
    ).best;

  // Every level of the domain: the minor ones are covered as soon as `FUNCTIONAL_LEVEL_IDS` lists them.
  it.each(FUNCTIONAL_LEVEL_IDS)('brings y, then x, back within CONFUSION_LAST rounds at level %i, in the level, at most twice in a row', (level) => {
    for (let seed = 1; seed <= 150; seed++) {
      let y = '' as DegreeId;
      let x = '' as DegreeId;
      const { asked, degrees } = simulate(level, seed, 40, (question, round) => {
        if (round > 0) return question.degree;
        x = question.degree;
        y = FUNCTIONAL_LEVELS[level].degrees.find((d) => d !== question.degree) as DegreeId;
        return y;
      });
      // Round 0 asked x and was answered y; rounds 1..CONFUSION_LAST follow.
      const next = asked.slice(1, 1 + CONFUSION_LAST).map((q) => q.degree);
      const firstY = next.indexOf(y);
      expect(firstY, `seed ${seed}`).toBeGreaterThanOrEqual(0);
      expect(next.indexOf(x, firstY + 1), `seed ${seed}: x after y`).toBeGreaterThan(firstY);
      for (const q of asked) expect(degrees).toContain(q.degree);
      expect(longestRun(asked)).toBeLessThanOrEqual(MAX_DEGREE_REPEATS);
    }
  });

  it('holds a degree that is always the wrong answer to the share cap, from the first rounds on', () => {
    const level: FunctionalLevel = 1;
    for (let seed = 1; seed <= 20; seed++) {
      // Every answer is wrong and names 5 (4 when 5 was asked), so 5 is scheduled again and again.
      const { asked, degrees } = simulate(level, seed, 60, (question) => (question.degree === '5' ? '3' : '5'));
      const cap = Math.max(1 / degrees.length, MAX_SHARE);
      for (const upTo of [6, 12, 60]) {
        const share = asked.slice(0, upTo).filter((q) => q.degree === '5').length / Math.max(upTo, SHARE_WINDOW);
        expect(share, `seed ${seed}, first ${upTo}`).toBeLessThanOrEqual(cap + 1 / SHARE_WINDOW);
      }
    }
  });

  it('keeps every degree within MAX_SHARE (plus a margin) over a long run of alternating confusions', () => {
    const level: FunctionalLevel = 2;
    const swap: Partial<Record<DegreeId, DegreeId>> = { '4': '5', '5': '4' };
    for (let seed = 1; seed <= 20; seed++) {
      const { asked, degrees } = simulate(level, seed, 300, (question) => swap[question.degree] ?? question.degree);
      for (const degree of degrees) {
        const share = asked.filter((q) => q.degree === degree).length / asked.length;
        expect(share, `seed ${seed}, degree ${degree}`).toBeLessThanOrEqual(MAX_SHARE + SHARE_MARGIN);
      }
      expect(longestRun(asked)).toBeLessThanOrEqual(MAX_DEGREE_REPEATS);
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
  it('replays each answer at its day and decays to now: an old miss weighs less than a fresh one', () => {
    const daysAgo = (n: number) => dayKey(new Date(NOW.getTime() - n * DAY_MS));
    const miss = (day: string) => ({ ...answer('5', '4'), kind: 'degree', day });
    const fresh = adaptiveFromRecent([miss(daysAgo(0))], NOW);
    const old = adaptiveFromRecent([miss(daysAgo(3))], NOW);
    const future = adaptiveFromRecent([miss(daysAgo(-2))], NOW);
    expect(scoreOf(old, 'major', '5')).toBeGreaterThan(PRIOR);
    expect(scoreOf(old, 'major', '5')).toBeLessThan(scoreOf(fresh, 'major', '5'));
    expect(future).toEqual(fresh);
    expect(old.updatedAt).toBe(NOW.getTime());
  });

  it('replays an undated answer at the time of the one before it, without clamping later dated ones to now', () => {
    const dated = { ...answer('5', '4'), kind: 'degree', day: dayKey(new Date(NOW.getTime() - 3 * DAY_MS)) };
    const undated = { ...answer('1', '3'), kind: 'degree' };
    const alone = adaptiveFromRecent([dated], NOW);
    const withUndated = adaptiveFromRecent([undated, dated], NOW);
    expect(scoreOf(withUndated, 'major', '5')).toBeCloseTo(scoreOf(alone, 'major', '5'));
    expect(scoreOf(withUndated, 'major', '1')).toBeGreaterThan(PRIOR);
  });

  it('learns from melody notes as from single degrees (#142), and ignores answers of other kinds', () => {
    expect(adaptiveFromRecent([{ ...answer('5', '4'), kind: 'melody' }], NOW)).toEqual(adaptiveFromRecent([{ ...answer('5', '4'), kind: 'degree' }], NOW));
    expect(adaptiveFromRecent([{ ...answer('5', '4'), kind: 'chord' }], NOW).scores).toEqual({});
  });

  it('replays the log oldest first, without decay when the days are unknown', () => {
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
    const next = recordOneAnswer(data, { mode: 'major', kind: 'degree', asked: '5', answered: '5' }, NOW, 1, 'high');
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

  it('updates the adaptive data for degree answers and melody notes, not for chords', () => {
    const melody = recordOneAnswer(emptyFunctionalData(), { mode: 'major', kind: 'melody', asked: '5', answered: '3' }, NOW);
    expect(melody.adaptive && scoreOf(melody.adaptive, 'major', '5')).toBeGreaterThan(PRIOR);
    const chord = recordOneAnswer(emptyFunctionalData(), { mode: 'major', kind: 'chord', asked: '5', answered: '3' }, NOW);
    expect(chord.adaptive).toBeUndefined();
  });

  it('is cleared by the statistics reset, which keeps the level', () => {
    let data = recordOneAnswer({ ...emptyFunctionalData(), level: 3 }, { mode: 'major', kind: 'degree', asked: '5', answered: '3' }, NOW, 3, 'high');
    expect(data.adaptive).toBeDefined();
    data = resetProgress(data);
    expect(data.adaptive).toBeUndefined();
    expect(data.level).toBe(3);
  });
});
