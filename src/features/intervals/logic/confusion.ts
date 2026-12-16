/** Schedules a missed interval and the interval chosen in its place for review within the next few rounds. */
import { sameItem, type Item } from '../../../core/intervals/logic/adaptive';
import type { IntervalId } from '../../../core/intervals/logic/intervals';
import type { Rng } from '../../../core/intervals/logic/question';

export const CONFUSION_FIRST = [2, 3] as const;
export const CONFUSION_LAST = 5;

export interface Review {
  item: Item;
  due: number;
}

/** Absolute round numbers, so even skipped questions advance the queue. */
export function scheduleConfusion(queue: Review[], asked: Item, chosen: IntervalId, round: number, rng: Rng = Math.random) {
  const first = CONFUSION_FIRST[rng() < 0.5 ? 0 : 1];
  return [
    ...queue,
    { item: { intervalId: chosen, direction: asked.direction }, due: round + first },
    { item: asked, due: round + CONFUSION_LAST },
  ].sort((a, b) => a.due - b.due);
}

export function dueIntervals(queue: Review[], round: number): Item[] {
  return queue.filter(r => r.due <= round && round - r.due <= CONFUSION_LAST).map(r => r.item);
}

export function afterQuestion(queue: Review[], item: Item, round: number) {
  return queue.filter(r => r.due > round || (round - r.due < CONFUSION_LAST && !sameItem(r.item, item)));
}
