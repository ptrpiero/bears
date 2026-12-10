import { describe, expect, it } from 'vitest';
import { voiceCadence } from './cadences';
import type { FunctionalQuestion } from './question';
import {
  CADENCE_GAP_S,
  cadenceTimeline,
  CHORD_S,
  CHORD_VOICE_GAIN,
  DEFAULT_NOTE_S,
  FINAL_CHORD_S,
  FINAL_TONIC_S,
  highlightPlan,
  noteTimeline,
  PATH_STEP_S,
  QUESTION_NOTE_GAIN,
  RESOLUTION_TRIAD_GAIN,
  resolutionTimeline,
  roundTimeline,
  type Segment,
} from './timeline';

const question = (overrides: Partial<FunctionalQuestion> = {}): FunctionalQuestion => ({
  mode: 'major',
  kind: 'degree',
  tonic: 60,
  cadenceId: 'M-IVVI',
  position: 'A',
  degree: '4',
  midi: 65,
  ...overrides,
});

describe('cadenceTimeline', () => {
  it('plays the voiced chords 0.65 s apart, the final one held 1.2 s, each voice at 1/√4', () => {
    const q = question();
    const { notes, segments } = cadenceTimeline(q);
    const chords = voiceCadence(q.cadenceId, q.position, q.tonic);
    expect(notes.map((n) => n.midi)).toEqual(chords.flat());
    expect([...new Set(notes.map((n) => n.at))]).toEqual([0, CHORD_S, 2 * CHORD_S, 3 * CHORD_S]);
    expect(notes.filter((n) => n.at === 3 * CHORD_S).every((n) => n.duration === FINAL_CHORD_S)).toBe(true);
    expect(notes.filter((n) => n.at < 3 * CHORD_S).every((n) => n.duration === CHORD_S)).toBe(true);
    expect(CHORD_VOICE_GAIN).toBe(0.5);
    expect(notes.every((n) => n.gain === CHORD_VOICE_GAIN)).toBe(true);
    expect(segments).toEqual([{ part: 'cadence', from: 0, to: 3 * CHORD_S + FINAL_CHORD_S }]);
  });

  it('shortens the chords before the last by their release, so the tails end at the next chord', () => {
    const { notes } = cadenceTimeline(question({ cadenceId: 'M-V7I' }), { release: (midi) => (midi < 60 ? 0.3 : 0.15) });
    for (const n of notes.filter((n) => n.at < 2 * CHORD_S)) {
      expect(n.at + n.duration + (n.midi < 60 ? 0.3 : 0.15)).toBeCloseTo(n.at + CHORD_S);
    }
    expect(notes.filter((n) => n.at === 2 * CHORD_S).every((n) => n.duration === FINAL_CHORD_S)).toBe(true);
  });

  it('lasts about 3.2 s for the longest cadence and 2.5 s for I–V7–I', () => {
    expect(cadenceTimeline(question()).segments[0]?.to).toBeCloseTo(3.15);
    expect(cadenceTimeline(question({ cadenceId: 'M-V7I' })).segments[0]?.to).toBeCloseTo(2.5);
  });
});

describe('noteTimeline', () => {
  it('plays the question note alone for the given duration, at the soprano level', () => {
    expect(noteTimeline(question(), { noteDuration: 0.8 })).toEqual({
      notes: [{ midi: 65, at: 0, duration: 0.8, gain: QUESTION_NOTE_GAIN }],
      segments: [{ part: 'note', from: 0, to: 0.8 }],
    });
    expect(noteTimeline(question()).notes[0]?.duration).toBe(DEFAULT_NOTE_S);
    expect(QUESTION_NOTE_GAIN).toBe(CHORD_VOICE_GAIN);
  });
});

