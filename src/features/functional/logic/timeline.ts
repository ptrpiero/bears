/**
 * What a round plays, as a pure schedule of notes plus the segments the UI follows (engineering §1.1, §1.2;
 * musicologist §2.3, §4.1). The engine plays `notes` as given (story #121's `playSchedule`); `segments` say what is
 * sounding when, so the playback hook can light the degree buttons in time (`highlightPlan`). Times are seconds from the start.
 *
 * Timing (fixed cadence tempo, decision D16):
 * - chords `CHORD_S` 0.65 s each, legato; the final tonic chord `FINAL_CHORD_S` 1.2 s;
 * - `CADENCE_GAP_S` 0.9 s of real silence between the end of the final chord's release and the question note;
 * - the question note lasts the user's `noteDuration` (`DEFAULT_NOTE_S` 1.0 s without one); a melody's notes (#142) each
 *   last as long, one after the other (`noteTimeline`), and so they do when the melody replays after the answer with
 *   each key lit (`melodyTimeline`, part `melody`, dark for `MELODY_LIGHT_GAP_S` between notes); Compare after a
 *   miss plays the degree chosen and the one asked the same way (`pairTimeline`, part `pair`);
 * - resolution steps `PATH_STEP_S` 0.3 s, the final tonic `FINAL_TONIC_S` 0.8 s over a soft tonic triad voiced under
 *   the arrival note (`RESOLUTION_TRIAD_OFFSETS`); when that would sound below `RESOLUTION_BAND` (an arrival in the low
 *   octaves of the wide register, where a bass is inaudible on phone speakers) the whole triad moves up an octave, so
 *   it sits on and above the arrival. The band's floor is the cadence bass floor (musicologist §2.5); with it, every
 *   resolution note of every question of every level (path and triad) lies inside `RESOLUTION_BAND`.
 *
 * - a chord question (#143, decision D29) sounds its four notes together for the user's `noteDuration`, at the chord
 *   voices' gain and in the cadence's timbre (it has a bass too); after the answer its continuation (`chordPath`) plays
 *   like the cadence, chords `CHORD_S` each, the final tonic `FINAL_CHORD_S`, one `resolution` segment per chord carrying
 *   its root, so the chord's key lights (`chordResolutionTimeline`); a chord compared after the answer plays the same way
 *   from that chord, voiced near the question's.
 *
 * Gains are relative to a single note: each of the 4 chord voices `CHORD_VOICE_GAIN` (1/√4), the question note and
 * the path at the soprano's level (`QUESTION_NOTE_GAIN`, so loudness hints at nothing), the triad under the final
 * tonic at half a chord voice (`RESOLUTION_TRIAD_GAIN`).
 *
 * Timbre (decision D15): `cadenceTimbre` stamps the cadence notes, so the cadence can override a timbre whose bass is
 * inaudible on phone speakers (the hook passes the engine's choice); every other note plays in the user's timbre, except
 * the sing exercise's tonic drone (`DRONE_TIMBRE`, sustained).
 *
 * `ScheduledNote` is structurally the engine's type (story #121, `core/audio/engine.ts`), defined here so the domain
 * imports no engine code: the hooks pass the notes straight through.
 */
import type { Timbre } from '../../../core/settings/logic/settings';
import { voiceCadence } from './cadences';
import { chordPath, voiceChordPath, voiceNear, type VoicedChord } from './chords';
import type { DegreeId, Mode } from '../../../core/music/logic/degrees';
import type { ChordQuestion, FunctionalQuestion } from './question';
import { nearestNote, resolutionPath } from './resolution';

export const CHORD_S = 0.65;
export const FINAL_CHORD_S = 1.2;
export const CADENCE_GAP_S = 0.9;
export const DEFAULT_NOTE_S = 1.0;
export const PATH_STEP_S = 0.3;
export const FINAL_TONIC_S = 0.8;
/** How long the sing exercise's tonic drone is held. */
export const DRONE_S = 3;
/** The drone's timbre, whatever the user's: it must sustain (a piano note dies away) and carry on phone speakers. */
export const DRONE_TIMBRE: Timbre = 'triangle';

