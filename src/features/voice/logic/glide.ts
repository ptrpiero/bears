/**
 * A glide of the warm-up: up from one note to another and back without a step, slowest at both ends. One curve serves the
 * sound, the picture and the pace.
 */
import type { NoteRange } from '../../../core/music/logic/voices';
import { median, type Sample } from '../../../core/singing/logic/attempt';
import { FIRST_READINGS, heightOf, voiceLine, type Line, type Scale } from './display';

export interface Glide extends NoteRange {
  /** Up and back. */
  ms: number;
}

/** Straight pieces of the curve, heard and seen as one: an even number, so that one ends at the top. */
const PIECES = 64;
/** The most semitones in view for a glide smaller than that: a fifth stays large in a wide range. */
const VIEW = 15;
/** Softer than a note: it sounds without a pause. */
const GAIN = 0.7;

/** The pitch after `ms`. */
export function glideAt({ low, high, ms: length }: Glide, ms: number): number {
  return low + ((high - low) * (1 - Math.cos((2 * Math.PI * ms) / length))) / 2;
}

/** The glide after each piece, as `share` of its length. */
const pieces = (glide: Glide): { share: number; midi: number }[] =>
  Array.from({ length: PIECES }, (_, i) => ({ share: (i + 1) / PIECES, midi: glideAt(glide, ((i + 1) / PIECES) * glide.ms) }));

/** The glide to hear, for the playback engine: one note that slides. */
export function glideNote(glide: Glide) {
  const duration = glide.ms / 1000;
  return { midi: glide.low, at: 0, duration, gain: GAIN, slide: pieces(glide).map(({ share, midi }) => ({ midi, at: share * duration })) };
}

/** The view of a glide inside the `safe` range: the same for all the small ones, so that each is seen to stand higher. */
export function glideScale(safe: NoteRange, { high }: Glide): Scale {
  const semitones = Math.max(Math.min(safe.high - safe.low, VIEW), high - safe.low);
  return { top: safe.low + semitones, semitones };
}

/** The `d` of the curve in a 100 × 100 box. */
export function glidePath(glide: Glide, scale: Scale): string {
  return `M0 ${heightOf(glide.low, scale)}${pieces(glide).map(({ share, midi }) => `L${share * 100} ${heightOf(midi, scale)}`).join('')}`;
}

/** The voice over a glide that began at `since` (ms). Its first readings choose the octave, for all of it. */
export function glideLine(samples: readonly Sample[], glide: Glide, since: number, scale: Scale): Line {
  const off = samples.flatMap(({ time, midi }) => (midi === null ? [] : [midi - glideAt(glide, time - since)])).slice(0, FIRST_READINGS);
  const shift = off.length > 0 ? 12 * Math.round(median(off) / 12) : 0;
  return voiceLine(samples.map(({ time, midi }) => ({ time, midi: midi === null ? null : midi - shift })), scale, { from: since, ms: glide.ms });
}
