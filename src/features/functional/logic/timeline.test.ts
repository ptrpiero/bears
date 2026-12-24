import { describe, expect, it } from 'vitest';
import { CADENCE_IDS, CADENCE_POSITIONS, voiceCadence } from './cadences';
import { DIATONIC_DEGREES } from '../../../core/music/logic/degrees';
import { TONIC_MIN, TONICS } from './keys';
import { FUNCTIONAL_LEVEL_IDS, FUNCTIONAL_LEVELS, registerPositions } from './levels';
import { resolutionDegrees } from './resolution';
import type { ChordQuestion, DegreeQuestion, MelodyQuestion } from './question';
import { chordPath } from './chords';
import {
  CADENCE_GAP_S,
  cadenceTimeline,
  CHORD_S,
  CHORD_VOICE_GAIN,
  compareTimeline,
  DEFAULT_NOTE_S,
  DRONE_S,
  DRONE_TIMBRE,
  droneTimeline,
  FINAL_CHORD_S,
  FINAL_TONIC_S,
  highlightPlan,
  MELODY_LIGHT_GAP_S,
  melodyTimeline,
  noteTimeline,
  pairTimeline,
  PATH_STEP_S,
  RESOLUTION_BAND,
  QUESTION_NOTE_GAIN,
  RESOLUTION_TRIAD_GAIN,
  RESOLUTION_TRIAD_OFFSETS,
  resolutionTimeline,
  roundTimeline,
  type Segment,
} from './timeline';

const T = TONIC_MIN;

const question = (overrides: Partial<DegreeQuestion> = {}): DegreeQuestion => ({
  mode: 'major',
  kind: 'degree',
  tonic: T,
  cadenceId: 'M-IVVI',
  position: 'A',
  degree: '4',
  midi: T + 5,
  ...overrides,
});

/** A release that depends on the register, as the piano's does. */
const release = (midi: number) => (midi < T ? 0.3 : 0.15);

describe('cadenceTimeline', () => {
  it('plays the voiced chords CHORD_S apart, the final one held FINAL_CHORD_S, each voice at 1/√4', () => {
    const q = question();
    const { notes, segments } = cadenceTimeline(q);
    const chords = voiceCadence(q.cadenceId, q.position, q.tonic);
    const finalAt = (chords.length - 1) * CHORD_S;
    expect(notes.map((n) => n.midi)).toEqual(chords.flat());
    expect([...new Set(notes.map((n) => n.at))]).toEqual(chords.map((_, i) => i * CHORD_S));
    expect(notes.filter((n) => n.at === finalAt).every((n) => n.duration === FINAL_CHORD_S)).toBe(true);
    expect(notes.filter((n) => n.at < finalAt).every((n) => n.duration === CHORD_S)).toBe(true);
    expect(CHORD_VOICE_GAIN).toBe(1 / Math.sqrt(4));
    expect(notes.every((n) => n.gain === CHORD_VOICE_GAIN && n.timbre === undefined)).toBe(true);
    expect(segments).toEqual([{ part: 'cadence', from: 0, to: finalAt + FINAL_CHORD_S }]);
  });

  it('shortens the chords before the last by their release, so the tails end at the next chord', () => {
    const { notes, segments } = cadenceTimeline(question({ cadenceId: 'M-V7I' }), { release });
    const finalAt = 2 * CHORD_S;
    for (const n of notes.filter((n) => n.at < finalAt)) expect(n.at + n.duration + release(n.midi)).toBeCloseTo(n.at + CHORD_S);
    expect(notes.filter((n) => n.at === finalAt).every((n) => n.duration === FINAL_CHORD_S)).toBe(true);
    // The bass has the longest release.
    expect(segments[0]?.to).toBeCloseTo(finalAt + FINAL_CHORD_S + release(T - 12));
  });

  it('stamps the cadence notes with the cadence timbre', () => {
    expect(cadenceTimeline(question(), { cadenceTimbre: 'triangle' }).notes.every((n) => n.timbre === 'triangle')).toBe(true);
  });
});