describe('roundTimeline', () => {
  it('starts the question note 0.9 s (±0.05) after the final chord ends, for every cadence and position', () => {
    for (const cadenceId of ['M-IVVI', 'M-iiVI', 'M-V7I'] as const) {
      for (const position of ['A', 'B'] as const) {
        const q = question({ cadenceId, position });
        const { notes, segments } = roundTimeline(q, { noteDuration: 1.5, release: () => 0.2 });
        const cadenceNotes = notes.slice(0, -1);
        const finalChordEnd = Math.max(...cadenceNotes.map((n) => n.at + n.duration));
        const note = notes.at(-1)!;
        expect(note).toMatchObject({ midi: q.midi, duration: 1.5, gain: QUESTION_NOTE_GAIN });
        expect(Math.abs(note.at - finalChordEnd - CADENCE_GAP_S)).toBeLessThanOrEqual(0.05);
        expect(segments.map((s) => s.part)).toEqual(['cadence', 'note']);
        expect(segments[1]).toEqual({ part: 'note', from: note.at, to: note.at + 1.5 });
      }
    }
  });

  it('never names the question degree in its segments', () => {
    expect(roundTimeline(question()).segments.every((s) => s.degree === undefined)).toBe(true);
  });
});

describe('resolutionTimeline', () => {
  it('plays the path in 0.3 s steps and the final tonic 0.8 s over the soft cadence triad', () => {
    const q = question({ degree: '4', midi: 65, position: 'B' });
    const { notes, segments } = resolutionTimeline(q);
    const path = notes.filter((n) => n.gain === QUESTION_NOTE_GAIN);
    expect(path.map((n) => n.midi)).toEqual([65, 64, 62, 60]);
    expect(path.map((n) => n.at)).toEqual([0, PATH_STEP_S, 2 * PATH_STEP_S, 3 * PATH_STEP_S].map((t) => expect.closeTo(t)));
    expect(path.map((n) => n.duration)).toEqual([PATH_STEP_S, PATH_STEP_S, PATH_STEP_S, FINAL_TONIC_S]);
    const triad = notes.filter((n) => n.gain === RESOLUTION_TRIAD_GAIN);
    // Position B's final chord is 48 | 60 64 67: the path already plays 60.
    expect(triad.map((n) => n.midi)).toEqual([48, 64, 67]);
    expect(triad.every((n) => n.at === path.at(-1)!.at && n.duration === FINAL_TONIC_S)).toBe(true);
    expect(segments.map((s) => s.degree)).toEqual(['4', '3', '2', '1']);
    expect(segments.every((s) => s.part === 'resolution')).toBe(true);
    expect(segments.at(-1)!.to).toBeCloseTo(3 * PATH_STEP_S + FINAL_TONIC_S);
  });

  it('repeats the tonic with the triad for degree 1', () => {
    const { notes, segments } = resolutionTimeline(question({ degree: '1', midi: 72, position: 'A' }));
    expect(notes.map((n) => n.midi)).toEqual([72, 48, 64, 67]);
    expect(segments).toEqual([{ part: 'resolution', degree: '1', from: 0, to: FINAL_TONIC_S }]);
  });

  it('goes up to the upper tonic from 7', () => {
    expect(resolutionTimeline(question({ degree: '7', midi: 71 })).segments.map((s) => s.degree)).toEqual(['7', '1']);
  });
});

describe('highlightPlan', () => {
  it('lights each resolution step in turn, shifted by the output delay, then clears', () => {
    const { segments } = resolutionTimeline(question({ degree: '3', midi: 64 }));
    expect(highlightPlan(segments, 40)).toEqual([
      { atMs: 40, sounding: { part: 'resolution', degree: '3' } },
      { atMs: 340, sounding: { part: 'resolution', degree: '2' } },
      { atMs: 640, sounding: { part: 'resolution', degree: '1' } },
      { atMs: 1440, sounding: null },
    ]);
  });

  it('goes through null in the gap between the cadence and the note', () => {
    const segments: Segment[] = [
      { part: 'note', from: 4.05, to: 5.05 },
      { part: 'cadence', from: 0, to: 3.15 },
    ];
    expect(highlightPlan(segments, 0)).toEqual([
      { atMs: 0, sounding: { part: 'cadence' } },
      { atMs: 3150, sounding: null },
      { atMs: 4050, sounding: { part: 'note' } },
      { atMs: 5050, sounding: null },
    ]);
  });

  it('is empty without segments', () => {
    expect(highlightPlan([], 100)).toEqual([]);
  });
});
