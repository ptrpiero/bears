import { describe, expect, it } from 'vitest';
import { appendRecent, emptyFunctionalData, type RecentAnswer } from './data';
import type { DegreeId } from './degrees';
import { FUNCTIONAL_LEVELS } from './levels';
import {
  isLevelMastered,
  levelUpFor,
  MASTERY_MIN_ANSWERS,
  MASTERY_MIN_RIGHT,
  MASTERY_WINDOW,
  pickFunctionalSuggestion,
} from './mastery';

/** A logged answer at `level` (default 1). */
function entry(asked: DegreeId, answered: DegreeId = asked, level = 1): RecentAnswer {
  return { mode: 'major', kind: 'degree', asked, answered, right: asked === answered, level };
}

/** `rounds` full passes over `degrees` (default: level 1), every answer right, logged at `level`. */
function allRight(rounds: number, degrees: readonly DegreeId[] = FUNCTIONAL_LEVELS[1].degrees, level = 1): RecentAnswer[] {
  return Array.from({ length: rounds }, () => degrees.map((d) => entry(d, d, level))).flat();
}

describe('isLevelMastered', () => {
  it('passes with every degree right and enough answers', () => {
    expect(isLevelMastered(allRight(Math.ceil(MASTERY_MIN_ANSWERS / 3)), 1)).toBe(true);
  });

  it('needs at least MASTERY_MIN_ANSWERS answers in the level', () => {
    // MASTERY_MIN_RIGHT rounds of 3 = 18 answers: every degree has enough right ones, but the level has fewer than 20.
    const few = allRight(MASTERY_MIN_RIGHT);
    expect(few.length).toBeLessThan(MASTERY_MIN_ANSWERS);
    expect(isLevelMastered(few, 1)).toBe(false);
    expect(isLevelMastered([...few, entry('1'), entry('3')], 1)).toBe(true);
  });

  it('cannot be mastered by always answering one degree (precision)', () => {
    const cycle: DegreeId[] = ['1', '3', '5'];
    const always5 = Array.from({ length: 30 }, (_, i) => entry(cycle[i % 3] as DegreeId, '5'));
    expect(isLevelMastered(always5, 1)).toBe(false);
  });

  it('fails on precision alone: recall passes everywhere but "5" is answered wrongly too often', () => {
    const misses = [entry('1', '5'), entry('1', '5'), entry('3', '5'), entry('3', '5')];
    // Recall of 1 and 3 is 6 of 8 and 5 is never missed when asked; of the last 8 "5" answers only 4 are right.
    expect(isLevelMastered([...allRight(10), ...misses], 1)).toBe(false);
    expect(isLevelMastered([...allRight(10), ...misses.slice(0, 2)], 1)).toBe(true);
  });

  it('fails on a single weak degree', () => {
    const weak = [...allRight(10, ['1', '5']), ...Array.from({ length: 8 }, () => entry('3', '1'))];
    expect(isLevelMastered(weak, 1)).toBe(false);
  });

  it('looks only at the last MASTERY_WINDOW of each degree: recent errors count, old ones fade', () => {
    const base = allRight(10);
    const misses = (n: number) => Array.from({ length: n }, () => entry('3', '1'));
    expect(isLevelMastered([...base, ...misses(MASTERY_WINDOW - MASTERY_MIN_RIGHT + 1)], 1)).toBe(false);
    // Exactly the allowed number of misses still passes.
    expect(isLevelMastered([...base, ...misses(MASTERY_WINDOW - MASTERY_MIN_RIGHT)], 1)).toBe(true);
    // Right answers push the misses out of the window.
    const faded = [...base, ...misses(MASTERY_WINDOW), ...allRight(MASTERY_WINDOW)];
    expect(isLevelMastered(faded, 1)).toBe(true);
  });

  it('counts only the answers logged at the level: lower levels and entries without a level count for nothing', () => {
    const level2 = FUNCTIONAL_LEVELS[2].degrees;
    const atLevel2 = allRight(MASTERY_MIN_RIGHT, level2, 2);
    expect(atLevel2.length).toBeGreaterThanOrEqual(MASTERY_MIN_ANSWERS);
    expect(isLevelMastered(atLevel2, 2)).toBe(true);
    // The same answers logged at level 1 (or before levels were logged) do not master level 2.
    expect(isLevelMastered(allRight(MASTERY_MIN_RIGHT, level2, 1), 2)).toBe(false);
    expect(isLevelMastered(atLevel2.map((e): RecentAnswer => ({ asked: e.asked, answered: e.answered, right: e.right, mode: e.mode, kind: e.kind })), 2)).toBe(false);
    // Level 1 answers do not fill the windows of level 2 either.
    expect(isLevelMastered([...allRight(10), ...allRight(MASTERY_MIN_RIGHT - 1, ['2', '4'], 2)], 2)).toBe(false);
    expect(isLevelMastered([...allRight(10), ...allRight(MASTERY_MIN_RIGHT, ['2', '4'], 2)], 2)).toBe(false);
  });

  it('ignores answers of another mode and levels that do not exist', () => {
    const minor = allRight(10).map((e): RecentAnswer => ({ ...e, mode: 'minor' }));
    expect(isLevelMastered(minor, 1)).toBe(false);
    expect(isLevelMastered(allRight(10), 99)).toBe(false);
  });

  it('works on the log the store keeps', () => {
    const data = allRight(10).reduce((d, e) => ({ ...d, recent: appendRecent(d.recent, e) }), emptyFunctionalData());
    expect(isLevelMastered(data.recent, 1)).toBe(true);
  });
});

describe('levelUpFor', () => {
  it('offers the next level once the level is mastered', () => {
    expect(levelUpFor(allRight(10), 1)).toBe(2);
    expect(levelUpFor(allRight(2), 1)).toBeNull();
  });

  it('never offers anything at the last level', () => {
    const log = allRight(MASTERY_MIN_RIGHT, FUNCTIONAL_LEVELS[3].degrees, 3);
    expect(isLevelMastered(log, 3)).toBe(true);
    expect(levelUpFor(log, 3)).toBeNull();
  });
});

describe('pickFunctionalSuggestion', () => {
  it('shows the next level only once the round is over', () => {
    expect(pickFunctionalSuggestion(null, 2, false)).toBeNull();
    expect(pickFunctionalSuggestion(null, 2, true)).toEqual({ level: 2, kind: 'up' });
    expect(pickFunctionalSuggestion(null, null, true)).toBeNull();
  });

  it('lets the lower level win (phase 2)', () => {
    expect(pickFunctionalSuggestion(1, 3, true)).toEqual({ level: 1, kind: 'down' });
  });
});
