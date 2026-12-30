/**
 * Which note of the voice is which note of a pattern. The voice is matched in order to the pattern, so its time never counts,
 * and one octave shift applies to all of it. There are two ways to hear it:
 *
 * - by its stable notes (`segmentNotes`, as every sung answer), when neighbours are far apart: a scoop or a note broken in two
 *   joins the note it is nearest to, and weighs by its length;
 * - `stepwise`, reading by reading, when they are a semitone or two apart: a note a little sharp under a flat one, a wide
 *   vibrato or a hurried pace join two notes, or break one, and the scale would not be heard whole
 *   (`scale.test.ts` and `leaps.test.ts` sing both ways). The stable notes only help to say which note was off (`heardWhole`).
 */
import { MAX_GAP_MS, median, segmentNotes, type Sample, type SungNote } from '../../../core/singing/logic/attempt';

/** A new pitch counts as the next note, while it is sung, after this long (ms): less may be a slip. */
const SETTLE_MS = 100;
/** Further than this (semitones) from its note, a voice that begins or ends it is on its way from one note to another. */
const GLIDE = 0.25;
/** A slide takes no more than this of a note (ms): a voice still off after it is a note that drifts, and is drawn. */
const SLIDE_MS = 200;
/** Octaves tried in each direction. */
const OCTAVES = [0, -1, 1, -2, 2, -3, 3];
/**
 * Reading by reading, less than this (ms) of a note, or this share of the others, is the way over it: it was not sung. The last
 * note leads nowhere, so only the time counts for it: a breath that ends early must not cost a pattern sung in tune.
 */
const PASSING_MS = 150;
const PASSING = 0.4;
/** So is a slow slide: a note shorter than this share of the others, with this share of its second half further on than its first. */
const SHORT = 0.6;
const SLIDING = 0.8;

/** The sung notes over the pattern: `groups[i]` are those of its note `i`, in order. */
export interface Match {
  groups: SungNote[][];
  octave: number;
}

/**
 * The best match in order: consecutive sung notes share a note of the pattern or take the next one. The cost is the distance
 * in pitch times the length. `whole`: every note of the pattern was sung; otherwise the voice may still be on the way.
 */
export function match(sung: readonly SungNote[], notes: readonly number[], whole: boolean): Match | null {
  if (sung.length === 0) return null;
  let best: { cost: number; places: number[]; octave: number } | null = null;
  for (const octave of OCTAVES) {
    const costs: number[][] = [];
    sung.forEach(({ midi, start, end }, i) => {
      costs.push(notes.map((note, n) => {
        const before = i === 0 ? (n === 0 ? 0 : Infinity) : Math.min(costs[i - 1]![n]!, costs[i - 1]![n - 1] ?? Infinity);
        return before + Math.abs(midi - 12 * octave - note) * (end - start);
      }));
    });
    const last = costs.at(-1)!;
    // On a tie the voice has moved on.
    let place = whole ? notes.length - 1 : last.lastIndexOf(Math.min(...last));
    const cost = last[place]!;
    if (cost === Infinity || (best && cost >= best.cost - 1e-6)) continue;
    const places = [place];
    for (let i = sung.length - 2; i >= 0; i--) {
      if ((costs[i]![place - 1] ?? Infinity) <= costs[i]![place]!) place--;
      places.unshift(place);
    }
    best = { cost, places, octave };
  }
  return best && { groups: notes.map((_, n) => sung.filter((__, i) => best.places[i] === n)), octave: best.octave };
}

/** The voiced samples of some sung notes. */
export function samplesOf(samples: readonly Sample[], notes: readonly SungNote[]): Sample[] {
  return samples.filter(({ time, midi }) => midi !== null && notes.some(({ start, end }) => time >= start && time <= end));
}

/**
 * A sung note without the ways in and out of it, for the picture only: the verdict hears it all. The end of the note being
 * sung `now` stays: the dot is where the voice is.
 */
function withoutSlides(samples: readonly Sample[], note: SungNote, now: boolean): SungNote {
  const drawn = samplesOf(samples, [note]).filter(({ time, midi }) =>
    Math.abs(midi! - note.midi) <= GLIDE || (time - note.start >= SLIDE_MS && note.end - time >= SLIDE_MS));
  return drawn.length > 0 ? { ...note, start: drawn[0]!.time, end: now ? note.end : drawn.at(-1)!.time } : note;
}

/** What is being sung now, when it is not a note yet. */
function settling(samples: readonly Sample[], sung: readonly SungNote[]): SungNote | null {
  const now = samples.at(-1);
  const since = samples.filter(({ time, midi }) => midi !== null && time > (sung.at(-1)?.end ?? -Infinity));
  const [first, last] = [since[0], since.at(-1)];
  return now && first && last && now.time - last.time <= MAX_GAP_MS && last.time - first.time >= SETTLE_MS
    ? { start: first.time, end: last.time, midi: last.midi! } : null;
}

/** The voice by its stable notes, and in the picture without the ways between them. While it is `live`, as far as it has come. */
function notesOver(samples: readonly Sample[], notes: readonly number[], live = false): Match | null {
  const segments = segmentNotes(samples);
  const now = live ? settling(samples, segments) : null;
  const sung = now ? [...segments, now] : segments;
  const found = match(sung, notes, false);
  return found && { ...found, groups: found.groups.map((group) => group.map((note) => withoutSlides(samples, note, live && note === sung.at(-1)))) };
}

