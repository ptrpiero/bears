/** The voice over the scale of the warm-up. */
import { median, type Sample, type SungNote } from '../../../core/singing/logic/attempt';
import { linesOver, match, type VoiceOver } from './arpeggio';
import type { Scale } from './display';
import { SCALE_NOTE_MS } from './warmUp';

/** Further than this (semitones) from its note, the voice is on its way from one note to another. */
const GLIDE = 0.4;

/** A note without the ways in and out of it: as short as these notes are, they would cover it. */
function withoutGlides(group: SungNote[]): SungNote[] {
  const middle = median(group.map(({ midi }) => midi));
  const held = group.map(({ midi }) => Math.abs(midi - middle) <= GLIDE);
  return held.includes(true) ? group.slice(held.indexOf(true), held.lastIndexOf(true) + 1) : group;
}

/**
 * The voice so far, one line for each note it has reached. Its notes are too short to be told apart one by one, as an
 * arpeggio's are, so each reading is matched to the scale by itself, in order: a voice slower or faster than the guide is
 * still drawn over the right notes.
 */
export function scaleLines(samples: readonly Sample[], notes: readonly number[], scale: Scale): VoiceOver {
  const readings = samples.flatMap(({ time, midi }) => (midi === null ? [] : [{ start: time, end: time + 1, midi }]));
  const found = match(readings, notes, false);
  return linesOver(samples, found && { ...found, groups: found.groups.map(withoutGlides) }, notes, scale, { live: true, beatMs: SCALE_NOTE_MS });
}
