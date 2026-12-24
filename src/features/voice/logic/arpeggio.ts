/**
 * Arpeggios: which note of the voice is which note of the pattern, how far off each is, and what to say about it. The voice
 * is split into notes with the segmentation of every sung answer (`segmentNotes`) and matched in order to the pattern, so
 * its time never counts: a note is judged on its median pitch, however long it is. One octave shift applies to them all.
 *
 * Every sung note belongs to one of the pattern: a scoop or a note broken in two joins the one it is nearest to, and weighs
 * on its median by its length. With fewer notes than the pattern nothing can be said about one of them ("most").
 */
import { MAX_GAP_MS, median, segmentNotes, type Sample, type SungNote } from '../../../core/singing/logic/attempt';
import { DEGREE_SEMITONES, type DegreeId } from '../../../core/music/logic/degrees';
import type { ArpeggioLevel } from './data';
import { voiceLine, type Line, type Scale } from './display';
import { TURNS, type Flow, type TurnRules } from './flow';
import type { TimedNote } from './warmUp';

/** How far (cents) a note may be from its pitch, whatever the tolerance setting. */
export const TUNE_CENTS = 35;
/** With more notes off than this, no single one is named. */
const MOST_OFF = 2;
/** The guide's beats in a minute. */
const TEMPO = 60;
const BEAT_MS = 60_000 / TEMPO;
/** Compare is heard at twice the pace, with a rest of one of its beats between the two. */
const COMPARE_BEAT_MS = BEAT_MS / 2;
/** Silence between two notes heard (s). */
const GAP_S = 0.08;
/** A new pitch counts as the next note, while it is sung, after this long (ms): less may be a slip. */
const SETTLE_MS = 100;
/** Further than this (semitones) from its note, a voice that begins or ends it is on its way from one note to another: that is not drawn. */
export const GLIDE = 0.25;
/** A slide takes no more than this of a note (ms): a voice still off after it is a note that drifts, and is drawn. */
const SLIDE_MS = 200;
/** Octaves tried in each direction. */
const OCTAVES = [0, -1, 1, -2, 2, -3, 3];

export interface Arpeggio {
  /** The number of the level, from 1. */
  level: number;
  mode: ArpeggioLevel;
  degrees: readonly DegreeId[];
}

/** What each level sings. */
export const ARPEGGIOS: Readonly<Record<ArpeggioLevel, Arpeggio>> = {
  major: { level: 1, mode: 'major', degrees: ['1', '3', '5', '3', '1'] },
  minor: { level: 2, mode: 'minor', degrees: ['1', 'b3', '5', 'b3', '1'] },
};

/** The notes in time, in beats: one each, and two for the last. */
export function inTime(notes: readonly number[]): { midi: number; at: number; beats: number }[] {
  return notes.map((midi, at) => ({ midi, at, beats: at === notes.length - 1 ? 2 : 1 }));
}

/** The notes to hear, one after the other, from `from` (in beats). */
const heard = (notes: readonly number[], beatMs: number, from = 0): TimedNote[] =>
  inTime(notes).map(({ midi, at, beats }) => ({ midi, at: ((from + at) * beatMs) / 1000, duration: (beats * beatMs) / 1000 - GAP_S }));

/** What Listen plays. */
export const guide = (notes: readonly number[]): TimedNote[] => heard(notes, BEAT_MS);

/** What Compare plays: the pitches sung, then the right notes. */
export function comparison(sung: readonly number[], notes: readonly number[]): TimedNote[] {
  const { at, beats } = inTime(sung).at(-1)!;
  return [...heard(sung, COMPARE_BEAT_MS), ...heard(notes, COMPARE_BEAT_MS, at + beats + 1)];
}

export function arpeggioNotes(root: number, degrees: readonly DegreeId[]): number[] {
  return degrees.map((degree) => root + DEGREE_SEMITONES[degree]);
}

/** The semitones climbed since the start note: one for each landed turn before the one on screen. */
export function climbed({ landed, turn }: Flow<ArpeggioVerdict>): number {
  return landed.slice(0, turn).filter(Boolean).length;
}

