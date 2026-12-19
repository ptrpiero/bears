import { INTERVAL_IDS, isChooseIntervalId, isSingIntervalId, type IntervalId } from './intervals';
import { DIRECTIONS, type Direction } from './modes';
import { MAX_POINTS, type Points } from './score';
import type { Rng } from './question';
import type { Practice } from '../../settings/logic/settings';

/**
 * Adaptive learning: every `practice + interval + direction` item keeps an error score `e ∈ [0, 1]`
 * (exponential moving average of the misses). Weak items are asked more often, within hard limits,
 * so the user never gets stuck on a few intervals and the session keeps moving through the pool.
 */

/** Weight of the latest result in the moving average. */
export const ALPHA = 0.3;
/** Score of an item never asked, and the value old scores decay towards. */
export const PRIOR = 0.5;
/** Three days keeps systematic mistakes relevant between alternate-day sessions (~20% after a week). */
export const HALF_LIFE_DAYS = 3;
export const CONFUSION_FLOOR = 0.02;
export const CONFUSION_BETA = 0.5;
export const SHARE_WINDOW = 10;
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
  confusion?: Record<string, number>;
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

export function pairKey(item: Item, other: IntervalId): string {
  const a = item.intervalId;
  const pair = INTERVAL_IDS.indexOf(a) < INTERVAL_IDS.indexOf(other) ? [a, other] : [other, a];
  return `choose:${item.direction}:${pair.join(':')}`;
}

export function confusionOf(scores: AdaptiveScores, item: Item): number {
  if (!scores.confusion) return 0;
  let max = 0;
  for (const other of INTERVAL_IDS) max = Math.max(max, scores.confusion[pairKey(item, other)] ?? 0);
  return max;
}

function fade(pairs: Record<string, number>, key: string, factor: number) {
  const value = pairs[key]! * factor;
  if (value < CONFUSION_FLOOR) delete pairs[key];
  else pairs[key] = value;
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
  chosen?: IntervalId,
): AdaptiveScores {
  const decayed = decayScores(scores, now);
  const key = itemKey(practice, item);
  const previous = decayed.items[key] ?? PRIOR;
  const next = (1 - ALPHA) * previous + ALPHA * clamp01(miss);
  const confusion = { ...decayed.confusion };
  if (practice === 'choose') {
    if (miss && chosen && chosen !== item.intervalId) {
      const pair = pairKey(item, chosen);
      confusion[pair] = (1 - ALPHA) * (confusion[pair] ?? 0) + ALPHA;
    } else if (!miss) {
      for (const other of INTERVAL_IDS) {
        const pair = pairKey(item, other);
        if (pair in confusion) fade(confusion, pair, 1 - ALPHA);
      }
    }
  }
  return { updatedAt: now.getTime(), items: { ...decayed.items, [key]: next }, confusion };
}

/** Moves every score towards PRIOR according to the time elapsed since the last update. */
export function decayScores(scores: AdaptiveScores, now: Date): AdaptiveScores {
  const days = (now.getTime() - scores.updatedAt) / DAY_MS;
  if (!(days > 0)) return scores;
  const factor = 0.5 ** (days / HALF_LIFE_DAYS);
  const items: Record<string, number> = {};
  for (const [key, e] of Object.entries(scores.items)) items[key] = PRIOR + (e - PRIOR) * factor;
  const confusion = { ...scores.confusion };
  for (const key of Object.keys(confusion)) fade(confusion, key, factor);
  return { ...scores, updatedAt: now.getTime(), items, ...(scores.confusion && { confusion }) };
}

/** Weight of an error score before the share cap: 1 for e = 0, MAX_BOOST for e = 1. */
export function boost(e: number): number {
  return 1 + (MAX_BOOST - 1) * clamp01(e);
}

/**
 * Probabilities of a list of error scores: bounded boost, then no item above
 * `max(1/n, MAX_SHARE)`, the excess going to the others in proportion to their weight.
 */
export function itemWeights(errors: readonly number[], confusions: readonly number[] = []): number[] {
  const n = errors.length;
  if (n === 0) return [];
  const cap = Math.max(1 / n, MAX_SHARE);
  const weights = errors.map((e, i) => Math.min(MAX_BOOST, boost(e) * (1 + CONFUSION_BETA * (confusions[i] ?? 0))));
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
  confusions: readonly number[] = [],
  due: readonly Item[] = [],
): Item {
  if (candidates.length === 0) throw new Error('No candidates');
  const probs = itemWeights(errors, confusions);
  if (candidates.length >= 2) {
    const last = recent.slice(1 - SHARE_WINDOW);
    const limit = SHARE_WINDOW * Math.max(MAX_SHARE, 1 / candidates.length);
    candidates.forEach((c, i) => {
      // For two items a strict 5/10 split becomes periodic. Balance the first five pairs
      // so repeating that sequence across the window boundary also respects MAX_REPEATS.
      const balance = candidates.length === 2 && last.length < SHARE_WINDOW - 1 && last.length % 2 && sameItem(c, last[last.length - 1]!);
      if (balance || isRepeatBlocked(c, last) || last.filter(r => sameItem(c, r)).length >= limit) probs[i] = 0;
    });
  }
  for (const review of due) {
    const index = candidates.findIndex(c => sameItem(c, review));
    if (index >= 0 && probs[index]! > 0) return candidates[index]!;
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

/** Item keys are `practice:interval:direction`; Unison is singing-only, compounds are listening-only. */
function isValidKey(key: string): boolean {
  const [practice, intervalId, direction, ...rest] = key.split(':');
  if (rest.length > 0 || !DIRECTIONS.some((d) => d === direction)) return false;
  if (practice === 'choose') return isChooseIntervalId(intervalId);
  if (practice === 'sing') return isSingIntervalId(intervalId);
  return false;
}

/** Validates scores read from localStorage: invalid entries are dropped. */
export function sanitizeScores(raw: unknown): AdaptiveScores {
  if (typeof raw !== 'object' || raw === null) return emptyScores();
  const r = raw as { updatedAt?: unknown; items?: unknown; confusion?: unknown };
  const updatedAt = typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) && r.updatedAt >= 0 ? r.updatedAt : 0;
  const items: Record<string, number> = {};
  if (typeof r.items === 'object' && r.items !== null) {
    for (const [key, e] of Object.entries(r.items as Record<string, unknown>)) {
      if (isValidKey(key) && typeof e === 'number' && Number.isFinite(e) && e >= 0 && e <= 1) items[key] = e;
    }
  }
  if (!r.confusion || typeof r.confusion !== 'object') return { updatedAt, items };
  const confusion: Record<string, number> = {};
  for (const [key, c] of Object.entries(r.confusion)) {
    const [practice, direction, a, b, ...rest] = key.split(':');
    if (practice !== 'choose' || rest.length || !DIRECTIONS.some(d => d === direction)) continue;
    if (!isChooseIntervalId(a) || !isChooseIntervalId(b) || INTERVAL_IDS.indexOf(a) >= INTERVAL_IDS.indexOf(b)) continue;
    if (typeof c === 'number' && c >= 0 && c <= 1) confusion[key] = c;
  }
  return { updatedAt, items, confusion };
}

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}
