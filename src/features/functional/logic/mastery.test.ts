import { describe, expect, it } from 'vitest';
import { appendRecent, emptyFunctionalData, type RecentAnswer } from './data';
import type { DegreeId } from '../../../core/music/logic/degrees';
import type { Position } from './degrees';
import { FUNCTIONAL_LEVEL_IDS, FUNCTIONAL_LEVELS } from './levels';
import {
  isLevelMastered,
  LEVEL_DOWN_MIN_WRONG,
  LEVEL_DOWN_WINDOW,
  currentStint,
  levelDownFor,
  LOWER_LEVEL,
  levelUpFor,
  MASTERY_MIN_ANSWERS,
  MASTERY_MIN_PER_POSITION,
  MASTERY_MIN_RIGHT,
  MASTERY_WINDOW,
  nextLevelProgress,
  pickFunctionalSuggestion,
} from './mastery';

/** A logged answer at `level` (default 1), in the level's mode. */
function entry(asked: DegreeId, answered: DegreeId = asked, level = 1): RecentAnswer {
  const mode = FUNCTIONAL_LEVELS[level as keyof typeof FUNCTIONAL_LEVELS]?.mode ?? 'major';
  return { mode, kind: 'degree', asked, answered, right: asked === answered, level };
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

describe('wide register mastery (level 4)', () => {
  const degrees = FUNCTIONAL_LEVELS[4].degrees;
  /** `rounds` passes over the level's degrees, every answer right, each at `position`. */
  const at = (rounds: number, position: Position | undefined, skip?: DegreeId): RecentAnswer[] =>
    Array.from({ length: rounds }, () => degrees.filter((d) => d !== skip).map((d) => ({ ...entry(d, d, 4), ...(position && { position }) }))).flat();

  it('passes with enough right answers below and at or above the tonic for every degree', () => {
    expect(isLevelMastered([...at(MASTERY_MIN_PER_POSITION, 'low'), ...at(MASTERY_MIN_PER_POSITION, 'high')], 4)).toBe(true);
    expect(levelUpFor([...at(MASTERY_MIN_PER_POSITION, 'low'), ...at(MASTERY_MIN_PER_POSITION, 'high')], 4)).toBe(5);
  });

  it('fails when one degree has fewer low or fewer high right answers', () => {
    const enough = [...at(MASTERY_MIN_PER_POSITION, 'low'), ...at(MASTERY_MIN_PER_POSITION, 'high')];
    expect(isLevelMastered(enough, 4)).toBe(true);
    // One low answer less per degree, one high more: the D5 rule (6 of 8 right) holds, the split does not.
    const fewLow = [...at(MASTERY_MIN_PER_POSITION - 1, 'low'), ...at(MASTERY_MIN_PER_POSITION + 1, 'high')];
    expect(isLevelMastered(fewLow, 4)).toBe(false);
    const fewHigh = [...at(MASTERY_MIN_PER_POSITION + 1, 'low'), ...at(MASTERY_MIN_PER_POSITION - 1, 'high')];
    expect(isLevelMastered(fewHigh, 4)).toBe(false);
    // A single degree short of high answers is enough to fail.
    const oneShort = [...at(MASTERY_MIN_PER_POSITION, 'low'), ...at(MASTERY_MIN_PER_POSITION, 'high', '5'), ...at(MASTERY_MIN_PER_POSITION - 1, 'high').filter((e) => e.asked === '5')];
    expect(isLevelMastered(oneShort, 4)).toBe(false);
  });

  it('judges each position on its latest questions: old hits on one side do not outlast recent misses', () => {
    const enough = [...at(MASTERY_MIN_PER_POSITION, 'low'), ...at(MASTERY_MIN_PER_POSITION, 'high')];
    const missesLow = Array.from({ length: MASTERY_WINDOW }, (): RecentAnswer => ({ ...entry('3', '1', 4), position: 'low' }));
    expect(isLevelMastered([...enough, ...missesLow], 4)).toBe(false);
  });

  it('counts wrong answers for nothing and entries without a position for neither side', () => {
    const noPosition = [...at(MASTERY_MIN_PER_POSITION, 'low'), ...at(MASTERY_MIN_PER_POSITION, undefined)];
    expect(isLevelMastered(noPosition, 4)).toBe(false);
    const wrongHigh = [...at(MASTERY_MIN_PER_POSITION, 'low'), ...at(MASTERY_MIN_PER_POSITION, 'high').map((e) => ({ ...e, answered: '2' as DegreeId, right: false }))];
    expect(isLevelMastered(wrongHigh, 4)).toBe(false);
  });

  it('does not ask for the split at narrow levels', () => {
    expect(isLevelMastered(allRight(10), 1)).toBe(true);
    expect(isLevelMastered(allRight(MASTERY_MIN_RIGHT, FUNCTIONAL_LEVELS[3].degrees, 3), 3)).toBe(true);
  });
});

describe('levelUpFor', () => {
  it('offers the next level once the level is mastered', () => {
    expect(levelUpFor(allRight(10), 1)).toBe(2);
    expect(levelUpFor(allRight(2), 1)).toBeNull();
  });

  it('offers level 4 from level 3', () => {
    expect(levelUpFor(allRight(MASTERY_MIN_RIGHT, FUNCTIONAL_LEVELS[3].degrees, 3), 3)).toBe(4);
  });

  it('never offers anything at the last level', () => {
    const log = wideRight(8);
    expect(isLevelMastered(log, 8)).toBe(true);
    expect(levelUpFor(log, 8)).toBeNull();
  });
});

/** Every degree of a wide `level` right `MASTERY_MIN_RIGHT` times below the tonic and as many at or above it. */
function wideRight(level: 4 | 7 | 8): RecentAnswer[] {
  return (['low', 'high'] as const).flatMap((position) =>
    Array.from({ length: Math.max(MASTERY_MIN_RIGHT, MASTERY_MIN_PER_POSITION) }, () =>
      FUNCTIONAL_LEVELS[level].degrees.map((d): RecentAnswer => ({ ...entry(d, d, level), position })),
    ).flat(),
  );
}

describe('chromatic levels (7 and 8)', () => {
  it('offers level 7 (major) from a mastered minor level 6, and level 8 from level 7', () => {
    expect(levelUpFor(allRight(MASTERY_MIN_RIGHT, FUNCTIONAL_LEVELS[6].degrees, 6), 6)).toBe(7);
    expect(wideRight(7).every((e) => e.mode === 'major')).toBe(true);
    expect(levelUpFor(wideRight(7), 7)).toBe(8);
  });

  it('needs both positions for every degree, the altered ones included', () => {
    const log = wideRight(7);
    expect(isLevelMastered(log, 7)).toBe(true);
    expect(isLevelMastered(log.filter((e) => !(e.asked === '#4' && e.position === 'low')), 7)).toBe(false);
    expect(isLevelMastered(log.filter((e) => e.asked !== 'b7'), 7)).toBe(false);
  });

  it('counts only major answers: a minor b7 from level 6 is not a chromatic one', () => {
    const log = wideRight(7);
    expect(isLevelMastered(log.map((e) => (e.asked === 'b7' ? { ...e, mode: 'minor' as const } : e)), 7)).toBe(false);
  });

  it('cannot be mastered by answering 4 for the sharp 4 (precision of 4 and #4)', () => {
    const log = wideRight(7).map((e) => (e.asked === '#4' ? { ...e, answered: '4' as DegreeId, right: false } : e));
    expect(isLevelMastered(log, 7)).toBe(false);
  });

  it('steps down from level 8 to 7 and from level 7 to the major level 4, never to the minor level 6', () => {
    const wrong = (level: number) => Array.from({ length: LEVEL_DOWN_WINDOW }, () => entry('#4', '4', level));
    expect(levelDownFor(wrong(8), 8)).toBe(7);
    expect(levelDownFor(wrong(7), 7)).toBe(4);
  });
});

describe('minor levels (5 and 6)', () => {
  it('offers level 5 from level 4, level 6 from level 5, in minor, narrow: no position split', () => {
    const log5 = allRight(MASTERY_MIN_RIGHT, FUNCTIONAL_LEVELS[5].degrees, 5);
    expect(log5.every((e) => e.mode === 'minor' && e.position === undefined)).toBe(true);
    expect(isLevelMastered(log5, 5)).toBe(true);
    expect(levelUpFor(log5, 5)).toBe(6);
    const wide = (['low', 'high'] as const).flatMap((position) =>
      Array.from({ length: MASTERY_MIN_PER_POSITION }, () => FUNCTIONAL_LEVELS[4].degrees.map((d): RecentAnswer => ({ ...entry(d, d, 4), position }))).flat(),
    );
    expect(levelUpFor(wide, 4)).toBe(5);
  });

  it('needs every degree of the level, the flat ones included, and counts only minor answers', () => {
    const degrees = FUNCTIONAL_LEVELS[6].degrees;
    const log = allRight(MASTERY_MIN_RIGHT, degrees, 6);
    expect(isLevelMastered(log, 6)).toBe(true);
    expect(isLevelMastered(log.filter((e) => e.asked !== 'b6'), 6)).toBe(false);
    expect(isLevelMastered(log.map((e) => ({ ...e, mode: 'major' as const })), 6)).toBe(false);
  });

  it('cannot be mastered by answering the raised 7 for the flat 7 (precision of 7 and b7)', () => {
    const degrees = FUNCTIONAL_LEVELS[6].degrees;
    const log = allRight(MASTERY_MIN_RIGHT, degrees, 6).map((e) => (e.asked === 'b7' ? { ...e, answered: '7' as DegreeId, right: false } : e));
    expect(isLevelMastered(log, 6)).toBe(false);
  });
});

describe('levelDownFor', () => {
  /** `wrong` wrong answers then right ones, `LEVEL_DOWN_WINDOW` in all (the wrong ones the oldest), logged at `level`. */
  const window = (wrong: number, level = 2): RecentAnswer[] =>
    Array.from({ length: LEVEL_DOWN_WINDOW }, (_, i) => (i < wrong ? entry('2', '1', level) : entry('1', '1', level)));

  it('offers the previous level at the minimum number of wrong answers, nothing below it', () => {
    expect(levelDownFor(window(LEVEL_DOWN_MIN_WRONG - 1), 2)).toBeNull();
    expect(levelDownFor(window(LEVEL_DOWN_MIN_WRONG), 2)).toBe(1);
    expect(levelDownFor(window(LEVEL_DOWN_MIN_WRONG), 3)).toBeNull();
    expect(levelDownFor(window(LEVEL_DOWN_MIN_WRONG, 3), 3)).toBe(2);
    expect(levelDownFor(window(LEVEL_DOWN_MIN_WRONG, 4), 4)).toBe(3);
  });

  it('steps down through the minor levels and from the first minor level back to level 4', () => {
    expect(levelDownFor(window(LEVEL_DOWN_MIN_WRONG, 6), 6)).toBe(5);
    expect(levelDownFor(window(LEVEL_DOWN_MIN_WRONG, 5), 5)).toBe(4);
  });

  it('pins the lower level of every level: the previous one, except 7 back to the major level 4', () => {
    expect(FUNCTIONAL_LEVEL_IDS.map((level) => LOWER_LEVEL[level])).toEqual([null, 1, 2, 3, 4, 5, 4, 7]);
    for (const level of FUNCTIONAL_LEVEL_IDS) {
      const lower = LOWER_LEVEL[level];
      if (lower !== null) expect(FUNCTIONAL_LEVELS[lower].mode === FUNCTIONAL_LEVELS[level].mode || level === 5).toBe(true);
    }
  });

  it('never offers anything at level 1 or at a level that does not exist', () => {
    expect(levelDownFor(window(LEVEL_DOWN_WINDOW, 1), 1)).toBeNull();
    expect(levelDownFor(window(LEVEL_DOWN_WINDOW, 99), 99)).toBeNull();
  });

  it('looks only at the latest window: old errors fade', () => {
    const old = window(LEVEL_DOWN_WINDOW);
    expect(levelDownFor(old, 2)).toBe(1);
    expect(levelDownFor([...old, ...window(0)], 2)).toBeNull();
  });

  it('counts only the current stint: errors from before a stay at another level, or without a level, count for nothing', () => {
    const bad = window(LEVEL_DOWN_WINDOW);
    expect(levelDownFor(bad, 3)).toBeNull();
    expect(levelDownFor([...bad, ...window(0, 3)], 3)).toBeNull();
    expect(levelDownFor(bad.map((e): RecentAnswer => ({ asked: e.asked, answered: e.answered, right: e.right, mode: e.mode, kind: e.kind })), 2)).toBeNull();
    // Going down, answering a round there and coming back: the old errors at level 2 are not evidence any more.
    expect(levelDownFor([...bad, entry('1', '1', 1), ...window(1, 2).slice(-1)], 2)).toBeNull();
    // Accepting the lower level and answering one round offers nothing at it either.
    expect(levelDownFor([...bad, entry('1', '1', 1)], 1)).toBeNull();
    // Returning days later: nothing until a full window of new answers, and then only the new ones count.
    const back = [...bad, ...window(0, 1), ...window(LEVEL_DOWN_MIN_WRONG - 1)];
    expect(levelDownFor(back, 2)).toBeNull();
    expect(levelDownFor([...bad, ...window(0, 1), ...window(LEVEL_DOWN_MIN_WRONG)], 2)).toBe(1);
  });

  it('needs a full window of answers in the stint', () => {
    expect(levelDownFor(window(LEVEL_DOWN_WINDOW).slice(-(LEVEL_DOWN_WINDOW - 1)), 2)).toBeNull();
    expect(levelDownFor(window(LEVEL_DOWN_MIN_WRONG).slice(0, LEVEL_DOWN_MIN_WRONG), 2)).toBeNull();
  });

  it('reads the same evidence as the level-up: the level mode and degrees', () => {
    const minor = window(LEVEL_DOWN_WINDOW).map((e): RecentAnswer => ({ ...e, mode: 'minor' }));
    expect(levelDownFor(minor, 2)).toBeNull();
    const outside = window(LEVEL_DOWN_WINDOW).map((e): RecentAnswer => ({ ...e, asked: '7', answered: '6' }));
    expect(levelDownFor(outside, 2)).toBeNull();
  });

  it('can co-exist with a mastered level: both rules are non-null and the lower wins', () => {
    const degrees = FUNCTIONAL_LEVELS[2].degrees;
    const wrong = degrees.slice(0, LEVEL_DOWN_MIN_WRONG - 1).map((d, i) => entry(d, degrees[i + 1] as DegreeId, 2));
    const log = [...allRight(MASTERY_WINDOW, degrees, 2), ...wrong, entry('5', '1', 2)];
    expect(levelUpFor(log, 2)).toBe(3);
    expect(levelDownFor(log, 2)).toBe(1);
    expect(pickFunctionalSuggestion(levelDownFor(log, 2), levelUpFor(log, 2), true)).toEqual({ level: 1, kind: 'down' });
  });
});

describe('currentStint', () => {
  it('is the trailing run logged at the level', () => {
    const log = [entry('1', '1', 2), entry('3', '3', 1), entry('1', '1', 2), entry('5', '5', 2)];
    expect(currentStint(log, 2)).toEqual(log.slice(2));
    expect(currentStint(log, 1)).toEqual([]);
    expect(currentStint([], 2)).toEqual([]);
  });

  it('skips the entries without a level: a custom set leaves the stint as it was', () => {
    const noLevel: RecentAnswer = { mode: 'major', kind: 'degree', asked: '1', answered: '1', right: true };
    const log = [entry('1', '1', 2), noLevel, entry('3', '3', 2)];
    expect(currentStint(log, 2)).toEqual([log[0], log[2]]);
  });

  it('keeps mastery evidence of an earlier stint out: going down and up again starts afresh', () => {
    const mastered = allRight(10);
    expect(isLevelMastered(mastered, 1)).toBe(true);
    expect(isLevelMastered([...mastered, entry('1', '1', 2), ...allRight(2)], 1)).toBe(false);
    expect(isLevelMastered([...mastered, entry('1', '1', 2), ...allRight(10)], 1)).toBe(true);
  });
});

describe('pickFunctionalSuggestion', () => {
  it('shows the next level only once the round is over', () => {
    expect(pickFunctionalSuggestion(null, 2, false)).toBeNull();
    expect(pickFunctionalSuggestion(null, 2, true)).toEqual({ level: 2, kind: 'up' });
    expect(pickFunctionalSuggestion(null, null, true)).toBeNull();
  });

  it('lets the lower level win and never shows both', () => {
    expect(pickFunctionalSuggestion(1, 3, true)).toEqual({ level: 1, kind: 'down' });
    expect(pickFunctionalSuggestion(1, 3, false)).toEqual({ level: 1, kind: 'down' });
  });
});

describe('nextLevelProgress', () => {
  it('fills with the answers of the stint, up to the least that can master the level', () => {
    expect(nextLevelProgress(allRight(5), 1)).toEqual({ value: 0.75, left: 5 });
    // Seven degrees need six right answers each: 42, more than the least for any level.
    const level3 = allRight(3, FUNCTIONAL_LEVELS[3].degrees, 3);
    expect(nextLevelProgress(level3, 3)).toEqual({ value: 0.5, left: 21 });
  });

  it('is not full while a degree is missing, and full once the level is mastered', () => {
    const noFive = Array.from({ length: 30 }, (_, i) => entry(i % 2 ? '1' : '3'));
    expect(nextLevelProgress(noFive, 1)).toEqual({ value: 0.95, left: null });
    expect(nextLevelProgress(allRight(7), 1)).toEqual({ value: 1, left: null });
  });

  it('is nothing before the first answer of the stint and at the last level', () => {
    expect(nextLevelProgress([], 1)).toBeNull();
    expect(nextLevelProgress(allRight(7), 2)).toBeNull();
    expect(nextLevelProgress(allRight(7, FUNCTIONAL_LEVELS[8].degrees, 8), 8)).toBeNull();
    expect(nextLevelProgress(allRight(7), 99)).toBeNull();
  });
});