export const CHORD_VOICE_GAIN = 1 / Math.sqrt(4);
export const QUESTION_NOTE_GAIN = CHORD_VOICE_GAIN;
export const RESOLUTION_TRIAD_GAIN = CHORD_VOICE_GAIN / 2;

/** The playable band of every resolution note, path and triad: the cadence bass floor (G2) up to a wide-register arrival plus a triad above it. */
export const RESOLUTION_BAND = { low: 43, high: 96 } as const;

/** The soft tonic triad under the resolution's arrival note, in semitones from it (minor: the minor third, `[-12, -9, -5]`). */
export const RESOLUTION_TRIAD_OFFSETS: Readonly<Partial<Record<Mode, readonly number[]>>> = { major: [-12, -8, -5], minor: [-12, -9, -5] };

/**
 * A note to play: `at` and `duration` (held time, the release follows) in seconds, `gain` relative to a single note
 * (default 1), `timbre` overriding the user's.
 */
export interface ScheduledNote {
  midi: number;
  at: number;
  duration: number;
  gain?: number;
  timbre?: Timbre;
}

/**
 * What is sounding: the cadence, the question note (or melody), the resolution path, a degree tapped after the answer
 * (compare), a melody replayed after the answer with its keys lit, or the sing exercise's tonic drone.
 */
export type TimelinePart = 'cadence' | 'note' | 'resolution' | 'compare' | 'pair' | 'melody' | 'drone';

/** A stretch of a timeline. `degree` only on resolution, compare and answered melody steps and on the drone (1): the question never names its degree. */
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
   * Release time (s) of a cadence note in the timbre that plays it (`noteRelease` in `core/audio/envelope.ts`). A chord
   * before the last is held `CHORD_S` minus its release, so its tails end as the next chord starts; the cadence
   * segment lasts until the final chord's longest release ends. Default: no release.
   */
  release?: (midi: number) => number;
  /** Timbre of the cadence notes (default: the user's). */
  cadenceTimbre?: Timbre;
}

/** The round's cadence alone (the "Cadence" replay). */
export function cadenceTimeline(question: FunctionalQuestion, { release = () => 0, cadenceTimbre }: TimelineOptions = {}): Timeline {
  const chords = voiceCadence(question.cadenceId, question.position, question.tonic);
  const finalAt = (chords.length - 1) * CHORD_S;
  const notes: ScheduledNote[] = chords.flatMap((chord, i) =>
    chord.map((midi) => ({
      midi,
      at: i * CHORD_S,
      duration: i === chords.length - 1 ? FINAL_CHORD_S : Math.max(CHORD_S / 2, CHORD_S - release(midi)),
      gain: CHORD_VOICE_GAIN,
      ...(cadenceTimbre && { timbre: cadenceTimbre }),
    })),
  );
  const finalRelease = Math.max(0, ...(chords.at(-1) ?? []).map(release));
  return { notes, segments: [{ part: 'cadence', from: 0, to: finalAt + FINAL_CHORD_S + finalRelease }] };
}

/** The notes of a question, in order: a melody's, or the one question note. */
function questionNotes(question: FunctionalQuestion): readonly { degree: DegreeId; midi: number }[] {
  return question.kind === 'melody' ? question.melody : [question];
}

/** The note of each chord voice: held `duration`, at the chord voices' gain, in the cadence's timbre. */
function chordNotes(chord: readonly number[], at: number, duration: (midi: number) => number, cadenceTimbre?: Timbre): ScheduledNote[] {
  return chord.map((midi) => ({ midi, at, duration: duration(midi), gain: CHORD_VOICE_GAIN, ...(cadenceTimbre && { timbre: cadenceTimbre }) }));
}

