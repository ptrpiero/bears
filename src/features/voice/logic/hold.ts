/**
 * Hold a note: how long one note was kept, and how to say it. The reference is the median of the first half second of a
 * steady stretch and is then fixed, so that a slow slide leaves it behind instead of dragging it along. The octave never
 * counts. A turn lands when the goal is reached on a reference near the target.
 */
import { median, type Sample } from '../../../core/singing/logic/attempt';
import { foldCents } from '../../../core/singing/logic/singing';
import type { HoldGoal } from './data';
import type { TurnRules } from './flow';

/** How far (cents) the voice may be from its own reference, and the reference from the target. */
export const STEADY_CENTS = 50;
/** How long the note is heard (s): enough to take it in, whatever the goal. */
export const GUIDE_S = 2;
/** The start of a stretch its reference is taken from. */
const REFERENCE_MS = 500;
/** A breath, a consonant or a slip shorter than this does not break a stretch. */
const GAP_MS = 200;
/** How much of its end a slide is compared by. */
const SLIDE_END_MS = 500;

export interface HoldVerdict {
  /** `steady`: landed. `low`/`high`: steady, off the target. `down`/`up`: the voice slid away. `short`: it stopped. */
  kind: 'steady' | 'low' | 'high' | 'down' | 'up' | 'short';
  /** Whole seconds of the longest stretch, up to the goal. */
  seconds: number;
  /** When that stretch began (ms, the samples' clock). */
  start: number;
  /** The pitch Compare plays, in the target's octave (fractional MIDI). */
  sung: number;
  /** Octaves from the target to the voice: -1 is an octave lower. */
  octave: number;
}

interface Stretch {
  start: number;
  /** The last moment within the band. */
  end: number;
  reference: number;
  /** Where the voice went without stopping: below (-1), above (1), or nowhere (0). */
  slid: -1 | 0 | 1;
}

/** Cents from `reference` to `midi`, in the nearest octave. */
const centsFrom = (reference: number, midi: number): number => foldCents((midi - reference) * 100);

/** Floating point must not decide at exactly 50 cents. */
const near = (cents: number): boolean => Math.abs(cents) <= STEADY_CENTS + 1e-6;

/** `midi` in the octave nearest to `target`, no further from it than `reach` semitones. */
export function nearTarget(target: number, midi: number, reach = Infinity): number {
  return target + Math.max(-reach, Math.min(reach, centsFrom(target, midi) / 100));
}

function stretches(samples: readonly Sample[]): Stretch[] {
  const voiced = samples.filter((s): s is Sample & { midi: number } => s.midi !== null);
  const found: Stretch[] = [];
  for (let from = 0; from < voiced.length;) {
    const first = voiced[from]!;
    const stretch: Stretch = { start: first.time, end: first.time, reference: first.midi, slid: 0 };
    /** Cents from the first sample, over the reference window. */
    const opening = [0];
    /** The first sample outside the band since the voice was last inside. */
    let away: number | null = null;
    let next = voiced.length;
    for (let i = from + 1; i < voiced.length; i++) {
      const { time, midi } = voiced[i]!;
      if (time - voiced[i - 1]!.time >= GAP_MS) {
        next = away ?? i;
        break;
      }
      // Every sample of the opening counts, inside the band or not: half a vibrato would pull the reference to its side.
      if (time - stretch.start < REFERENCE_MS) {
        opening.push(centsFrom(first.midi, midi));
        stretch.reference = first.midi + median(opening) / 100;
      }
      const cents = centsFrom(stretch.reference, midi);
      if (near(cents)) {
        if (time - stretch.end >= GAP_MS) {
          next = away ?? i;
          break;
        }
        away = null;
        stretch.end = time;
      } else {
        away ??= i;
        if (time - stretch.end >= GAP_MS) {
          stretch.slid = cents < 0 ? -1 : 1;
          next = away;
          break;
        }
      }
    }
    found.push(stretch);
    from = next;
  }
  return found;
}

const length = (stretch: Stretch): number => stretch.end - stretch.start;

function longest(samples: readonly Sample[]): Stretch | null {
  return stretches(samples).reduce<Stretch | null>((best, next) => (best && length(best) >= length(next) ? best : next), null);
}

/** How long the note being sung now has been held (ms): 0 once the voice has left it. */
export function heldMs(samples: readonly Sample[]): number {
  const last = stretches(samples).at(-1);
  const now = samples.at(-1);
  return last && now && now.time - last.end < GAP_MS ? length(last) : 0;
}

/** Where a slide ended: the median of its last half second. */
function slideEnd(samples: readonly Sample[], reference: number): number {
  const voiced = samples.filter((s) => s.midi !== null);
  const end = voiced.at(-1)!.time;
  return reference + median(voiced.filter((s) => end - s.time < SLIDE_END_MS).map((s) => centsFrom(reference, s.midi!))) / 100;
}

/** The rules of one turn, for the shared flow. */
export function holdRules(target: number, goal: HoldGoal) {
  const goalMs = goal * 1000;
  return {
    reached: (samples) => stretches(samples).some((stretch) => length(stretch) >= goalMs),
    judge(samples) {
      const best = longest(samples)!;
      const off = centsFrom(target, best.reference);
      const reached = length(best) >= goalMs;
      const kind = !reached ? (['down', 'short', 'up'] as const)[best.slid + 1]! : near(off) ? 'steady' : off < 0 ? 'low' : 'high';
      const pitch = !reached && best.slid ? slideEnd(samples, best.reference) : best.reference;
      return {
        landed: kind === 'steady',
        verdict: {
          kind,
          seconds: Math.min(goal, Math.floor(length(best) / 1000)),
          start: best.start,
          sung: nearTarget(target, pitch),
          octave: Math.round((best.reference - target) / 12),
        },
      };
    },
  } satisfies TurnRules<HoldVerdict>;
}