describe('noteTimeline', () => {
  it('plays the question note alone for the given duration, at the soprano level', () => {
    const noteDuration = DEFAULT_NOTE_S * 0.8;
    expect(noteTimeline(question(), { noteDuration })).toEqual({
      notes: [{ midi: T + 5, at: 0, duration: noteDuration, gain: QUESTION_NOTE_GAIN }],
      segments: [{ part: 'note', from: 0, to: noteDuration }],
    });
    expect(noteTimeline(question()).notes[0]?.duration).toBe(DEFAULT_NOTE_S);
    expect(QUESTION_NOTE_GAIN).toBe(CHORD_VOICE_GAIN);
  });
});

describe('melodies (#142)', () => {
  const melody: MelodyQuestion = {
    ...question({ degree: '3', midi: T + 4 }),
    kind: 'melody',
    melody: [
      { degree: '5', midi: T + 7 },
      { degree: '4', midi: T + 5 },
      { degree: '3', midi: T + 4 },
    ],
  };
  const noteDuration = 0.5;

  it('plays a melody’s notes one after the other, each for the note duration, as one note segment naming no degree', () => {
    expect(noteTimeline(melody, { noteDuration })).toEqual({
      notes: [T + 7, T + 5, T + 4].map((midi, i) => ({ midi, at: i * noteDuration, duration: noteDuration, gain: QUESTION_NOTE_GAIN })),
      segments: [{ part: 'note', from: 0, to: 3 * noteDuration }],
    });
    const round = roundTimeline(melody, { noteDuration });
    expect(round.notes.slice(-3).map((n) => n.midi)).toEqual([T + 7, T + 5, T + 4]);
    expect(round.segments.every((s) => s.degree === undefined)).toBe(true);
  });

  it('replays it after the answer with one melody segment per note, carrying its degree', () => {
    const timeline = melodyTimeline(melody, { noteDuration });
    expect(timeline.notes).toEqual(noteTimeline(melody, { noteDuration }).notes);
    const end = (i: number) => i * noteDuration - MELODY_LIGHT_GAP_S;
    expect(timeline.segments).toEqual([
      { part: 'melody', degree: '5', from: 0, to: end(1) },
      { part: 'melody', degree: '4', from: noteDuration, to: end(2) },
      { part: 'melody', degree: '3', from: 2 * noteDuration, to: end(3) },
    ]);
  });

  it('breaks the light between two notes of the same degree, so both show', () => {
    const octave: MelodyQuestion = { ...melody, melody: [{ degree: '1', midi: T }, { degree: '1', midi: T + 12 }, { degree: '3', midi: T + 4 }] };
    const plan = highlightPlan(melodyTimeline(octave, { noteDuration }).segments, 0);
    expect(plan.map((c) => c.sounding?.degree ?? null)).toEqual(['1', null, '1', null, '3', null]);
    expect(plan[1]?.atMs).toBe(Math.round((noteDuration - MELODY_LIGHT_GAP_S) * 1000));
  });
});

describe('roundTimeline', () => {
  it('leaves CADENCE_GAP_S (±0.05) of silence after the final chord’s release, for every cadence and position', () => {
    const noteDuration = DEFAULT_NOTE_S * 1.5;
    for (const cadenceId of CADENCE_IDS) {
      for (const position of CADENCE_POSITIONS) {
        const q = question({ cadenceId, position });
        const { notes, segments } = roundTimeline(q, { noteDuration, release, cadenceTimbre: 'triangle' });
        const cadenceNotes = notes.slice(0, -1);
        const silenceFrom = Math.max(...cadenceNotes.map((n) => n.at + n.duration + release(n.midi)));
        const note = notes.at(-1)!;
        expect(note).toEqual({ midi: q.midi, at: note.at, duration: noteDuration, gain: QUESTION_NOTE_GAIN });
        expect(Math.abs(note.at - silenceFrom - CADENCE_GAP_S)).toBeLessThanOrEqual(0.05);
        expect(cadenceNotes.every((n) => n.timbre === 'triangle')).toBe(true);
        expect(segments.map((s) => s.part)).toEqual(['cadence', 'note']);
        expect(segments[1]).toEqual({ part: 'note', from: note.at, to: note.at + noteDuration });
      }
    }
  });

  it('starts the note CADENCE_GAP_S after the final chord without a release', () => {
    const { notes } = roundTimeline(question());
    expect(notes.at(-1)!.at).toBeCloseTo(3 * CHORD_S + FINAL_CHORD_S + CADENCE_GAP_S);
  });

  it('never names the question degree in its segments', () => {
    expect(roundTimeline(question()).segments.every((s) => s.degree === undefined)).toBe(true);
  });
});

