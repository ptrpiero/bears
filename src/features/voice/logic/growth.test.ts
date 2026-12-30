import { describe, expect, it } from 'vitest';
import { firstGrowth, sanitizeGrowth, type Growth } from './data';
import { afterRun, moveTo, offered, stay } from './growth';

// Not Hold's goals: the rule takes any ladder.
const LADDER = ['major', 'minor'] as const;
type Rung = (typeof LADDER)[number];
const start = firstGrowth<Rung>(LADDER);
const [none, one, two, three] = [[false, false, false], [false, true, false], [true, false, true], [true, true, true]];
/** One run on each day, all landed. */
const succeed = (growth: Growth<Rung>, ...days: string[]) => days.reduce((g, day) => afterRun(g, LADDER, two!, day), growth);

describe('successful days and offers', () => {
  it('offers the next rung after two successful days, which need not be in a row', () => {
    expect(offered(start, LADDER)).toBeNull();
    const first = succeed(start, '2026-06-15');
    expect(offered(first, LADDER)).toBeNull();
    expect(offered(succeed(first, '2026-06-29'), LADDER)).toBe('minor');
  });

  it('counts a day with at least two of three turns landed in one run', () => {
    const before = succeed(start, '2026-06-15');
    expect(afterRun(before, LADDER, none!, '2026-06-16')).toBe(before);
    expect(afterRun(before, LADDER, one!, '2026-06-16')).toBe(before);
    // Two runs with one turn each are not a successful one.
    expect(offered(afterRun(before, LADDER, one!, '2026-06-16'), LADDER)).toBeNull();
    expect(offered(afterRun(before, LADDER, two!, '2026-06-16'), LADDER)).toBe('minor');
    expect(offered(afterRun(before, LADDER, three!, '2026-06-16'), LADDER)).toBe('minor');
  });

  it('takes each three turns as a run of its own when the exercise goes on', () => {
    const before = succeed(start, '2026-06-15');
    const day = (landed: readonly boolean[]) => afterRun(before, LADDER, landed, '2026-06-16');
    expect(offered(day([...none!, ...two!]), LADDER)).toBe('minor');
    expect(offered(day([...two!, ...none!]), LADDER)).toBe('minor');
    // Landed turns are never added up from one run to the next.
    expect(day([...one!, ...one!])).toBe(before);
    expect(day([false, false, true, true, false, false])).toBe(before);
    expect(day([...one!, ...one!, ...one!])).toBe(before);
  });

  it('counts several successful runs in a day once', () => {
    const once = succeed(start, '2026-06-15');
    expect(succeed(once, '2026-06-15')).toBe(once);
  });

  it('starts counting again at the level moved to, and offers nothing after the last', () => {
    const moved = moveTo(succeed(start, '2026-06-15', '2026-06-16'), 'minor');
    expect(moved.current).toBe('minor');
    expect(offered(moved, LADDER)).toBeNull();
    expect(offered(succeed(moved, '2026-06-17', '2026-06-18'), LADDER)).toBeNull();
    expect(moveTo(moved, 'minor')).toBe(moved);
  });

  it('counts a run at the new level also on the day it was accepted', () => {
    const more = ['a', 'b', 'c'] as const;
    const due = ['2026-06-15', '2026-06-16'].reduce((g, day) => afterRun(g, more, two!, day), firstGrowth(more));
    const moved = moveTo(due, 'b');
    const days = ['2026-06-16', '2026-06-17'].reduce((g, day) => afterRun(g, more, two!, day), moved);
    expect(offered(days, more)).toBe('c');
  });

  it('hides the offer after "Stay here" until two more successful days', () => {
    const stayed = stay(succeed(start, '2026-06-15', '2026-06-16'));
    expect(stayed.current).toBe('major');
    expect(offered(stayed, LADDER)).toBeNull();
    // The day already counted is not one more.
    expect(succeed(stayed, '2026-06-16')).toBe(stayed);
    const next = succeed(stayed, '2026-06-17');
    expect(offered(next, LADDER)).toBeNull();
    expect(offered(succeed(next, '2026-06-18'), LADDER)).toBe('minor');
  });
});

describe('a stored growth', () => {
  it('reads back what was saved', () => {
    for (const growth of [start, succeed(start, '2026-06-15', '2026-06-16'), stay(succeed(start, '2026-06-15', '2026-06-16')), moveTo(start, 'minor')]) {
      expect(sanitizeGrowth(JSON.parse(JSON.stringify(growth)), LADDER)).toEqual(growth);
    }
  });

  it.each([undefined, null, 7, 'x', [], { current: 'augmented', successDays: ['2026-06-15'] }])('reads %j as a new start', (raw) => {
    expect(sanitizeGrowth(raw, LADDER)).toEqual(start);
  });

  it('drops days that do not exist and repeated ones', () => {
    const growth = sanitizeGrowth({ current: 'major', successDays: ['2026-06-15', '2026-06-15', '2026-02-30', 4], stayedOn: 'x' }, LADDER);
    expect(growth).toEqual({ current: 'major', successDays: ['2026-06-15'], stayedOn: null });
  });
});
