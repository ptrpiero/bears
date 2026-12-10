/**
 * What a round plays, as a pure schedule of notes plus the segments the UI follows (engineering §1.1, §1.2;
 * musicologist §2.3, §4.1). The engine plays `notes` as given (`playSchedule`); `segments` say what is sounding when,
 * so the playback hook can light the degree buttons in time (`highlightPlan`). Times are seconds from the start.
 *
 * Timing (fixed cadence tempo, decision D16):
 * - chords `CHORD_S` 0.65 s each, legato; the final tonic chord `FINAL_CHORD_S` 1.2 s;
 * - `CADENCE_GAP_S` 0.9 s of silence from the start of the final chord's release to the question note;
 * - the question note lasts the user's `noteDuration` (`DEFAULT_NOTE_S` 1.0 s without one);
 * - resolution steps `PATH_STEP_S` 0.3 s, the final tonic `FINAL_TONIC_S` 0.8 s over a soft tonic triad, voiced as
 *   the cadence's final chord (minus the path's own last note).
 *
 * Gains are relative to a single note: each of the 4 chord voices `CHORD_VOICE_GAIN` (1/√4), the question note and
 * the path at the soprano's level (`QUESTION_NOTE_GAIN`, so loudness hints at nothing), the triad under the final
 * tonic at half a chord voice (`RESOLUTION_TRIAD_GAIN`).
 *
 * `ScheduledNote` is structurally the engine's type (`audio/engine.ts`), defined here so the domain imports no
 * engine code: the hooks pass the notes straight through.
 */
import { voiceCadence } from './cadences';
import type { DegreeId } from './degrees';
import type { FunctionalQuestion } from './question';
import { resolutionPath } from './resolution';

export const CHORD_S = 0.65;
export const FINAL_CHORD_S = 1.2;
export const CADENCE_GAP_S = 0.9;
export const DEFAULT_NOTE_S = 1.0;
export const PATH_STEP_S = 0.3;
export const FINAL_TONIC_S = 0.8;

export const CHORD_VOICE_GAIN = 1 / Math.sqrt(4);
export const QUESTION_NOTE_GAIN = CHORD_VOICE_GAIN;
export const RESOLUTION_TRIAD_GAIN = CHORD_VOICE_GAIN / 2;

/** A note to play: `at` and `duration` (held time, the release follows) in seconds, `gain` relative to a single note (default 1). */
export interface ScheduledNote {
  midi: number;
  at: number;
  duration: number;
  gain?: number;
}

/** What is sounding: the cadence, the question note or the resolution path (phase 2 adds `compare`). */
export type TimelinePart = 'cadence' | 'note' | 'resolution';

/** A stretch of a timeline. `degree` only on resolution steps: the question note never names its degree. */
export interface Segment {
  part: TimelinePart;
  degree?: DegreeId;
  from: number;
  to: number;
}

export interface Timeline {
  notes: ScheduledNote[];
  segments: Segment[];
}

export interface TimelineOptions {
  /** Held time of the question note (s): the user's `noteDuration`. Default `DEFAULT_NOTE_S`. */
  noteDuration?: number;
  /**
   * Release time (s) of a note in the timbre that plays it (`noteRelease` in `audio/envelope.ts`). A chord before the
   * last is held `CHORD_S` minus its release, so its tails end as the next chord starts. Default: no release.
   */
  release?: (midi: number) => number;
}

/** The round's cadence alone (the "Cadence" replay). */
export function cadenceTimeline(question: FunctionalQuestion, { release = () => 0 }: TimelineOptions = {}): Timeline {
  const chords = voiceCadence(question.cadenceId, question.position, question.tonic);
  const finalAt = (chords.length - 1) * CHORD_S;
  const notes = chords.flatMap((chord, i) =>
    chord.map((midi) => ({
      midi,
      at: i * CHORD_S,
      duration: i === chords.length - 1 ? FINAL_CHORD_S : Math.max(CHORD_S / 2, CHORD_S - release(midi)),
      gain: CHORD_VOICE_GAIN,
    })),
  );
  return { notes, segments: [{ part: 'cadence', from: 0, to: finalAt + FINAL_CHORD_S }] };
}

/** The question note alone (the "Note" replay). */
export function noteTimeline(question: FunctionalQuestion, { noteDuration = DEFAULT_NOTE_S }: TimelineOptions = {}): Timeline {
  return {
    notes: [{ midi: question.midi, at: 0, duration: noteDuration, gain: QUESTION_NOTE_GAIN }],
    segments: [{ part: 'note', from: 0, to: noteDuration }],
  };
}

/** A round's start: the cadence, `CADENCE_GAP_S` of silence, then the question note. */
export function roundTimeline(question: FunctionalQuestion, options: TimelineOptions = {}): Timeline {
  const cadence = cadenceTimeline(question, options);
  const note = noteTimeline(question, options);
  const offset = (cadence.segments.at(-1)?.to ?? 0) + CADENCE_GAP_S;
  return {
    notes: [...cadence.notes, ...note.notes.map((n) => ({ ...n, at: n.at + offset }))],
    segments: [...cadence.segments, ...note.segments.map((s) => ({ ...s, from: s.from + offset, to: s.to + offset }))],
  };
}

/**
 * The question note's way home (`resolutionPath`), one segment per step, with the soft tonic triad under the final
 * tonic. After a wrong answer only this path plays (the correct identity, decision D10).
 */
export function resolutionTimeline(question: FunctionalQuestion): Timeline {
  const path = resolutionPath(question);
  const finalAt = (path.length - 1) * PATH_STEP_S;
  const final = path.at(-1)?.midi;
  const triad = (voiceCadence(question.cadenceId, question.position, question.tonic).at(-1) ?? []).filter((midi) => midi !== final);
  return {
    notes: [
      ...path.map(({ midi }, i) => ({
        midi,
        at: i * PATH_STEP_S,
        duration: i === path.length - 1 ? FINAL_TONIC_S : PATH_STEP_S,
        gain: QUESTION_NOTE_GAIN,
      })),
      ...triad.map((midi) => ({ midi, at: finalAt, duration: FINAL_TONIC_S, gain: RESOLUTION_TRIAD_GAIN })),
    ],
    segments: path.map(({ degree }, i) => ({
      part: 'resolution',
      degree,
      from: i * PATH_STEP_S,
      to: i === path.length - 1 ? finalAt + FINAL_TONIC_S : (i + 1) * PATH_STEP_S,
    })),
  };
}

/** What the UI shows as sounding: the part playing and, on a resolution step, its degree. */
export type Sounding = Omit<Segment, 'from' | 'to'>;

export interface HighlightChange {
  /** Milliseconds from the moment `playSchedule` resolves. */
  atMs: number;
  /** `null`: nothing is sounding from then on. */
  sounding: Sounding | null;
}

/**
 * When the sounding part changes, for the playback hook's timers: `startsInMs` is the engine's delay until the
 * schedule reaches the speaker. Adjacent segments hand over directly; a gap or the end goes through `null`.
 */
export function highlightPlan(segments: readonly Segment[], startsInMs: number): HighlightChange[] {
  const ms = (s: number) => Math.round(startsInMs + s * 1000);
  const sorted = [...segments].sort((a, b) => a.from - b.from);
  return sorted.flatMap(({ from, to, ...sounding }, i) => {
    const next = sorted[i + 1];
    const start = { atMs: ms(from), sounding };
    return next && ms(next.from) <= ms(to) ? [start] : [start, { atMs: ms(to), sounding: null }];
  });
}
