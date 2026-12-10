/**
 * Adaptive degree selection and confusion memory of the functional domain (musicologist §5.2, decision D7).
 * Its own code, like the interval domain's `logic/adaptive.ts` (which it must not import, decision D18) but keyed by
 * degree. Pure: time and randomness are injected.
 *
 * - **Error score.** Every `mode + degree` item keeps `e ∈ [0, 1]`, the exponential moving average (`ALPHA`) of the
 *   misses of that degree when it is asked; unasked items sit at `PRIOR`. The key is the mode and the degree
 *   (`degreeKey`: `major:5`, `minor:b3`): levels do not enter it, so a degree keeps its score as the level grows, and
 *   the major and minor `5` do not mix. Scores decay towards `PRIOR` with a half-life of `HALF_LIFE_DAYS`.
 * - **Confusion memory.** Asking `x` and hearing `y` (wrong) raises the symmetric pair `{x, y}` of that mode
 *   (`pairKey`, `c ∈ [0, 1]`, the same moving average); a right answer to `x` lowers every pair with `x`. Pairs decay
 *   to 0 with the same half-life.
 * - **Weights.** `w(d) = min(MAX_BOOST, boost(e_d) · (1 + CONFUSION_BETA · max c))`, then no degree above
 *   `max(1/n, MAX_SHARE)` of the probability (`degreeProbabilities`). They change only how often a degree of the
 *   level comes up, never the pool; `MAX_DEGREE_REPEATS` of `question.ts` still applies on top.
 * - **Schedule.** After a wrong `x → y` answer (`scheduleConfusion`) `y` is due `CONFUSION_FIRST` rounds later and `x`
 *   after it, no later than round `CONFUSION_LAST`; a due degree of the level is forced into the next question
 *   (`dueDegree`) unless the repeat rule forbids it, and asking it by chance settles it (`afterQuestion`). The queue
 *   lives in memory (it is about the next few rounds); the scores and pairs are stored (`AdaptiveData`, field
 *   `adaptive` of the functional data).
 *
 * `adaptiveFromRecent` starts the data from the recent log when none is stored. `sanitizeAdaptive` validates it field by field.
 */
import { CHROMATIC_DEGREES, isDegreeId, isMode, type DegreeId, type Mode } from './degrees';
import { pick, type Rng } from './random';

/** Weight of the latest result in the moving averages. */
export const ALPHA = 0.3;
/** Score of a degree never asked, and the value old scores decay towards. */
export const PRIOR = 0.5;
/** Days after which a score or a confusion is halfway back to its resting value. */
export const HALF_LIFE_DAYS = 1;
/** The weakest degree is at most this many times as likely as a mastered one, confusions included. */
export const MAX_BOOST = 3;
/** Largest share of the probability one degree can get (unless the pool is smaller than 1 / MAX_SHARE). */
export const MAX_SHARE = 0.4;
/** How much a confusion (`c = 1`) adds to a degree's weight, before the `MAX_BOOST` cap. */
export const CONFUSION_BETA = 0.5;
/** Confusions below this are dropped from the stored data. */
const CONFUSION_FLOOR = 0.02;
/** The first degree of a confusion (the one answered) is due this many rounds after it, at the earliest and the latest. */
export const CONFUSION_FIRST = { min: 2, max: 3 } as const;
/** The second degree (the one asked) is due after the first and at the latest this many rounds after the answer. */
export const CONFUSION_LAST = 5;

const DAY_MS = 86_400_000;

/** What the adaptive data needs of an answer. */
export interface AdaptiveAnswer {
  mode: Mode;
  asked: DegreeId;
  answered: DegreeId;
}

export interface AdaptiveData {
  /** Time of the last update or decay (ms since the epoch). */
  updatedAt: number;
  /** Error score per `degreeKey`. */
  scores: Record<string, number>;
  /** Confusion per `pairKey`. */
  confusion: Record<string, number>;
}

export function emptyAdaptive(now = 0): AdaptiveData {
  return { updatedAt: now, scores: {}, confusion: {} };
}