/** The last of each three turns is sung without seeing the voice, until it is tried again. */
export function byEar({ phase, turn, tries }: Flow<ArpeggioVerdict>): boolean {
  return phase === 'sing' && turn % TURNS === TURNS - 1 && tries === 0;
}

export interface ArpeggioVerdict {
  /** `landed`: all in tune. `low`/`high`: one or two off, `worst` the furthest. `most`: more than that, or notes missing. */
  kind: 'landed' | 'low' | 'high' | 'most';
  /** The note to say something about, from 0; null when there is none. */
  worst: number | null;
  /** The pitches Compare plays, in the octave of the notes (fractional MIDI). Empty with notes missing. */
  sung: readonly number[];
  /** Octaves from the notes to the voice: -1 is an octave lower. */
  octave: number;
}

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

/** The rules of a turn, for the shared flow: `notesOf` gives the notes of the turn. It ends on silence, never by itself. */
export function arpeggioRules(notesOf: (flow: Flow<ArpeggioVerdict>) => readonly number[]) {
  return {
    reached: () => false,
    judge(samples, flow) {
      const notes = notesOf(flow);
      const found = match(segmentNotes(samples), notes, true);
      if (!found) return { landed: false, verdict: { kind: 'most', worst: null, sung: [], octave: 0 } };
      const { groups, octave } = found;
      const sung = groups.map((group) => median(samplesOf(samples, group).map(({ midi }) => midi!)) - 12 * octave);
      const off = sung.map((midi, i) => (midi - notes[i]!) * 100);
      // Floating point must not decide at exactly 35 cents.
      const wrong = off.filter((cents) => Math.abs(cents) > TUNE_CENTS + 1e-6).length;
      const furthest = off.reduce((worst, cents, i) => (Math.abs(cents) > Math.abs(off[worst]!) ? i : worst), 0);
      const kind = wrong === 0 ? 'landed' : wrong > MOST_OFF ? 'most' : off[furthest]! < 0 ? 'low' : 'high';
      return { landed: wrong === 0, verdict: { kind, worst: kind === 'low' || kind === 'high' ? furthest : null, sung, octave } };
    },
  } satisfies TurnRules<ArpeggioVerdict>;
}

/** The voiced samples of some sung notes. */
function samplesOf(samples: readonly Sample[], notes: readonly SungNote[]): Sample[] {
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

/** The voice as `PitchDisplay` draws it: a line for each note, and the note it is on. */
export interface VoiceOver {
  lines: Line[];
  current: number | null;
}

/**
 * The voice over the notes it was matched to, one line each in the note's own width: a note that is over fills its place,
 * however long it was, and the one being sung (`live`) moves with the guide's beat. `current` is that note.
 */
export function linesOver(samples: readonly Sample[], found: Match | null, notes: readonly number[], scale: Scale, { live, beatMs }: { live: boolean; beatMs: number }): VoiceOver {
  const current = found ? found.groups.filter((group) => group.length > 0).length - 1 : null;
  const timed = inTime(notes);
  const silent = samples.at(-1)?.midi === null;
  const lines = notes.map((_, i): Line => {
    const group = found?.groups[i] ?? [];
    if (!found || group.length === 0) return { path: '', dot: null };
    const from = group[0]!.start;
    const length = group.at(-1)!.end - from;
    const line = voiceLine(
      samplesOf(samples, group).map(({ time, midi }) => ({ time, midi: midi! - 12 * found.octave })),
      scale,
      { from, ms: live && i === current ? Math.max(length, timed[i]!.beats * beatMs) : length },
    );
    return live && i === current && !silent ? line : { ...line, dot: null };
  });
  return { lines, current };
}

/** The voice over an arpeggio, sung now (`live`) or over. */
export function arpeggioLines(samples: readonly Sample[], notes: readonly number[], scale: Scale, live: boolean): VoiceOver {
  const segments = segmentNotes(samples);
  const now = live ? settling(samples, segments) : null;
  const sung = now ? [...segments, now] : segments;
  const found = (!live && match(sung, notes, true)) || match(sung, notes, false);
  const drawn = found && { ...found, groups: found.groups.map((group) => group.map((note) => withoutSlides(samples, note, live && note === sung.at(-1)))) };
  return linesOver(samples, drawn, notes, scale, { live, beatMs: BEAT_MS });
}
