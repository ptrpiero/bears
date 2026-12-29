/**
 * A singer for unit tests of the pitch matching: what the microphone reads of a voice that is not a machine. The pitch is
 * drawn in time (vibrato, scoops into a note, slides between two, a wobble) and read as the app does, every 50 ms over the
 * last 85 ms of sound, with the holes of a breathy voice and of dropped frames.
 */
import type { Sample } from '../core/singing/logic/attempt';

export interface Singer {
  /** The length of a note (ms): one for all, or one each. The last is held twice as long when there is only one. */
  noteMs: number | readonly number[];
  /** How far from each note the voice is (cents): one for all, or one each. */
  cents: number | readonly number[];
  /** Vibrato, to each side of the note (cents), and its waves in a second. */
  vibrato: number;
  rate: number;
  /** How far under a note the voice begins (cents), and how long it takes to reach it (ms). */
  scoop: number;
  scoopMs: number;
  /** The way from a note to the next (ms), around the moment they change. */
  slideMs: number;
  /** Slow wander of the pitch, to each side (cents). */
  wobble: number;
  /** Silence between two notes (ms): a consonant, or a voice sung staccato. */
  restMs: number;
  /** The share of readings without a pitch: a breathy voice. */
  breathy: number;
  /** The share of frames that never come: a busy phone. */
  dropped: number;
  /** The share of readings an octave too high: a slip of the detector. */
  slips: number;
}

const PLAIN: Singer = { noteMs: 682, cents: 0, vibrato: 0, rate: 5.5, scoop: 0, scoopMs: 150, slideMs: 60, wobble: 0, restMs: 0, breathy: 0, dropped: 0, slips: 0 };
const FRAME_MS = 50;
/** The sound behind a reading. */
const HEARD_MS = 85;
const START_MS = 10_000;
const SILENCE_MS = 950;

/** The readings of `notes` sung by `how`, with the silence after them. */
export function sing(notes: readonly number[], how: Partial<Singer>, rng: () => number): Sample[] {
  const { noteMs, cents, vibrato, rate, scoop, scoopMs, slideMs, wobble, restMs, breathy, dropped, slips } = { ...PLAIN, ...how };
  const lengths = notes.map((_, i) => (typeof noteMs === 'number' ? noteMs * (i === notes.length - 1 ? 2 : 1) : noteMs[i]!));
  const starts = lengths.map((_, i) => lengths.slice(0, i).reduce((sum, ms) => sum + ms, 0));
  const pitches = notes.map((midi, i) => midi + (typeof cents === 'number' ? cents : cents[i] ?? 0) / 100);
  const end = starts.at(-1)! + lengths.at(-1)!;
  const [phase, drift] = [rng() * 2 * Math.PI, rng() * 2 * Math.PI];
  /** Null in the rests. */
  function pitchAt(ms: number): number | null {
    if (ms < 0 || ms >= end) return null;
    const i = starts.filter((start) => start <= ms).length - 1;
    const into = ms - starts[i]!;
    const left = lengths[i]! - into;
    if (restMs > 0 && i < notes.length - 1 && left <= restMs) return null;
    let pitch = pitches[i]!;
    // Half of the way before the change and half after it, slow at both ends.
    const way = (at: number) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, at)))) / 2;
    if (restMs === 0 && i > 0 && into < slideMs / 2) pitch = pitches[i - 1]! + (pitch - pitches[i - 1]!) * way(0.5 + into / slideMs);
    else if (restMs === 0 && i < notes.length - 1 && left < slideMs / 2) pitch += (pitches[i + 1]! - pitch) * way(0.5 - left / slideMs);
    if (into < scoopMs) pitch -= (scoop / 100) * (1 - into / scoopMs);
    return pitch + (vibrato / 100) * Math.sin((2 * Math.PI * rate * ms) / 1000 + phase) + (wobble / 100) * Math.sin((2 * Math.PI * 0.7 * ms) / 1000 + drift);
  }
  const samples: Sample[] = [];
  for (let ms = rng() * FRAME_MS; ms < end + SILENCE_MS; ms += FRAME_MS) {
    const [lost, breath, slip] = [rng() < dropped, rng() < breathy, rng() < slips];
    if (lost) continue;
    const heard = Array.from({ length: 8 }, (_, i) => pitchAt(ms - (HEARD_MS * i) / 8)).filter((pitch) => pitch !== null);
    const midi = breath || heard.length < 6 ? null : heard.reduce((sum, pitch) => sum + pitch, 0) / heard.length + (slip ? 12 : 0);
    samples.push({ time: START_MS + ms, midi });
  }
  return samples;
}