export function degreeKey(mode: Mode, degree: DegreeId): string {
  return `${mode}:${degree}`;
}

const order = (d: DegreeId) => CHROMATIC_DEGREES.indexOf(d);

/** The key of the unordered pair `{a, b}` in a mode: the lower degree first. */
export function pairKey(mode: Mode, a: DegreeId, b: DegreeId): string {
  return order(a) <= order(b) ? `${mode}:${a}:${b}` : `${mode}:${b}:${a}`;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function scoreOf(data: AdaptiveData, mode: Mode, degree: DegreeId): number {
  return data.scores[degreeKey(mode, degree)] ?? PRIOR;
}

/** The strongest confusion of `degree` with any other degree of the mode (0 when none). */
export function confusionOf(data: AdaptiveData, mode: Mode, degree: DegreeId): number {
  let max = 0;
  for (const other of CHROMATIC_DEGREES) {
    if (other !== degree) max = Math.max(max, data.confusion[pairKey(mode, degree, other)] ?? 0);
  }
  return max;
}

/** Moves every score towards `PRIOR` and every confusion towards 0 for the time elapsed since the last update. */
export function decayAdaptive(data: AdaptiveData, now: Date): AdaptiveData {
  const days = (now.getTime() - data.updatedAt) / DAY_MS;
  if (!(days > 0)) return data;
  const factor = 0.5 ** (days / HALF_LIFE_DAYS);
  const scores: Record<string, number> = {};
  for (const [key, e] of Object.entries(data.scores)) scores[key] = PRIOR + (e - PRIOR) * factor;
  const confusion: Record<string, number> = {};
  for (const [key, c] of Object.entries(data.confusion)) if (c * factor >= CONFUSION_FLOOR) confusion[key] = c * factor;
  return { updatedAt: now.getTime(), scores, confusion };
}

/** Records one answer given at `now`: the asked degree's score, and the confusions (raised when wrong, lowered when right). */
export function updateAdaptive(data: AdaptiveData, { mode, asked, answered }: AdaptiveAnswer, now: Date): AdaptiveData {
  const decayed = decayAdaptive(data, now);
  const miss = asked === answered ? 0 : 1;
  const key = degreeKey(mode, asked);
  const scores = { ...decayed.scores, [key]: (1 - ALPHA) * (decayed.scores[key] ?? PRIOR) + ALPHA * miss };
  const confusion: Record<string, number> = {};
  const raised = miss ? pairKey(mode, asked, answered) : null;
  for (const [k, c] of Object.entries(decayed.confusion)) {
    // A right answer to `asked` lowers every pair it is in.
    const [pairMode, a, b] = k.split(':');
    const lowered = !miss && pairMode === mode && (a === asked || b === asked);
    const next = lowered ? (1 - ALPHA) * c : c;
    if (k !== raised && next >= CONFUSION_FLOOR) confusion[k] = next;
  }
  if (raised) confusion[raised] = (1 - ALPHA) * (decayed.confusion[raised] ?? 0) + ALPHA;
  return { updatedAt: now.getTime(), scores, confusion };
}

/** The data a log of answers (oldest first) would have built, with no decay: what starts the data when none is stored. */
export function adaptiveFromRecent(recent: readonly (AdaptiveAnswer & { kind?: string })[], now: Date): AdaptiveData {
  return recent.reduce(
    (data, entry) => (entry.kind === undefined || entry.kind === 'degree' ? updateAdaptive(data, entry, now) : data),
    emptyAdaptive(now.getTime()),
  );
}

/** Weight of a degree: its boosted score and its strongest confusion, within `MAX_BOOST`. */
export function degreeWeight(e: number, confusion: number): number {
  return Math.min(MAX_BOOST, (1 + (MAX_BOOST - 1) * clamp01(e)) * (1 + CONFUSION_BETA * clamp01(confusion)));
}

/**
 * Probabilities of `degrees` (the choices of a question): the weights, then no degree above `max(1/n, MAX_SHARE)`,
 * the excess going to the others in proportion to their weight. Uniform with equal weights.
 */
export function degreeProbabilities(data: AdaptiveData, mode: Mode, degrees: readonly DegreeId[], now: Date): number[] {
  const current = decayAdaptive(data, now);
  const n = degrees.length;
  const weights = degrees.map((d) => degreeWeight(scoreOf(current, mode, d), confusionOf(current, mode, d)));
  const cap = Math.max(1 / n, MAX_SHARE);
  const probs = new Array<number>(n).fill(0);
  const capped = new Array<boolean>(n).fill(false);
  let budget = 1;
  // Water-filling: each pass caps at least one more degree, so at most n passes.
  for (let pass = 0; pass < n; pass++) {
    const free = weights.reduce((sum, w, i) => (capped[i] ? sum : sum + w), 0);
    for (let i = 0; i < n; i++) if (!capped[i]) probs[i] = (budget * (weights[i] as number)) / free;
    let changed = false;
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

/** A degree to bring back: asked by round `due`. */
export interface DueDegree {
  mode: Mode;
  degree: DegreeId;
  due: number;
}

/** The confusion schedule: the rounds asked so far in this exercise and what is due. In memory only. */
export interface ConfusionQueue {
  round: number;
  entries: readonly DueDegree[];
}

export const EMPTY_QUEUE: ConfusionQueue = { round: 0, entries: [] };

/** After a wrong answer to the question of the current round: `answered` is due soon, then `asked`. Right answers change nothing. */
export function scheduleConfusion(queue: ConfusionQueue, { mode, asked, answered }: AdaptiveAnswer, rng: Rng): ConfusionQueue {
  if (asked === answered) return queue;
  const first = pick(
    Array.from({ length: CONFUSION_FIRST.max - CONFUSION_FIRST.min + 1 }, (_, i) => CONFUSION_FIRST.min + i),
    rng,
  );
  const second = pick(
    Array.from({ length: CONFUSION_LAST - first }, (_, i) => first + 1 + i),
    rng,
  );
  const keep = queue.entries.filter((e) => !(e.mode === mode && (e.degree === asked || e.degree === answered)));
  return {
    round: queue.round,
    entries: [...keep, { mode, degree: answered, due: queue.round + first }, { mode, degree: asked, due: queue.round + second }],
  };
}

/** The most overdue scheduled degree that is in `degrees` (the level's, in `mode`) and due by the next round, or null. */
export function dueDegree(queue: ConfusionQueue, mode: Mode, degrees: readonly DegreeId[]): DegreeId | null {
  const next = queue.round + 1;
  const due = queue.entries.filter((e) => e.mode === mode && degrees.includes(e.degree) && e.due <= next).sort((a, b) => a.due - b.due);
  return due[0]?.degree ?? null;
}

/** Counts the question just generated: asking a scheduled degree settles it, and entries long overdue are dropped. */
export function afterQuestion(queue: ConfusionQueue, mode: Mode, degree: DegreeId): ConfusionQueue {
  const round = queue.round + 1;
  return {
    round,
    entries: queue.entries.filter((e) => !(e.mode === mode && e.degree === degree) && e.due + CONFUSION_LAST > round),
  };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isUnit(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1;
}

function validKey(key: string, parts: 2 | 3): boolean {
  const [mode, a, b, ...rest] = key.split(':');
  if (rest.length > 0 || !isMode(mode) || !isDegreeId(a)) return false;
  return parts === 2 ? b === undefined : isDegreeId(b) && order(a) < order(b);
}

/** Validates the stored field entry by entry (invalid keys and values are dropped); `undefined` when it is not an object. */
export function sanitizeAdaptive(raw: unknown): AdaptiveData | undefined {
  if (!isRecord(raw)) return undefined;
  const updatedAt = typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) && raw.updatedAt >= 0 ? raw.updatedAt : 0;
  const keep = (source: unknown, parts: 2 | 3) =>
    Object.fromEntries(Object.entries(isRecord(source) ? source : {}).filter(([key, v]) => isUnit(v) && validKey(key, parts))) as Record<string, number>;
  return { updatedAt, scores: keep(raw.scores, 2), confusion: keep(raw.confusion, 3) };
}
