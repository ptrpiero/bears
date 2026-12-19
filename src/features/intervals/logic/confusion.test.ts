import { describe, expect, it } from 'vitest';
import { seededRng } from '../../../test/rng';
import { emptyScores, isRepeatBlocked, MAX_SHARE, sameItem, SHARE_WINDOW, type Item } from '../../../core/intervals/logic/adaptive';
import { afterQuestion, CONFUSION_FIRST, CONFUSION_LAST, dueIntervals, scheduleConfusion } from './confusion';
import { generateQuestion } from '../../../core/intervals/logic/question';

const asked: Item = { intervalId: 'P4', direction: 'descending' };
const chosen: Item = { intervalId: 'TT', direction: 'descending' };

describe('confusion reviews', () => {
  it('returns the choice first, then the question in its original direction', () => {
    const rng = seededRng(31);
    for (let i = 0; i < 50; i++) {
      let queue = scheduleConfusion([], asked, chosen.intervalId, 0, rng);
      const recent = [asked];
      expect(CONFUSION_FIRST).toContain(queue[0]?.due);
      for (let round = 1; round <= CONFUSION_LAST; round++) {
        const due = dueIntervals(queue, round);
        const q = generateQuestion({
          intervals: ['P4', 'TT', 'P5'], mode: 'mixed', rng, due,
          adaptive: { practice: 'choose', scores: emptyScores(), recent },
        });
        if (due.length && !isRepeatBlocked(due[0]!, recent)) expect(q).toMatchObject(due[0]!);
        recent.push(q);
        queue = afterQuestion(queue, q, round);
      }
    }
  });

  it('ignores early questions, consumes due draws even on skips and expires blocked reviews', () => {
    const queue = scheduleConfusion([], asked, 'TT', 1, () => 0);
    const first = queue[0]!.due;
    expect(afterQuestion(queue, chosen, first - 1)).toEqual(queue);
    expect(afterQuestion(queue, chosen, first)).toEqual(queue.slice(1));
    expect(dueIntervals(queue, first + CONFUSION_LAST + 1)).toEqual([asked]);
    expect(afterQuestion(queue, asked, 20)).toEqual([]);
  });

  it('skips unavailable reviews without blocking the next one', () => {
    const q = generateQuestion({
      intervals: ['P4', 'P5'], mode: 'descending', rng: seededRng(4),
      due: [chosen, { ...asked, direction: 'ascending' }, asked],
      adaptive: { practice: 'choose', scores: emptyScores(), recent: [] },
    });
    expect(q).toMatchObject(asked);
  });

  it.each([2, 3, 4])('respects the rolling share and repeat caps under constant review pressure (%i items)', n => {
    const recent: Item[] = [];
    const rng = seededRng(42);
    for (let i = 0; i < 300; i++) {
      const q = generateQuestion({
        intervals: (['P4', 'TT', 'P5', 'M3'] as const).slice(0, n), mode: 'descending', rng, due: [chosen, asked],
        adaptive: { practice: 'choose', scores: emptyScores(), recent },
      });
      expect(isRepeatBlocked(q, recent)).toBe(false);
      recent.push(q);
      expect(recent.slice(-SHARE_WINDOW).filter(r => sameItem(r, q)).length)
        .toBeLessThanOrEqual(SHARE_WINDOW * Math.max(MAX_SHARE, 1 / n));
    }
  });
});
