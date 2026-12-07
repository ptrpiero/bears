import { isChooseIntervalId, isIntervalId, type IntervalId } from './intervals';
import { DIRECTIONS, type Direction } from './modes';
import { MAX_POINTS, type Points } from './score';
import type { Rng } from './question';
import type { Practice } from '../storage';

/**
 * Adaptive learning: every `practice + interval + direction` item keeps an error score `e ∈ [0, 1]`
 * (exponential moving average of the misses). Weak items are asked more often, within hard limits,
 * so the user never gets stuck on a few intervals and the session keeps moving through the pool.
 */

/** Weight of the latest result in the moving average. */
export const ALPHA = 0.3;
/** Score of an item never asked, and the value old scores decay towards. */
export const PRIOR = 0.5;
/** Days after which a score is halfway back to PRIOR. */
export const HALF_LIFE_DAYS = 1;
/** The weakest item (e = 1) is at most this many times as likely as a mastered one (e = 0). */
export const MAX_BOOST = 3;
/** Largest share of the probability one item can get (unless the pool is smaller than 1 / MAX_SHARE). */
export const MAX_SHARE = 0.4;
/** The same item is never asked more than this many times in a row (pools of at least 2 items). */
export const MAX_REPEATS = 2;

const DAY_MS = 86_400_000;

export interface Item {
  intervalId: IntervalId;
  direction: Direction;
}

export interface AdaptiveScores {
  /** Time of the last update or decay (ms since the epoch). */
  updatedAt: number;
  /** Error score per item key (`itemKey`). */
  items: Record<string, number>;
}

export function emptyScores(now = 0): AdaptiveScores {
  return { updatedAt: now, items: {} };
}

export function itemKey(practice: Practice, item: Item): string {
  return `${practice}:${item.intervalId}:${item.direction}`;
}

export function sameItem(a: Item, b: Item): boolean {
  return a.intervalId === b.intervalId && a.direction === b.direction;
}

/** Listening: 0 when right, 1 when wrong. */
export function chooseMiss(correct: boolean): number {
  return correct ? 0 : 1;
}

/** Singing: 3 points → 0, 2 → 0.33, 1 → 0.67, 0 → 1. */
export function singMiss(points: Points): number {
  return 1 - points / MAX_POINTS;
}

export function scoreOf(scores: AdaptiveScores, practice: Practice, item: Item): number {
  return scores.items[itemKey(practice, item)] ?? PRIOR;
}

/**
 * Records one result (`miss` in [0, 1]) for an item. Every score is first decayed for the time
 * elapsed since the last update, so a session left open for days does not keep old mistakes.
 */
export function updateScore(
  scores: AdaptiveScores,
  practice: Practice,
  item: Item,
  miss: number,
  now: Date,
): AdaptiveScores {
  const decayed = decayScores(scores, now);
  const key = itemKey(practice, item);
  const previous = decayed.items[key] ?? PRIOR;
  const next = (1 - ALPHA) * previous + ALPHA * clamp01(miss);
  return { updatedAt: now.getTime(), items: { ...decayed.items, [key]: next } };
}

/** Moves every score towards PRIOR according to the time elapsed since the last update. */
export function decayScores(scores: AdaptiveScores, now: Date): AdaptiveScores {
  const days = (now.getTime() - scores.updatedAt) / DAY_MS;
  if (!(days > 0)) return scores;
  const factor = 0.5 ** (days / HALF_LIFE_DAYS);
  const items: Record<string, number> = {};
  for (const [key, e] of Object.entries(scores.items)) items[key] = PRIOR + (e - PRIOR) * factor;
  return { updatedAt: now.getTime(), items };
}

/** Weight of an error score before the share cap: 1 for e = 0, MAX_BOOST for e = 1. */
export function boost(e: number): number {
  return 1 + (MAX_BOOST - 1) * clamp01(e);
}

/**
 * Probabilities of a list of error scores: bounded boost, then no item above
 * `max(1/n, MAX_SHARE)`, the excess going to the others in proportion to their weight.
 */
export function itemWeights(errors: readonly number[]): number[] {
  const n = errors.length;
  if (n === 0) return [];
  const cap = Math.max(1 / n, MAX_SHARE);
  const weights = errors.map(boost);
  const probs = new Array<number>(n).fill(0);
  const capped = new Array<boolean>(n).fill(false);
  let budget = 1;
  // Water-filling: each pass caps at least one more item, so at most n passes.
  for (let pass = 0; pass < n; pass++) {
    const free = weights.reduce((sum, w, i) => (capped[i] ? sum : sum + w), 0);
    let changed = false;
    for (let i = 0; i < n; i++) {
      if (capped[i]) continue;
      probs[i] = (budget * (weights[i] as number)) / free;
    }
    for (let i = 0; i < n; i++) {
      if (!capped[i] && (probs[i] as number) > cap + 1e-12) {
        capped[i] = true;
        probs[i] = cap;
        budget -= cap;
        changed = true;
      }
    }
    if (!changed) break;
  }
  return probs;
}

/** True when `item` was asked MAX_REPEATS times in a row just now (`recent`: oldest first). */
export function isRepeatBlocked(item: Item, recent: readonly Item[]): boolean {
  if (recent.length < MAX_REPEATS) return false;
  return recent.slice(-MAX_REPEATS).every((r) => sameItem(r, item));
}

/**
 * Picks one item with the adaptive probabilities. With equal scores the choice is uniform.
 * An item just asked MAX_REPEATS times in a row is skipped when there is any alternative.
 */
export function pickItem(
  candidates: readonly Item[],
  errors: readonly number[],
  recent: readonly Item[],
  rng: Rng,
): Item {
  if (candidates.length === 0) throw new Error('No candidates');
  const probs = itemWeights(errors);
  if (candidates.length >= 2) {
    candidates.forEach((c, i) => {
      if (isRepeatBlocked(c, recent)) probs[i] = 0;
    });
  }
  const total = probs.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < candidates.length; i++) {
    const p = probs[i] as number;
    if (p <= 0) continue;
    if (r < p) return candidates[i] as Item;
    r -= p;
  }
  // Rounding with rng() close to 1: last item that can be chosen.
  for (let i = candidates.length - 1; i >= 0; i--) if ((probs[i] as number) > 0) return candidates[i] as Item;
  return candidates[candidates.length - 1] as Item;
}

/** Item keys are `practice:interval:direction`; listening never has the unison. */
function isValidKey(key: string): boolean {
  const [practice, intervalId, direction, ...rest] = key.split(':');
  if (rest.length > 0 || !DIRECTIONS.some((d) => d === direction)) return false;
  if (practice === 'choose') return isChooseIntervalId(intervalId);
  if (practice === 'sing') return isIntervalId(intervalId);
  return false;
}

/** Validates scores read from localStorage: invalid entries are dropped. */
export function sanitizeScores(raw: unknown): AdaptiveScores {
  if (typeof raw !== 'object' || raw === null) return emptyScores();
  const r = raw as { updatedAt?: unknown; items?: unknown };
  const updatedAt = typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) && r.updatedAt >= 0 ? r.updatedAt : 0;
  const items: Record<string, number> = {};
  if (typeof r.items === 'object' && r.items !== null) {
    for (const [key, e] of Object.entries(r.items as Record<string, unknown>)) {
      if (isValidKey(key) && typeof e === 'number' && Number.isFinite(e) && e >= 0 && e <= 1) items[key] = e;
    }
  }
  return { updatedAt, items };
}

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}
