/**
 * A pattern of notes heard and then sung in one breath: what every exercise made of one shares. A `Pattern` is data (its
 * degrees, its pace); here are its notes on a start note, their time, the turns that climb, the verdict and the picture of the
 * voice. Which note of the voice is which of the pattern is in `match.ts`; a note is judged on its median pitch, however long
 * it is. With notes missing nothing can be said about one of them ("most"). `PatternExercise` is the screen.
 */
import { DEGREE_SEMITONES, type DegreeId } from '../../../core/music/logic/degrees';
import type { NoteRange } from '../../../core/music/logic/voices';
import { median, type Sample } from '../../../core/singing/logic/attempt';
import { voiceLine, type Line, type Scale } from './display';
import { TURNS, type Flow, type TurnRules } from './flow';
import { heardOver, heardWhole, samplesOf, type Match } from './match';
import { startNote, type TimedNote } from './notes';

/** How far (cents) a note may be from its pitch, whatever the tolerance setting. */
export const TUNE_CENTS = 35;
/** With more notes off than this, no single one is named. */
const MOST_OFF = 2;
/** Compare is heard at this many times the pace, with a rest of one of its beats between the two. */
const COMPARE_PACE = 2;
/** Silence between two notes heard (s). */
const GAP_S = 0.08;

export interface Pattern {
  /** From the 1, one a beat, and two beats for the last. */
  degrees: readonly DegreeId[];
  /** The guide's beats in a minute. */
  tempo: number;
  /** Neighbours are a semitone or two apart: the voice is matched reading by reading, and the note it is on is outlined. */
  stepwise?: boolean;
}

const beatMs = ({ tempo }: Pattern): number => 60_000 / tempo;

export function patternNotes(root: number, { degrees }: Pattern): number[] {
  return degrees.map((degree) => root + DEGREE_SEMITONES[degree]);
}

/** Semitones from the lowest note of the pattern to its highest. */
export function spanOf(pattern: Pattern): number {
  const notes = patternNotes(0, pattern);
  return Math.max(...notes) - Math.min(...notes);
}

/** The 1 of a pattern that has climbed `up` semitones from the start note, inside the safe range (`startNote`). */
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

/** What Compare plays: the pitches sung, then the right notes. */
export function comparison(sung: readonly number[], notes: readonly number[], pattern: Pattern): TimedNote[] {
  const { at, beats } = inTime(sung).at(-1)!;
  const ms = beatMs(pattern) / COMPARE_PACE;
  return [...heard(sung, ms), ...heard(notes, ms, at + beats + 1)];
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
  /** `landed`: all in tune. `low`/`high`: one or two off, `worst` the furthest. `most`: more than that, or notes missing. */
  kind: 'landed' | 'low' | 'high' | 'most';
  /** The note to say something about, from 0; null when there is none. */
  worst: number | null;
  /** The pitches Compare plays, in the octave of the notes (fractional MIDI). Empty with notes missing. */
  sung: readonly number[];
  /** Octaves from the notes to the voice: -1 is an octave lower. */
  octave: number;
}

/** The rules of a turn, for the shared flow: `notesOf` gives the notes of the turn. It ends on silence, never by itself. */
export function patternRules({ stepwise }: Pattern, notesOf: (flow: Flow<PatternVerdict>) => readonly number[]) {
  return {
    reached: () => false,
    judge(samples, flow) {
      const notes = notesOf(flow);
      const found = heardWhole(samples, notes, stepwise);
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
  } satisfies TurnRules<PatternVerdict>;
}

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
  return linesOver(samples, heardOver(samples, notes, pattern.stepwise, live), notes, scale, { live, beatMs: beatMs(pattern) });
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
