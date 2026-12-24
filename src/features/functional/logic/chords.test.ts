import { describe, expect, it } from 'vitest';
import { seededRng } from '../../../test/rng';
import {
  CHORD_BASS,
  CHORD_PATHS,
  CHORD_QUALITIES,
  CHORD_UPPER,
  chordBass,
  chordPath,
  chordQuality,
  chordRoots,
  chordTones,
  closeVoicings,
  INVERTIBLE_ROOTS,
  nearestVoicing,
  romanNumeral,
  voiceChordPath,
  voiceNear,
} from './chords';
import { DEGREE_SEMITONES, MODES, type DegreeId, type Mode } from '../../../core/music/logic/degrees';
import { CHORD_LEVEL_IDS, CHORD_LEVELS, chordLevelHint, isChordLevel } from './levels';
import { generateChordQuestion, MAX_DEGREE_REPEATS, type FunctionalQuestion } from './question';
import { cadencesOf } from './cadences';
import { pitchClassDistance, TONIC_MAX, TONIC_MIN } from './keys';

const pc = (n: number) => ((n % 12) + 12) % 12;
const everyChord = MODES.flatMap((mode) => chordRoots(mode).map((root) => [mode, root] as [Mode, DegreeId]));

describe('chord vocabulary', () => {
  it('names the triads of each mode with case, ° and ♭ (musicologist §1.5)', () => {
    expect(chordRoots('major').map((r) => romanNumeral('major', r))).toEqual(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°']);
    expect(chordRoots('minor').map((r) => romanNumeral('minor', r))).toEqual(['i', 'ii°', 'iv', 'V', '♭VI', '♭VII']);
    expect(() => chordQuality('minor', '3')).toThrow();
  });

  it('builds each chord from the scale of its mode: major and minor thirds, the diminished fifth, the raised 7 of the minor V', () => {
    expect(chordTones('major', '1')).toEqual([0, 4, 7]);
    expect(chordTones('major', '2')).toEqual([2, 5, 9]);
    expect(chordTones('major', '7')).toEqual([11, 14, 17]);
    expect(chordTones('minor', '5')).toEqual([7, 11, 14]);
    expect(chordTones('minor', 'b6')).toEqual([8, 12, 15]);
    expect(chordTones('minor', '2')).toEqual([2, 5, 8]);
    const intervals = { major: [4, 7], minor: [3, 7], diminished: [3, 6] };
    for (const [mode, root] of everyChord) {
      const [r, third, fifth] = chordTones(mode, root);
      expect([third - r, fifth - r]).toEqual(intervals[chordQuality(mode, root)]);
    }
  });

  it('puts the bass on the root (the third when inverted) between T-12 and T-1', () => {
    for (const [mode, root] of everyChord) {
      for (const inverted of [false, true]) {
        const bass = chordBass(mode, root, inverted);
        expect(bass).toBeGreaterThanOrEqual(CHORD_BASS.low);
        expect(bass).toBeLessThanOrEqual(CHORD_BASS.high);
        const [r, third] = chordTones(mode, root);
        expect(pc(bass)).toBe(pc(inverted ? third : r));
      }
    }
    expect(chordBass('major', '1')).toBe(-12);
    expect(chordBass('major', '5', true)).toBe(-1);
  });

  it('lists close voicings inside the upper span, each chord tone once within an octave, with different top notes', () => {
    for (const [mode, root] of everyChord) {
      const voicings = closeVoicings(mode, root, chordBass(mode, root));
      // Two at least (♭VI and ♭VII of minor have two in the span), each with its own top note.
      expect(voicings.length).toBeGreaterThanOrEqual(2);
      for (const v of voicings) {
        expect(v[0]).toBeGreaterThanOrEqual(CHORD_UPPER.low);
        expect(v[2]).toBeLessThanOrEqual(CHORD_UPPER.high);
        expect(v[2]! - v[0]!).toBeLessThan(12);
        expect(new Set(v.map(pc))).toEqual(new Set(chordTones(mode, root).map(pc)));
      }
      expect(new Set(voicings.map((v) => v[2])).size).toBe(voicings.length);
    }
  });

  it('ends every continuation on the tonic, in the chords of the mode, V–I and IV–I as the musicologist says', () => {
    for (const mode of MODES) {
      expect(Object.keys(CHORD_PATHS[mode])).toEqual(Object.keys(CHORD_QUALITIES[mode]));
      for (const root of chordRoots(mode)) {
        const path = chordPath(mode, root);
        expect(path[0]).toBe(root);
        expect(path.at(-1)).toBe('1');
        for (const step of path) expect(CHORD_QUALITIES[mode][step]).toBeDefined();
      }
    }
    expect(chordPath('major', '5')).toEqual(['5', '1']);
    expect(chordPath('major', '4')).toEqual(['4', '1']);
    expect(chordPath('major', '2')).toEqual(['2', '5', '1']);
  });

  it('voices a continuation smoothly: the first chord as asked, then root position with the nearest upper voices', () => {
    const first = [50, 62, 65, 69]; // ii in C: D bass, D F A
    const path = voiceChordPath('major', 60, ['2', '5', '1'], first);
    expect(path[0]).toEqual({ root: '2', notes: first });
    expect(path.map((c) => c.root)).toEqual(['2', '5', '1']);
    expect(path[1]?.notes[0]).toBe(60 + chordBass('major', '5'));
    expect(path[2]?.notes[0]).toBe(48);
    expect(path.map((c) => c.notes)).toEqual([first, [55, 62, 67, 71], [48, 64, 67, 72]]);
    // Every upper voice moves by at most a fourth (smooth voice leading), and each step's upper voices are the nearest voicing.
    for (let i = 1; i < path.length; i++) {
      const before = path[i - 1]!.notes.slice(1);
      const after = path[i]!.notes.slice(1);
      after.forEach((midi, v) => expect(Math.abs(midi - before[v]!)).toBeLessThanOrEqual(5));
      expect(after.map((m) => m - 60)).toEqual(nearestVoicing('major', path[i]!.root, before.map((m) => m - 60)));
    }
  });
});

describe('no doubled bass (review of #143)', () => {
  /** Every note of a chord has its own pitch, and the bass is below every upper voice. */
  const expectDistinct = (notes: readonly number[]) => {
    expect(new Set(notes).size).toBe(notes.length);
    const [bass = 0, ...upper] = notes;
    for (const midi of upper) expect(midi).toBeGreaterThan(bass);
  };

  it('holds for every chord, in root position and inverted, in every voicing, and along its continuation and a compare', () => {
    for (const [mode, root] of everyChord) {
      for (const inverted of [false, true]) {
        const bass = chordBass(mode, root, inverted);
        const voicings = closeVoicings(mode, root, bass);
        expect(voicings.length).toBeGreaterThanOrEqual(2);
        for (const upper of voicings) {
          const first = [bass, ...upper].map((offset) => 60 + offset);
          expectDistinct(first);
          for (const { notes } of voiceChordPath(mode, 60, chordPath(mode, root), first)) expectDistinct(notes);
          for (const other of chordRoots(mode)) {
            for (const { notes } of voiceChordPath(mode, 60, chordPath(mode, other), voiceNear(mode, other, 60, upper).notes)) expectDistinct(notes);
          }
        }
      }
    }
  });

  it('leaves no upper voice on the bass of vii° and V6 (both at T-1)', () => {
    expect(closeVoicings('major', '7', chordBass('major', '7')).every((v) => (v[0] ?? 0) > -1)).toBe(true);
    expect(closeVoicings('major', '5', chordBass('major', '5', true)).every((v) => (v[0] ?? 0) > -1)).toBe(true);
  });
});

describe('chord levels (C1–C5)', () => {
  it('are cumulative in major, add inversions at C4 and end with the minor set', () => {
    expect(CHORD_LEVELS[1].roots).toEqual(['1', '4', '5']);
    expect(CHORD_LEVELS[2].roots).toEqual(['1', '2', '4', '5', '6']);
    expect(CHORD_LEVELS[3].roots).toEqual(chordRoots('major'));
    expect(CHORD_LEVELS[4]).toMatchObject({ roots: chordRoots('major'), inversions: true });
    expect(CHORD_LEVELS[5]).toMatchObject({ mode: 'minor', roots: chordRoots('minor') });
    for (const id of CHORD_LEVEL_IDS.slice(1, 4)) {
      for (const root of CHORD_LEVELS[(id - 1) as 1 | 2 | 3].roots) expect(CHORD_LEVELS[id].roots).toContain(root);
    }
    expect(isChordLevel(5)).toBe(true);
    expect(isChordLevel(6)).toBe(false);
  });

  it('hint their chords as Roman numerals', () => {
    expect(chordLevelHint(1)).toBe('I IV V');
    expect(chordLevelHint(5)).toBe('i ii° iv V ♭VI ♭VII');
  });
});

describe('generateChordQuestion', () => {
  it('asks a chord of the level, voiced in its register, after a cadence of its mode, in a new key', () => {
    const rng = seededRng(7);
    let previous: FunctionalQuestion | null = null;
    for (const chordLevel of CHORD_LEVEL_IDS) {
      const { mode, roots, inversions } = CHORD_LEVELS[chordLevel];
      for (let i = 0; i < 60; i++) {
        const q = generateChordQuestion({ chordLevel, previous, recent: [], rng });
        expect(q.kind).toBe('chord');
        expect(q.mode).toBe(mode);
        expect(roots).toContain(q.degree);
        expect(q.tonic).toBeGreaterThanOrEqual(TONIC_MIN);
        expect(q.tonic).toBeLessThanOrEqual(TONIC_MAX);
        if (previous) expect(pitchClassDistance(q.tonic, previous.tonic)).toBeGreaterThanOrEqual(2);
        expect(cadencesOf(mode).map((c) => c.id)).toContain(q.cadenceId);
        expect(q.chord).toHaveLength(4);
        const [bass = 0, ...upper] = q.chord.map((m) => m - q.tonic);
        expect(bass).toBe(chordBass(mode, q.degree, q.inverted));
        expect(closeVoicings(mode, q.degree, bass)).toContainEqual(upper);
        expect(q.chordLevel).toBe(chordLevel);
        expect(q.midi).toBe(q.chord.at(-1));
        if (q.inverted) {
          expect(inversions).toBe(true);
          expect(INVERTIBLE_ROOTS).toContain(q.degree);
        }
        previous = q;
      }
    }
  });

  it('inverts I, IV and V only at C4, about half the time', () => {
    const rng = seededRng(3);
    const asked = Array.from({ length: 400 }, () => generateChordQuestion({ chordLevel: 4, previous: null, recent: [], rng }));
    const invertible = asked.filter((q) => INVERTIBLE_ROOTS.includes(q.degree));
    const inverted = invertible.filter((q) => q.inverted).length / invertible.length;
    expect(inverted).toBeGreaterThan(0.35);
    expect(inverted).toBeLessThan(0.65);
    const plain = Array.from({ length: 100 }, () => generateChordQuestion({ chordLevel: 3, previous: null, recent: [], rng }));
    expect(plain.some((q) => q.inverted)).toBe(false);
  });

  it('asks the same chord at most MAX_DEGREE_REPEATS times in a row', () => {
    const rng = seededRng(11);
    for (let i = 0; i < 50; i++) {
      const q = generateChordQuestion({ chordLevel: 1, previous: null, recent: Array(MAX_DEGREE_REPEATS).fill('5') as DegreeId[], rng });
      expect(q.degree).not.toBe('5');
    }
  });

  it('keeps every chord note inside the cadence bounds', () => {
    const rng = seededRng(5);
    for (let i = 0; i < 300; i++) {
      const q = generateChordQuestion({ chordLevel: (1 + (i % 5)) as 1, previous: null, recent: [], rng });
      expect(q.chord[0]! - q.tonic).toBeGreaterThanOrEqual(CHORD_BASS.low);
      for (const midi of q.chord.slice(1)) expect(midi - q.tonic).toBeLessThanOrEqual(CHORD_UPPER.high);
      expect(DEGREE_SEMITONES[q.degree]).toBe(pc(chordTones(q.mode, q.degree)[0]));
    }
  });
});
