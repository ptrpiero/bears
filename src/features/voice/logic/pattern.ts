/**
 * A pattern of notes heard and then sung in one breath: what every exercise made of one shares. A `Pattern` is data (its
 * degrees with their octave, its pace, how far off is still in tune); here are its notes on a start note, whether they fit a
 * range, their time, the turns that climb, the verdict and the picture of the voice. Which note of the voice is which of the pattern is in `match.ts`; a note is judged on its median pitch, however long
 * it is. With notes missing nothing can be said about one of them ("most"). `PatternExercise` is the screen.
 */
import { DEGREE_SEMITONES, type DegreeId } from '../../../core/music/logic/degrees';
import type { NoteRange } from '../../../core/music/logic/voices';
import type { Sample } from '../../../core/singing/logic/attempt';
import { voiceLine, type Line, type Scale } from './display';
import { TURNS, type Flow, type TurnRules } from './flow';
import { heardLive, heardWhole, heardOver, samplesOf, within, type Hearing, type Match } from './match';
import { startNote, type TimedNote } from './notes';

/** How far (cents) a note may be from its pitch, whatever the tolerance setting, unless the pattern has its own. */
export const TUNE_CENTS = 35;
/** With more of its notes off than this, less than half, no single one is named. */
const mostOff = (notes: readonly number[]): number => Math.floor((notes.length - 1) / 2);
/** A note this far (cents) from its pitch is another note, not a little off: nearer the next semitone than its own. */
const ANOTHER_CENTS = 75;
/** A note this near (cents) to its pitch in another octave was sung in that octave. */
const OCTAVE_CENTS = 100;
/** A whole pattern is compared at this many times the pace. */
const COMPARE_PACE = 2;
/** The outline moves to another note once the voice has been on it for this long (ms): a slide or a vibrato only touches it. */
const OUTLINE_MS = 100;
/** Silence between two notes heard (s). */
const GAP_S = 0.08;

export interface Pattern {
  /** Counted from the 1 of the turn, one a beat, and two beats for the last. */
  degrees: readonly DegreeId[];
  /** For each degree, the octaves above the one that begins on the 1: `[0, 0, 1, 0, 0]` puts the third note over it. None when left out. */
  octaves?: readonly (0 | 1)[];
  /** The guide's beats in a minute. */
  tempo: number;
  /**
   * The voice is matched reading by reading, the note it is on is outlined, and only a missed note is compared: for neighbours a
   * semitone or two apart, and wherever stable notes lose too many voices (`leaps.ts`).
   */
  stepwise?: boolean;
  /** How far (cents) a note may be from its pitch: `TUNE_CENTS` when left out. */
  tolerance?: number;
}

export const toleranceOf = ({ tolerance = TUNE_CENTS }: Pattern): number => tolerance;

const beatMs = ({ tempo }: Pattern): number => 60_000 / tempo;

export function patternNotes(root: number, { degrees, octaves }: Pattern): number[] {
  return degrees.map((degree, i) => root + DEGREE_SEMITONES[degree] + 12 * (octaves?.[i] ?? 0));
}

/** Semitones from the lowest note of the pattern to its highest. */
export function spanOf(pattern: Pattern): number {
  const notes = patternNotes(0, pattern);
  return Math.max(...notes) - Math.min(...notes);
}

/** Whether a pattern can be sung in a range. In one narrower than it, `patternRoot` would leave the range. */
export const fits = ({ low, high }: NoteRange, pattern: Pattern): boolean => high - low >= spanOf(pattern);

/**
 * The 1 that the degrees of a pattern count from once it has climbed `up` semitones: its lowest note, whichever degree it is,
 * goes from the start note up, inside the safe range (`startNote`). In an inversion this 1 is not sung itself, only the one above.
 */
export function patternRoot(range: NoteRange, pattern: Pattern, up: number): number {
  return startNote(range, up, spanOf(pattern)) - Math.min(...patternNotes(0, pattern));
}

/** The notes in time, in beats: one each, and two for the last. */
export function inTime(notes: readonly number[]): { midi: number; at: number; beats: number }[] {
  return notes.map((midi, at) => ({ midi, at, beats: at === notes.length - 1 ? 2 : 1 }));
}

/** The notes to hear, one after the other, from `from` (in beats). */
const heard = (notes: readonly number[], ms: number, from = 0): TimedNote[] =>
  inTime(notes).map(({ midi, at, beats }) => ({ midi, at: ((from + at) * ms) / 1000, duration: (beats * ms) / 1000 - GAP_S }));

/** What Listen plays. */
export const guide = (notes: readonly number[], pattern: Pattern): TimedNote[] => heard(notes, beatMs(pattern));

/**
 * What Compare plays: the pitches sung, a rest of a beat, then the right notes. Of a `stepwise` pattern, whose notes are many
 * or far apart, only the `worst` is heard, between its neighbours and as slowly as in the guide. The others are heard whole and faster.
 */