/** Each reading as a note of its own, all of one length. */
const readings = (samples: readonly Sample[]): SungNote[] =>
  samples.flatMap(({ time, midi }) => (midi === null ? [] : [{ start: time, end: time + 1, midi }]));

/** The readings of a note without the ways in and out of it: as short as these notes are, they would cover it. The end of the one being sung `now` stays, for the dot. */
function withoutGlides(group: SungNote[], now: boolean): SungNote[] {
  const middle = median(group.map(({ midi }) => midi));
  const held = group.map(({ midi }) => Math.abs(midi - middle) <= GLIDE);
  return held.includes(true) ? group.slice(held.indexOf(true), now ? undefined : held.lastIndexOf(true) + 1) : group;
}

/** The voice so far, reading by reading. */
function readingsOver(samples: readonly Sample[], notes: readonly number[], live: boolean): Match | null {
  const found = match(readings(samples), notes, false);
  const reached = found ? found.groups.filter((group) => group.length > 0).length : 0;
  return found && { ...found, groups: found.groups.map((group, i) => withoutGlides(group, live && i === reached - 1)) };
}

/** How long a note was (ms), reading by reading. */
const lengthOf = (group: readonly SungNote[]): number => group.at(-1)!.start - group[0]!.start;

/** Whether all of it moves one way. A vibrato comes back, however wide, and so does a scoop once it has reached the note. */
function slides(group: readonly SungNote[]): boolean {
  const half = Math.floor(group.length / 2);
  const moves = group.slice(0, half).flatMap((before) => group.slice(-half).map((after) => after.midi - before.midi));
  const share = (direction: number) => moves.filter((move) => move * direction > GLIDE).length / moves.length;
  return Math.max(share(1), share(-1)) >= SLIDING;
}

/** A pattern sung whole, reading by reading; null when a note of it is only passed over. */
function wholeByReadings(samples: readonly Sample[], notes: readonly number[]): Match | null {
  const found = match(readings(samples), notes, true);
  if (!found) return null;
  const { groups, octave } = found;
  // Sung fast, every note is short and has little more than the ways in and out of it.
  const usual = median(groups.map(lengthOf));
  const least = Math.max(PASSING_MS, PASSING * usual);
  const passed = groups.some((group, i) => lengthOf(group) < (i === groups.length - 1 ? PASSING_MS : least) || (lengthOf(group) < SHORT * usual && slides(group)));
  return passed ? null : { groups: groups.map((group) => withoutGlides(group, false)), octave };
}

/** How a pattern is heard: matched reading by reading or not, and how far (cents) from its pitch a note is still in tune. */
export interface Hearing {
  stepwise: boolean;
  tolerance: number;
}
/** A pattern heard whole, with the pitch of each of its notes, in their octave (fractional MIDI). */
export interface Heard extends Match {
  sung: number[];
}

/** Floating point must not decide at exactly the tolerance. */
export const within = (cents: number, tolerance: number): boolean => Math.abs(cents) <= tolerance + 1e-6;

const withPitches = (samples: readonly Sample[], found: Match | null): Heard | null =>
  found && { ...found, sung: found.groups.map((group) => median(samplesOf(samples, group).map(({ midi }) => midi!)) - 12 * found.octave) };

/**
 * What the verdict hears: every note of the pattern, or null with notes missing. A `stepwise` pattern is in tune only when its
 * readings are. When they are not, a note far off may have lent its readings to its neighbour, which then sounds wrong in its
 * place: a voice with just as many stable notes as the pattern says better which one it was.
 */
export function heardWhole(samples: readonly Sample[], notes: readonly number[], { stepwise, tolerance }: Hearing): Heard | null {
  const stable = segmentNotes(samples);
  const byNotes = withPitches(samples, match(stable, notes, true));
  if (!stepwise) return byNotes;
  const inTune = ({ sung }: Heard) => sung.every((midi, i) => within((midi - notes[i]!) * 100, tolerance));
  const byReadings = withPitches(samples, wholeByReadings(samples, notes));
  if (byReadings && inTune(byReadings)) return byReadings;
  return byNotes && stable.length === notes.length && !inTune(byNotes) ? byNotes : byReadings;
}

/** What the picture shows of a voice that is over: what the verdict heard, or as far as the voice came. */
export function heardOver(samples: readonly Sample[], notes: readonly number[], hearing: Hearing): Match | null {
  const whole = heardWhole(samples, notes, hearing);
  if (whole) return { ...whole, groups: whole.groups.map((group) => group.map((note) => withoutSlides(samples, note, false))) };
  return hearing.stepwise ? readingsOver(samples, notes, false) : notesOver(samples, notes);
}

/** What the picture shows while the voice sings: the notes it has reached. */
export function heardLive(samples: readonly Sample[], notes: readonly number[], { stepwise }: Hearing): Match | null {
  return stepwise ? readingsOver(samples, notes, true) : notesOver(samples, notes, true);
}