describe('resolution band', () => {
  it('keeps every resolution note, path and triad, inside RESOLUTION_BAND for every key, degree and position', () => {
    for (const tonic of TONICS) {
      for (const level of FUNCTIONAL_LEVEL_IDS) {
        const { mode, degrees, register } = FUNCTIONAL_LEVELS[level];
        for (const degree of degrees) {
          for (const offset of registerPositions(degree, register, tonic)) {
            const asked = question({ mode, tonic, degree, midi: tonic + offset });
            for (const note of resolutionTimeline(asked).notes) {
              expect(note.midi).toBeGreaterThanOrEqual(RESOLUTION_BAND.low);
              expect(note.midi).toBeLessThanOrEqual(RESOLUTION_BAND.high);
            }
          }
        }
      }
    }
  });

  it('voices the triad above a low arrival and under a high one', () => {
    const low = resolutionTimeline(question({ tonic: 55, degree: '4', midi: 48 })).notes.map((n) => n.midi);
    expect(low.slice(-3)).toEqual([43, 47, 50]);
    const high = resolutionTimeline(question({ tonic: 60, degree: '5', midi: 67 })).notes.map((n) => n.midi);
    expect(high.slice(-3)).toEqual([60, 64, 67]);
  });
});

describe('minor resolution', () => {
  it('voices the soft triad under the arrival as a minor triad: minor third, fifth', () => {
    const { notes } = resolutionTimeline(question({ mode: 'minor', cadenceId: 'm-ivVi', degree: 'b6', midi: T + 8 }));
    const triad = notes.filter((n) => n.gain === RESOLUTION_TRIAD_GAIN).map((n) => n.midi - T);
    // The path b6 – 5 – 1' arrives on T+12: the triad is T, T+3, T+7.
    expect(triad).toEqual([0, 3, 7]);
    expect(triad).toEqual(RESOLUTION_TRIAD_OFFSETS.minor!.map((offset) => offset + 12));
    expect(notes.filter((n) => n.gain === QUESTION_NOTE_GAIN).map((n) => n.midi - T)).toEqual([8, 7, 12]);
  });

  it('lights the flat degrees in the path of a b6', () => {
    const { segments } = resolutionTimeline(question({ mode: 'minor', cadenceId: 'm-ivVi', degree: 'b6', midi: T + 8 }));
    expect(segments.map((s) => s.degree)).toEqual(['b6', '5', '1']);
  });
});

describe('resolutionTimeline', () => {
  it('plays the path in PATH_STEP_S steps and the final tonic FINAL_TONIC_S over a soft triad below it', () => {
    const { notes, segments } = resolutionTimeline(question({ degree: '4', midi: T + 5 }));
    const path = notes.filter((n) => n.gain === QUESTION_NOTE_GAIN);
    expect(path.map((n) => n.midi - T)).toEqual([5, 4, 2, 0]);
    expect(path.map((n) => n.at)).toEqual([0, 1, 2, 3].map((i) => expect.closeTo(i * PATH_STEP_S)));
    expect(path.map((n) => n.duration)).toEqual([PATH_STEP_S, PATH_STEP_S, PATH_STEP_S, FINAL_TONIC_S]);
    const triad = notes.filter((n) => n.gain === RESOLUTION_TRIAD_GAIN);
    expect(triad.map((n) => n.midi)).toEqual(RESOLUTION_TRIAD_OFFSETS.major!.map((offset) => T + offset));
    expect(triad.map((n) => n.midi - T)).toEqual([-12, -8, -5]);
    expect(triad.every((n) => n.at === path.at(-1)!.at && n.duration === FINAL_TONIC_S)).toBe(true);
    expect(segments.map((s) => s.degree)).toEqual(['4', '3', '2', '1']);
    expect(segments.every((s) => s.part === 'resolution')).toBe(true);
    expect(segments.at(-1)!.to).toBeCloseTo(3 * PATH_STEP_S + FINAL_TONIC_S);
  });

  it('repeats the tonic with the triad below it for degree 1', () => {
    const { notes, segments } = resolutionTimeline(question({ degree: '1', midi: T + 12 }));
    expect(notes.map((n) => n.midi - T)).toEqual([12, 0, 4, 7]);
    expect(segments).toEqual([{ part: 'resolution', degree: '1', from: 0, to: FINAL_TONIC_S }]);
  });

  it('goes up to the upper tonic from 7 and voices the triad under it', () => {
    const { notes, segments } = resolutionTimeline(question({ degree: '7', midi: T + 11 }));
    expect(segments.map((s) => s.degree)).toEqual(['7', '1']);
    expect(notes.map((n) => n.midi - T)).toEqual([11, 12, 0, 4, 7]);
  });
});