/** The question note alone (the "Note" replay), a melody's notes one after the other (the "Melody" replay) or a chord's notes together (the "Chord" replay): one `note` segment. */
export function noteTimeline(question: FunctionalQuestion, { noteDuration = DEFAULT_NOTE_S, cadenceTimbre }: TimelineOptions = {}): Timeline {
  if (question.kind === 'chord') {
    return { notes: chordNotes(question.chord, 0, () => noteDuration, cadenceTimbre), segments: [{ part: 'note', from: 0, to: noteDuration }] };
  }
  const notes = questionNotes(question);
  return {
    notes: notes.map(({ midi }, i) => ({ midi, at: i * noteDuration, duration: noteDuration, gain: QUESTION_NOTE_GAIN })),
    segments: [{ part: 'note', from: 0, to: notes.length * noteDuration }],
  };
}

/**
 * A melody's lit key goes dark this long (s) before the next note, so two notes of the same degree in a row (`1 → 1'`
 * at M3) show as two flashes, not one long one (`highlightPlan` passes through `null` in the gap).
 */
export const MELODY_LIGHT_GAP_S = 0.08;

/** A melody replayed after the answer: the same notes as `noteTimeline`, one `melody` segment per note carrying its degree (ending `MELODY_LIGHT_GAP_S` early), so its key lights. */
export function melodyTimeline(question: FunctionalQuestion, { noteDuration = DEFAULT_NOTE_S }: TimelineOptions = {}): Timeline {
  return {
    notes: noteTimeline(question, { noteDuration }).notes,
    segments: questionNotes(question).map(({ degree }, i) => ({ part: 'melody', degree, from: i * noteDuration, to: (i + 1) * noteDuration - MELODY_LIGHT_GAP_S })),
  };
}

/** A round's start: the cadence, `CADENCE_GAP_S` of silence after its last release, then the question note. */
export function roundTimeline(question: FunctionalQuestion, options: TimelineOptions = {}): Timeline {
  const cadence = cadenceTimeline(question, options);
  const note = noteTimeline(question, options);
  const offset = (cadence.segments.at(-1)?.to ?? 0) + CADENCE_GAP_S;
  return {
    notes: [...cadence.notes, ...note.notes.map((n) => ({ ...n, at: n.at + offset }))],
    segments: [...cadence.segments, ...note.segments.map((s) => ({ ...s, from: s.from + offset, to: s.to + offset }))],
  };
}

/** A progression of chords played like the cadence: `CHORD_S` each (released in time), the last `FINAL_CHORD_S`; one `resolution` segment per chord, carrying its root. */
function progressionTimeline(chords: readonly VoicedChord[], { release = () => 0, cadenceTimbre }: TimelineOptions): Timeline {
  const finalAt = (chords.length - 1) * CHORD_S;
  const last = (i: number) => i === chords.length - 1;
  return {
    notes: chords.flatMap(({ notes }, i) =>
      chordNotes(notes, i * CHORD_S, (midi) => (last(i) ? FINAL_CHORD_S : Math.max(CHORD_S / 2, CHORD_S - release(midi))), cadenceTimbre),
    ),
    segments: chords.map(({ root }, i) => ({ part: 'resolution', degree: root, from: i * CHORD_S, to: last(i) ? finalAt + FINAL_CHORD_S : (i + 1) * CHORD_S })),
  };
}

/** A chord's continuation after the answer (#143): the chord as asked, then its path home (`chordPath`), voiced smoothly. */
function chordResolutionTimeline(question: ChordQuestion, options: TimelineOptions): Timeline {
  return progressionTimeline(voiceChordPath(question.mode, question.tonic, chordPath(question.mode, question.degree), question.chord), options);
}

/**
 * The question note's way home (`resolutionPath`), one segment per step, with the soft tonic triad under the final
 * tonic. After a wrong answer only this path plays (the correct identity, decision D10). A chord question plays its
 * continuation instead (`chordResolutionTimeline`, in the cadence's timbre from `options`).
 */