export function comparison(sung: readonly number[], notes: readonly number[], pattern: Pattern, worst: number): TimedNote[] {
  const [from, to] = pattern.stepwise ? [Math.max(0, worst - 1), worst + 2] : [0, notes.length];
  const ms = pattern.stepwise ? beatMs(pattern) : beatMs(pattern) / COMPARE_PACE;
  const beats = inTime(notes).slice(from, to).reduce((sum, note) => sum + note.beats, 0);
  return [...heard(sung, ms, -from).slice(from, to), ...heard(notes, ms, beats + 1 - from).slice(from, to)];
}

/** The semitones climbed since the start note: one for each landed turn before the one on screen. */
export function climbed({ landed, turn }: Flow<PatternVerdict>): number {
  return landed.slice(0, turn).filter(Boolean).length;
}

/** The last of each three turns is sung without seeing the voice, until it is tried again. */
export function byEar({ phase, turn, tries }: Flow<PatternVerdict>): boolean {
  return phase === 'sing' && turn % TURNS === TURNS - 1 && tries === 0;
}

export interface PatternVerdict {
  /** `landed`: all in tune. `low`/`high`: less than half off, `worst` the furthest. `most`: more than that, notes missing, or the octave in doubt. */
  kind: 'landed' | 'low' | 'high' | 'most';
  /** The note to say something about, from 0; null when there is none. */
  worst: number | null;
  /** How `worst` missed: `little` off, on `another` note (a leap too short), or an `octave` from the others. Null with no `worst`. */
  miss: 'little' | 'another' | 'octave' | null;
  /** The pitches Compare plays, in the octave of the notes (fractional MIDI). Empty with notes missing. */
  sung: readonly number[];
  /** Octaves from the notes to the voice: -1 is an octave lower. */
  octave: number;
}

/** The rules of a turn, for the shared flow: `notesOf` gives the notes of the turn. It ends on silence, never by itself. */
export function patternRules(pattern: Pattern, notesOf: (flow: Flow<PatternVerdict>) => readonly number[]) {
  return {
    reached: () => false,
    judge(samples, flow) {
      const notes = notesOf(flow);
      const heard = heardWhole(samples, notes, hearing(pattern));
      if (!heard) return { landed: false, verdict: { kind: 'most', worst: null, miss: null, sung: [], octave: 0 } };
      const { sung, octave } = heard;
      const off = sung.map((midi, i) => (midi - notes[i]!) * 100);
      const wrong = off.filter((cents) => !within(cents, toleranceOf(pattern))).length;
      const furthest = off.reduce((worst, cents, i) => (Math.abs(cents) > Math.abs(off[worst]!) ? i : worst), 0);
      const apart = Math.abs(Math.abs(off[furthest]!) - 1200) <= OCTAVE_CENTS;
      // A voice that starts right and sings the rest an octave low is matched there: its right notes would then be the wrong ones.
      const unsure = apart && octave !== 0;
      const kind = wrong === 0 ? 'landed' : unsure || wrong > mostOff(notes) ? 'most' : off[furthest]! < 0 ? 'low' : 'high';
      const worst = kind === 'low' || kind === 'high' ? furthest : null;
      const miss = worst === null ? null : apart ? 'octave' : Math.abs(off[worst]!) >= ANOTHER_CENTS ? 'another' : 'little';
      return { landed: wrong === 0, verdict: { kind, worst, miss, sung, octave } };
    },
  } satisfies TurnRules<PatternVerdict>;
}
/** How `match.ts` hears a pattern. */
const hearing = (pattern: Pattern): Hearing => ({ stepwise: !!pattern.stepwise, tolerance: toleranceOf(pattern) });

/** The voice as `PitchDisplay` draws it: a line for each note, and the note it is on. */
export interface VoiceOver {
  lines: Line[];
  current: number | null;
}

/**
 * The voice over the notes it was matched to, sung now (`live`) or over, one line each in the note's own width: a note that is
 * over fills its place, however long it was, and the one being sung moves with the guide's beat. `current` is that note.
 */
export function patternLines(samples: readonly Sample[], notes: readonly number[], pattern: Pattern, scale: Scale, live: boolean): VoiceOver {
  return linesOver(samples, (live ? heardLive : heardOver)(samples, notes, hearing(pattern)), notes, scale, { live, beatMs: beatMs(pattern) });
}

function linesOver(samples: readonly Sample[], found: Match | null, notes: readonly number[], scale: Scale, { live, beatMs: ms }: { live: boolean; beatMs: number }): VoiceOver {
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
      { from, ms: live && i === current ? Math.max(length, timed[i]!.beats * ms) : length },
    );
    return live && i === current && !silent ? line : { ...line, dot: null };
  });
  return { lines, current };
}

/** The note outlined while the voice sings, and the one it may be moving to, `since` when. */
export interface Outline {
  shown: number | null;
  next: number | null;
  since: number;
}

/** The outline after a frame at `now` that found the voice on `current`. Null before the first frame of a turn. */
export function follow(outline: Outline | null, current: number | null, now: number): Outline {
  if (!outline || outline.shown === null || current === outline.shown) return { shown: current, next: current, since: now };
  if (current !== outline.next) return { ...outline, next: current, since: now };
  return now - outline.since >= OUTLINE_MS ? { shown: current, next: current, since: now } : outline;
}
