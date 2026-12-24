/**
 * The geometry of the pitch display (`PitchDisplay`), in per cent of its plot: time runs to the right, pitch up. The view
 * of an exercise is fixed, so that the notes keep their place and size from Ready to Result.
 */
import { lastVoicedTime, median, type Sample } from '../../../core/singing/logic/attempt';
import { MIDDLE_C, PATTERN_SPAN } from './notes';

/** The pitches in view: the one at the top edge (fractional MIDI), and how many semitones there are below it. */
export interface Scale {
  top: number;
  semitones: number;
}

/** The time in view. */
export interface Window {
  /** The left edge (ms, the samples' clock). */
  from: number;
  ms: number;
}

export interface Line {
  /** The `d` of a path in a 100 × 100 box. */
  path: string;
  /** The voice now, or null once it has stopped. */
  dot: { x: number; y: number } | null;
}

/** A shorter hole in the voice is drawn over. */
const HOLE_MS = 200;

/** The readings that place a voice with no note: enough for one wrong octave not to count. */
export const FIRST_READINGS = 8;

const round = (value: number): number => Math.round(value * 100) / 100;

/** How far down a pitch is, kept inside the display. */
export function heightOf(midi: number, { top, semitones }: Scale): number {
  return round(Math.min(100, Math.max(0, ((top - midi) / semitones) * 100)));
}

/** The voice, already in the octave of the notes, as a line over `window`. */
export function voiceLine(samples: readonly Sample[], scale: Scale, { from, ms }: Window): Line {
  let path = '';
  let last: { time: number; x: number; y: number } | null = null;
  let strokes = 0;
  for (const { time, midi } of samples) {
    if (midi === null || time < from) continue;
    const x = round(Math.min(100, ((time - from) / ms) * 100));
    const y = heightOf(midi, scale);
    const joined: boolean = last !== null && time - last.time < HOLE_MS;
    path += `${joined ? 'L' : 'M'}${x} ${y}`;
    strokes += joined ? 1 : 0;
    last = { time, x, y };
  }
  // A move alone draws nothing: the first moment of a voice is a point.
  if (last && strokes === 0) path += `L${last.x} ${last.y}`;
  return { path, dot: last && samples.at(-1)!.midi !== null ? { x: last.x, y: last.y } : null };
}

/** The time to show of a voice: `ms` from its first moment; once it is longer, its last `ms`, or earlier to include `keep`. */
export function timeInView(samples: readonly Sample[], ms: number, keep = Infinity): Window {
  const first = samples.find((s) => s.midi !== null)?.time ?? 0;
  return { from: Math.min(keep, Math.max(first, (lastVoicedTime(samples) ?? 0) - ms)), ms };
}

/** The view of a pattern that starts on `root`: its notes stand in the same place wherever it has climbed. */
export function patternScale(root: number): Scale {
  return { top: root + PATTERN_SPAN + 1.5, semitones: 10 };
}

/** A voice with no note to sing stays in the middle, an octave in view, by the pitch it began on. */
export function freeScale(samples: readonly Sample[]): Scale {
  const voiced = samples.flatMap(({ midi }) => midi ?? []).slice(0, FIRST_READINGS);
  return { top: (voiced.length > 0 ? median(voiced) : MIDDLE_C) + 6, semitones: 12 };
}