describe('compareTimeline', () => {
  it('plays the tapped degree nearest the question note, then its path, as compare segments carrying each degree', () => {
    const asked = question({ degree: '5', tonic: 60, midi: 55 });
    const { notes, segments } = compareTimeline(asked, '4');
    expect(notes.slice(0, 4).map((n) => n.midi)).toEqual([53, 52, 50, 48]);
    expect(segments.map((s) => [s.part, s.degree])).toEqual([['compare', '4'], ['compare', '3'], ['compare', '2'], ['compare', '1']]);
    // The same notes as the resolution of a question asked on that note.
    expect(notes).toEqual(resolutionTimeline({ ...asked, degree: '4', midi: 53 }).notes);
  });

  it('plays the question degree itself on its own note', () => {
    const asked = question({ degree: '3', tonic: 60, midi: 64 });
    expect(compareTimeline(asked, '3').notes).toEqual(resolutionTimeline(asked).notes);
  });

  it('keeps every note inside RESOLUTION_BAND for every key, level, degree and tapped degree', () => {
    for (const tonic of TONICS) {
      for (const level of FUNCTIONAL_LEVEL_IDS) {
        const { mode, degrees, register } = FUNCTIONAL_LEVELS[level];
        for (const degree of degrees) {
          for (const offset of registerPositions(degree, register, tonic)) {
            const asked = question({ mode, tonic, degree, midi: tonic + offset });
            for (const tapped of degrees) {
              for (const note of compareTimeline(asked, tapped).notes) {
                expect(note.midi).toBeGreaterThanOrEqual(RESOLUTION_BAND.low);
                expect(note.midi).toBeLessThanOrEqual(RESOLUTION_BAND.high);
              }
            }
          }
        }
      }
    }
  });
});

describe('droneTimeline', () => {
  it('holds the tonic nearest the note to sing, sustained, at the question note level, lighting degree 1', () => {
    expect(droneTimeline(question({ degree: '6', tonic: 60, midi: 69 }))).toEqual({
      notes: [{ midi: 72, at: 0, duration: DRONE_S, gain: QUESTION_NOTE_GAIN, timbre: DRONE_TIMBRE }],
      segments: [{ part: 'drone', degree: '1', from: 0, to: DRONE_S }],
    });
    expect(droneTimeline(question({ degree: '3', tonic: 60, midi: 52 })).notes[0]?.midi).toBe(48);
    expect(droneTimeline(question({ degree: '1', tonic: 48, midi: 60 })).notes[0]?.midi).toBe(60);
  });
});