export function resolutionTimeline(question: FunctionalQuestion, options: TimelineOptions = {}): Timeline {
  if (question.kind === 'chord') return chordResolutionTimeline(question, options);
  const path = resolutionPath(question);
  const finalAt = (path.length - 1) * PATH_STEP_S;
  const arrival = path.at(-1)?.midi ?? question.tonic;
  const offsets = RESOLUTION_TRIAD_OFFSETS[question.mode];
  if (!offsets) throw new Error(`No ${question.mode} resolution triad`);
  const under = offsets.map((offset) => arrival + offset);
  const triad = Math.min(...under) < RESOLUTION_BAND.low ? under.map((midi) => midi + 12) : under;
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

/**
 * A degree tapped after the answer (compare, decision D8): its note in the round's key, in the register nearest the
 * question note (`nearestNote`), then its own path home, the same as the resolution's (`resolutionTimeline` of the
 * question moved onto that degree; its first step is the note itself, an octave higher or lower when that would leave
 * `RESOLUTION_BAND`). A chord question compares chords: the chord tapped, voiced near the question's, and its continuation.
 * The segments are `compare` ones that carry
 * each step's degree, so its key lights in time; the resolution button does not show the playing state.
 */
export function compareTimeline(question: FunctionalQuestion, degree: DegreeId, options: TimelineOptions = {}): Timeline {
  if (question.kind === 'chord') {
    // The chord tapped, in root position near the question's upper voices, then its own continuation.
    const from = question.chord.slice(1).map((midi) => midi - question.tonic);
    const first = voiceNear(question.mode, degree, question.tonic, from).notes;
    const { notes, segments } = progressionTimeline(voiceChordPath(question.mode, question.tonic, chordPath(question.mode, degree), first), options);
    return { notes, segments: segments.map((segment) => ({ ...segment, part: 'compare' })) };
  }
  const midi = nearestNote(degree, question.tonic, question.midi);
  const { notes, segments } = resolutionTimeline({ ...question, degree, midi });
  // A degree a tritone below a low question note, or above a high one, could leave the band: the whole timeline then moves an octave.
  const lowest = Math.min(...notes.map((n) => n.midi));
  const highest = Math.max(...notes.map((n) => n.midi));
  const shift = lowest < RESOLUTION_BAND.low ? 12 : highest > RESOLUTION_BAND.high ? -12 : 0;
  return {
    notes: shift === 0 ? notes : notes.map((n) => ({ ...n, midi: n.midi + shift })),
    segments: segments.map((segment) => ({ ...segment, part: 'compare' })),
  };
}

/** Compare after a miss: the degree chosen (its note nearest the one asked), then the one asked, back to back like a melody. */
export function pairTimeline(question: FunctionalQuestion, chosen: DegreeId, options: TimelineOptions = {}): Timeline {
  const { degree, midi } = question;
  const melody = [{ degree: chosen, midi: nearestNote(chosen, question.tonic, midi) }, { degree, midi }];
  const { notes, segments } = melodyTimeline({ ...question, kind: 'melody', melody }, options);
  return { notes, segments: segments.map((segment) => ({ ...segment, part: 'pair' })) };
}

/**
 * The sing exercise's tonic drone (story #145, musicologist §1.6): the tonic nearest the note to sing (`nearestNote`, so
 * it lies in the voice's register), held `DRONE_S` in `DRONE_TIMBRE` at the question note's level. A hint, never the
 * default context: it plays only on request, and its segment carries degree 1, so the tonic's slot lights while it sounds.
 */
export function droneTimeline(question: FunctionalQuestion): Timeline {
  const midi = nearestNote('1', question.tonic, question.midi);
  return {
    notes: [{ midi, at: 0, duration: DRONE_S, gain: QUESTION_NOTE_GAIN, timbre: DRONE_TIMBRE }],
    segments: [{ part: 'drone', degree: '1', from: 0, to: DRONE_S }],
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