describe('highlightPlan', () => {
  it('lights each resolution step in turn, shifted by the output delay, then clears', () => {
    const delay = 40;
    const ms = (s: number) => Math.round(delay + s * 1000);
    const { segments } = resolutionTimeline(question({ degree: '3', midi: T + 4 }));
    expect(highlightPlan(segments, delay)).toEqual([
      { atMs: ms(0), sounding: { part: 'resolution', degree: '3' } },
      { atMs: ms(PATH_STEP_S), sounding: { part: 'resolution', degree: '2' } },
      { atMs: ms(2 * PATH_STEP_S), sounding: { part: 'resolution', degree: '1' } },
      { atMs: ms(2 * PATH_STEP_S + FINAL_TONIC_S), sounding: null },
    ]);
  });

  it('goes through null in the gap between the cadence and the note', () => {
    const { segments } = roundTimeline(question());
    const [cadence, note] = segments as [Segment, Segment];
    const ms = (s: number) => Math.round(s * 1000);
    expect(highlightPlan([note, cadence], 0)).toEqual([
      { atMs: 0, sounding: { part: 'cadence' } },
      { atMs: ms(cadence.to), sounding: null },
      { atMs: ms(note.from), sounding: { part: 'note' } },
      { atMs: ms(note.to), sounding: null },
    ]);
  });

  it('lights the path of every degree in order, and never a degree while a round plays', () => {
    for (const degree of DIATONIC_DEGREES) {
      for (const register of ['narrow', 'wide'] as const) {
        for (const offset of registerPositions(degree, register, T)) {
          const q = question({ degree, midi: T + offset });
          const lit = highlightPlan(resolutionTimeline(q).segments, 0).flatMap(({ sounding }) => (sounding ? [sounding.degree] : []));
          expect(lit).toEqual(resolutionDegrees('major', degree));
          expect(highlightPlan(roundTimeline(q).segments, 0).every(({ sounding }) => sounding?.degree === undefined)).toBe(true);
        }
      }
    }
  });

  it('is empty without segments', () => {
    expect(highlightPlan([], 100)).toEqual([]);
  });
});

describe('chords (#143)', () => {
  // V in C at T: G bass, G B D.
  const chord: ChordQuestion = { ...question({ degree: '5', midi: T + 14 }), kind: 'chord', chord: [T - 5, T + 7, T + 11, T + 14], inverted: false, chordLevel: 1 };
  const options = { noteDuration: 0.8, release, cadenceTimbre: 'triangle' as const };

  it('plays the chord as the question: its four notes together for the note duration, at the chord voices gain, in the cadence timbre', () => {
    const { notes, segments } = noteTimeline(chord, options);
    expect(notes).toEqual(chord.chord.map((midi) => ({ midi, at: 0, duration: 0.8, gain: CHORD_VOICE_GAIN, timbre: 'triangle' })));
    expect(segments).toEqual([{ part: 'note', from: 0, to: 0.8 }]);
    const round = roundTimeline(chord, options);
    expect(round.notes.filter((n) => n.at === round.segments.at(-1)?.from)).toHaveLength(4);
  });

  it('resolves to its continuation like a cadence, each chord lighting its root', () => {
    const { notes, segments } = resolutionTimeline(chord, options);
    expect(segments.map((s) => s.degree)).toEqual(chordPath('major', '5'));
    expect(segments).toEqual([
      { part: 'resolution', degree: '5', from: 0, to: CHORD_S },
      { part: 'resolution', degree: '1', from: CHORD_S, to: CHORD_S + FINAL_CHORD_S },
    ]);
    expect(notes.slice(0, 4).map((n) => n.midi)).toEqual(chord.chord);
    expect(notes.slice(0, 4).every((n) => n.duration === CHORD_S - release(n.midi) && n.timbre === 'triangle')).toBe(true);
    expect(notes.slice(4).map((n) => n.midi)).toEqual([T - 12, T + 4, T + 7, T + 12]);
    expect(notes.slice(4).every((n) => n.at === CHORD_S && n.duration === FINAL_CHORD_S)).toBe(true);
  });

  it('compares another chord: that chord near the question, then its continuation, as compare segments', () => {
    const { notes, segments } = compareTimeline(chord, '4', options);
    expect(segments.map((s) => [s.part, s.degree])).toEqual([
      ['compare', '4'],
      ['compare', '1'],
    ]);
    // IV in root position, its upper voices nearest G B D.
    expect(notes.slice(0, 4).map((n) => n.midi)).toEqual([T - 7, T + 5, T + 9, T + 12]);
  });
});

describe('pairTimeline', () => {
  it('plays the degree chosen, then the one asked, each lighting its key', () => {
    // Asked 4 (F over C), chosen 5: the nearest 5 is a whole tone above.
    const { notes, segments } = pairTimeline(question(), '5', { noteDuration: 1 });
    expect(notes.map(({ midi, at }) => ({ midi, at }))).toEqual([{ midi: T + 7, at: 0 }, { midi: T + 5, at: 1 }]);
    expect(segments.map(({ part, degree }) => ({ part, degree }))).toEqual([{ part: 'pair', degree: '5' }, { part: 'pair', degree: '4' }]);
  });
});
