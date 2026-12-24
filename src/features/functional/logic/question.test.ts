import { describe, expect, it } from 'vitest';
import { seededRng } from '../../../test/rng';
import { CADENCE_POSITIONS, cadencesOf, getCadence, voiceCadence } from './cadences';
import { CHROMATIC_DEGREES, type DegreeId } from '../../../core/music/logic/degrees';
import { positionOf } from './degrees';
import { degreeOfMidi, MIN_KEY_DISTANCE, pitchClassDistance, TONIC_MAX, TONIC_MIN, TONICS } from './keys';
import {
  degreePositions,
  FUNCTIONAL_LEVEL_IDS,
  FUNCTIONAL_LEVELS,
  MELODY_LEVEL_IDS,
  customSpec,
  MELODY_LEVELS,
  NARROW_POSITIONS,
  TRIAD_DEGREES,
  WIDE_BAND,
  type FunctionalLevel,
  type MelodyLevel,
} from './levels';
import {
  generateFunctionalQuestion,
  generateMelodyQuestion,
  melodyContours,
  retryQuestion,
  type MelodyQuestion,
  tonicsForRange,
  type DegreeSelection,
  listeningRange,
  MAX_DEGREE_REPEATS,
  MIN_BASS_MIDI,
  MIN_SING_TONIC,
  NARROW_RANGE,
  WIDE_RANGE,
  type FunctionalQuestion,
  type NoteRange,
} from './question';

const narrowOffsets = Object.values(NARROW_POSITIONS).flat();
const NARROW_LOW = Math.min(...narrowOffsets);
const NARROW_HIGH = Math.max(...narrowOffsets);

/** `rounds` consecutive questions, each generated after the previous one as the app does. */
function play(level: FunctionalLevel, rounds: number, seed: number, range: NoteRange = listeningRange(FUNCTIONAL_LEVELS[level].register)): FunctionalQuestion[] {
  const rng = seededRng(seed);
  const out: FunctionalQuestion[] = [];
  for (let i = 0; i < rounds; i++) {
    out.push(generateFunctionalQuestion({ level, previous: out.at(-1) ?? null, recent: out.map((q) => q.degree), range, rng }));
  }
  return out;
}

/** The longest run of the same degree in a row. */
const longestRun = (degrees: readonly DegreeId[]) =>
  degrees.reduce(
    ({ best, run }, d, i) => {
      const next = i > 0 && d === degrees[i - 1] ? run + 1 : 1;
      return { best: Math.max(best, next), run: next };
    },
    { best: 0, run: 0 },
  ).best;

describe('generateFunctionalQuestion', () => {
  it('asks only the degrees of the level, in their register and mode', () => {
    for (const level of FUNCTIONAL_LEVEL_IDS) {
      const asked = new Set<string>();
      for (const q of play(level, 600, level)) {
        expect(q.kind).toBe('degree');
        expect(q.mode).toBe(FUNCTIONAL_LEVELS[level].mode);
        expect(FUNCTIONAL_LEVELS[level].degrees).toContain(q.degree);
        if (FUNCTIONAL_LEVELS[level].register === 'narrow') expect(degreePositions(q.degree)).toContain(q.midi - q.tonic);
        expect(degreeOfMidi(q.midi, q.tonic)).toBe(q.degree);
        asked.add(q.degree);
      }
      expect([...asked].sort()).toEqual([...FUNCTIONAL_LEVELS[level].degrees].sort());
    }
  });

  it('sets a minor key with a minor cadence at the minor levels, a major one elsewhere', () => {
    for (const level of FUNCTIONAL_LEVEL_IDS) {
      const { mode } = FUNCTIONAL_LEVELS[level];
      for (const q of play(level, 200, 300 + level)) expect(getCadence(q.cadenceId).mode).toBe(mode);
    }
  });

  it('asks every degree of level 6 at its minor positions in every key, the flat ones included', () => {
    const offsets = new Map<string, Set<number>>();
    const tonics = new Set<number>();
    for (const q of play(6, 3000, 66)) {
      expect(q.mode).toBe('minor');
      expect(degreeOfMidi(q.midi, q.tonic)).toBe(q.degree);
      tonics.add(q.tonic);
      const set = offsets.get(q.degree) ?? new Set<number>();
      set.add(q.midi - q.tonic);
      offsets.set(q.degree, set);
    }
    expect(tonics.size).toBe(TONICS.length);
    for (const degree of FUNCTIONAL_LEVELS[6].degrees) {
      expect([...(offsets.get(degree) ?? [])].sort((a, b) => a - b)).toEqual(degreePositions(degree));
    }
    expect([...(offsets.get('b3') ?? [])]).toEqual([3]);
    expect([...(offsets.get('b6') ?? [])].sort((a, b) => a - b)).toEqual([-4, 8]);
    expect([...(offsets.get('b7') ?? [])].sort((a, b) => a - b)).toEqual([-2, 10]);
  });

  it('uses every narrow position of every degree', () => {
    const offsets = new Map<string, Set<number>>();
    for (const q of play(3, 1500, 11)) {
      const set = offsets.get(q.degree) ?? new Set<number>();
      set.add(q.midi - q.tonic);
      offsets.set(q.degree, set);
    }
    for (const degree of FUNCTIONAL_LEVELS[3].degrees) {
      expect([...(offsets.get(degree) ?? [])].sort((a, b) => a - b)).toEqual(degreePositions(degree));
    }
  });

  it('never asks the same MIDI note twice in a row, nor a degree more than twice in a row', () => {
    for (const level of FUNCTIONAL_LEVEL_IDS) {
      const questions = play(level, 1000, 20 + level);
      for (let i = 1; i < questions.length; i++) expect(questions[i]!.midi).not.toBe(questions[i - 1]!.midi);
      expect(longestRun(questions.map((q) => q.degree))).toBeLessThanOrEqual(MAX_DEGREE_REPEATS);
    }
  });

  it('applies the repeat limit from the history alone, without the previous question', () => {
    for (const level of FUNCTIONAL_LEVEL_IDS) {
      const rng = seededRng(90 + level);
      const recent: DegreeId[] = [];
      for (let i = 0; i < 500; i++) recent.push(generateFunctionalQuestion({ level, previous: null, recent, range: listeningRange(FUNCTIONAL_LEVELS[level].register), rng }).degree);
      expect(longestRun(recent)).toBeLessThanOrEqual(MAX_DEGREE_REPEATS);
    }
  });

  it('still allows a degree twice in a row', () => {
    const questions = play(1, 300, 30);
    expect(longestRun(questions.map((q) => q.degree))).toBe(MAX_DEGREE_REPEATS);
  });

  it('changes key every round, never by a semitone, within the tonic bounds, using every pitch class', () => {
    const questions = play(2, 600, 40);
    const counts = new Map<number, number>();
    questions.forEach((q, i) => {
      expect(q.tonic).toBeGreaterThanOrEqual(TONIC_MIN);
      expect(q.tonic).toBeLessThanOrEqual(TONIC_MAX);
      if (i > 0) expect(pitchClassDistance(q.tonic, questions[i - 1]!.tonic)).toBeGreaterThanOrEqual(MIN_KEY_DISTANCE);
      counts.set(q.tonic % 12, (counts.get(q.tonic % 12) ?? 0) + 1);
    });
    expect(counts.size).toBe(12);
    for (const count of counts.values()) expect(count / 600).toBeGreaterThanOrEqual(0.05);
  });

  it('picks each cadence at least 20% of the time and both positions over 300 rounds', () => {
    const questions = play(3, 300, 50);
    for (const { id } of cadencesOf('major')) expect(questions.filter((q) => q.cadenceId === id).length / 300).toBeGreaterThanOrEqual(0.2);
    const minor = play(6, 300, 51);
    for (const { id } of cadencesOf('minor')) expect(minor.filter((q) => q.cadenceId === id).length / 300).toBeGreaterThanOrEqual(0.2);
    expect(new Set(questions.map((q) => q.position))).toEqual(new Set(CADENCE_POSITIONS));
    expect(new Set(minor.map((q) => q.position))).toEqual(new Set(CADENCE_POSITIONS));
  });

  it('sets the listening bounds to the narrow register of every tonic', () => {
    expect(NARROW_RANGE).toEqual({ low: TONIC_MIN + NARROW_LOW, high: TONIC_MAX + NARROW_HIGH });
    for (const q of [...play(3, 600, 60), ...play(6, 600, 61)]) {
      expect(q.midi).toBeGreaterThanOrEqual(NARROW_RANGE.low);
      expect(q.midi).toBeLessThanOrEqual(NARROW_RANGE.high);
    }
  });

  it('asks the wide register in any octave inside the band, for every tonic, low and high positions both', () => {
    expect(WIDE_RANGE).toEqual({ low: 48, high: 79 });
    expect(listeningRange('wide')).toEqual(WIDE_RANGE);
    expect(FUNCTIONAL_LEVELS[4].register).toBe('wide');
    const byTonic = new Map<number, Set<string>>();
    const positions = new Map<string, Set<string>>();
    const octaves = new Set<number>();
    for (const q of play(4, 6000, 4)) {
      expect(q.midi).toBeGreaterThanOrEqual(WIDE_BAND.low);
      expect(q.midi).toBeLessThanOrEqual(WIDE_BAND.high);
      expect(q.tonic).toBeGreaterThanOrEqual(TONIC_MIN);
      expect(q.tonic).toBeLessThanOrEqual(TONIC_MAX);
      expect(degreeOfMidi(q.midi, q.tonic)).toBe(q.degree);
      octaves.add(Math.floor(q.midi / 12));
      const seen = byTonic.get(q.tonic) ?? new Set<string>();
      seen.add(q.degree);
      byTonic.set(q.tonic, seen);
      const sides = positions.get(q.degree) ?? new Set<string>();
      sides.add(positionOf(q));
      positions.set(q.degree, sides);
    }
    expect(byTonic.size).toBe(TONICS.length);
    for (const seen of byTonic.values()) expect(seen.size).toBe(7);
    // Every degree comes below the tonic and at or above it, and in every octave of the band.
    for (const sides of positions.values()) expect([...sides].sort()).toEqual(['high', 'low']);
    expect(octaves.size).toBe(3);
  });

  it('asks the chromatic levels 7 and 8 in a major key, in the wide band, every degree below and above the tonic', () => {
    for (const level of [7, 8] as const) {
      const positions = new Map<string, Set<string>>();
      for (const q of play(level, 6000, level)) {
        expect(q.mode).toBe('major');
        expect(cadencesOf('major').map((c) => c.id)).toContain(q.cadenceId);
        expect(q.midi).toBeGreaterThanOrEqual(WIDE_BAND.low);
        expect(q.midi).toBeLessThanOrEqual(WIDE_BAND.high);
        expect(degreeOfMidi(q.midi, q.tonic)).toBe(q.degree);
        const sides = positions.get(q.degree) ?? new Set<string>();
        sides.add(positionOf(q));
        positions.set(q.degree, sides);
      }
      expect([...positions.keys()].sort()).toEqual([...FUNCTIONAL_LEVELS[level].degrees].sort());
      for (const sides of positions.values()) expect([...sides].sort()).toEqual(['high', 'low']);
    }
  });

  it('uses every position of a degree inside the band in the wide register', () => {
    const rng = seededRng(5);
    const seen = new Set<number>();
    let previous: FunctionalQuestion | null = null;
    for (let i = 0; i < 4000; i++) {
      const q = generateFunctionalQuestion({ level: 4, previous, recent: [], range: WIDE_RANGE, rng });
      if (q.tonic === 60 && q.degree === '1') seen.add(q.midi);
      previous = q;
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([48, 60, 72]);
  });

  it('keeps every note inside a given range, choosing keys that fit it', () => {
    const range = { low: TONICS[2]!, high: TONICS[2]! + 12 };
    for (const q of play(3, 600, 70, range)) {
      expect(q.midi).toBeGreaterThanOrEqual(range.low);
      expect(q.midi).toBeLessThanOrEqual(range.high);
    }
  });

  it('relaxes the repeat rules when the range leaves no other note', () => {
    const range = { low: 60, high: 60 };
    const questions = play(1, 30, 100, range);
    expect(questions.every((q) => q.midi === 60)).toBe(true);
    expect(questions.every((q) => degreeOfMidi(q.midi, q.tonic) === q.degree)).toBe(true);
  });

  it('throws only when no note of the level fits the range', () => {
    const below = TONIC_MIN + NARROW_LOW - 1;
    expect(() =>
      generateFunctionalQuestion({ level: 1, previous: null, recent: [], range: { low: below - 2, high: below }, rng: seededRng(1) }),
    ).toThrow();
  });
});

describe('adaptive selection', () => {
  const level: FunctionalLevel = 3;
  const { degrees } = FUNCTIONAL_LEVELS[level];
  const uniform = (d: readonly DegreeId[]) => d.map(() => 1 / d.length);
  const draw = (selection: DegreeSelection, seed: number, recent: DegreeId[] = []) =>
    generateFunctionalQuestion({ level, previous: null, recent, range: listeningRange('narrow'), rng: seededRng(seed), selection });

  it('asks the forced degree whenever it can be asked', () => {
    for (let seed = 1; seed <= 50; seed++) expect(draw({ weigh: uniform, forced: ['6'] }, seed).degree).toBe('6');
  });

  it('does not force a degree already asked the maximum number of times in a row, and takes the next askable one when the first is outside the level', () => {
    const run = Array<DegreeId>(MAX_DEGREE_REPEATS).fill('6');
    for (let seed = 1; seed <= 30; seed++) {
      expect(draw({ weigh: uniform, forced: ['6'] }, seed, run).degree).not.toBe('6');
      expect(draw({ weigh: uniform, forced: ['b3', '6'] }, seed).degree).toBe('6');
    }
  });

  it('follows the weights, and never leaves the level', () => {
    const counts = new Map<DegreeId, number>();
    for (let seed = 1; seed <= 400; seed++) {
      const { degree } = draw({ weigh: (d) => d.map((x) => (x === '4' ? 0.7 : 0.3 / (d.length - 1))), forced: [] }, seed);
      counts.set(degree, (counts.get(degree) ?? 0) + 1);
    }
    expect([...counts.keys()].every((d) => degrees.includes(d))).toBe(true);
    expect(counts.get('4')).toBeGreaterThan(200);
  });
});

describe('singing', () => {
  /** An 8-semitone voice range, the narrowest span of a cadence: I–V7–I fits it in C (position B, `T-1 … T+7`) and in G (position A, `T+4 … T+12`) only. */
  const tight = { low: 59, high: 67 };
  const sing = (level: FunctionalLevel, range: NoteRange, rounds: number, seed: number) => {
    const rng = seededRng(seed);
    const out: FunctionalQuestion[] = [];
    for (let i = 0; i < rounds; i++) {
      out.push(generateFunctionalQuestion({ level, previous: out.at(-1) ?? null, recent: out.map((q) => q.degree), range, rng, singing: true }));
    }
    return out;
  };

  it('keeps the tonics whose cadence and at least one note fit the voice, in any octave', () => {
    expect(tonicsForRange(tight, 1)).toEqual([55, 60]);
    // Two octaves of room: every pitch class, some of them in two octaves, outside the listening tonics too.
    const wide = tonicsForRange({ low: 48, high: 79 }, 3);
    expect(new Set(wide.map((t) => t % 12)).size).toBe(12);
    expect(Math.min(...wide)).toBeLessThan(TONIC_MIN);
    expect(Math.max(...wide)).toBeGreaterThan(TONIC_MAX);
    expect(tonicsForRange({ low: 60, high: 67 }, 1)).toEqual([]);
  });

  it("puts the question note and the cadence's upper voices inside the voice range", () => {
    const range = { low: 52, high: 71 };
    for (const level of FUNCTIONAL_LEVEL_IDS) {
      for (const q of sing(level, range, 300, level)) {
        expect(q.midi).toBeGreaterThanOrEqual(range.low);
        expect(q.midi).toBeLessThanOrEqual(range.high);
        expect(degreeOfMidi(q.midi, q.tonic)).toBe(q.degree);
        expect(FUNCTIONAL_LEVELS[level].degrees).toContain(q.degree);
        expect(getCadence(q.cadenceId).mode).toBe(FUNCTIONAL_LEVELS[level].mode);
        for (const [, ...upper] of voiceCadence(q.cadenceId, q.position, q.tonic)) {
          for (const midi of upper) {
            expect(midi).toBeGreaterThanOrEqual(range.low);
            expect(midi).toBeLessThanOrEqual(range.high);
          }
        }
      }
    }
  });

  it('keeps the cadence bass audible in a low voice range (regression: Bass alone reached MIDI 29)', () => {
    const low = { low: 40, high: 62 };
    for (const level of FUNCTIONAL_LEVEL_IDS) {
      const tonics = tonicsForRange(low, level);
      expect(tonics.length).toBeGreaterThan(0);
      expect(Math.min(...tonics)).toBeGreaterThanOrEqual(MIN_SING_TONIC);
      for (const q of sing(level, low, 200, level)) {
        const voiced = voiceCadence(q.cadenceId, q.position, q.tonic);
        expect(Math.min(...voiced.map(([bass]) => bass!))).toBeGreaterThanOrEqual(MIN_BASS_MIDI);
        const upper = voiced.flatMap(([, ...notes]) => notes);
        expect(Math.min(...upper)).toBeGreaterThanOrEqual(low.low);
        expect(Math.max(...upper)).toBeLessThanOrEqual(low.high);
      }
    }
  });

  it('changes key every round by the listening rule', () => {
    const questions = sing(3, { low: 48, high: 67 }, 400, 7);
    for (let i = 1; i < questions.length; i++) {
      expect(pitchClassDistance(questions[i]!.tonic, questions[i - 1]!.tonic)).toBeGreaterThanOrEqual(MIN_KEY_DISTANCE);
    }
  });

  it('asks a tight voice in the only keys that fit it, with the only cadence that fits each', () => {
    const questions = sing(1, tight, 20, 2);
    for (const q of questions) expect([q.tonic, q.cadenceId, q.position]).toEqual(q.tonic === 60 ? [60, 'M-V7I', 'B'] : [55, 'M-V7I', 'A']);
    expect(new Set(questions.map((q) => q.tonic)).size).toBe(2);
  });
});


describe('melodies (US-13, musicologist §1.4)', () => {
  /** `rounds` consecutive melody questions, each after the previous one as the app asks them. */
  function melodies(level: FunctionalLevel, melodyLevel: MelodyLevel, rounds: number, seed: number): MelodyQuestion[] {
    const rng = seededRng(seed);
    const out: MelodyQuestion[] = [];
    for (let i = 0; i < rounds; i++) out.push(generateMelodyQuestion({ level, melodyLevel, previous: out.at(-1) ?? null, rng }));
    return out;
  }
  const leaps = (offsets: readonly number[]) => offsets.slice(1).map((o, i) => Math.abs(o - (offsets[i] ?? 0)));

  it('M1: two notes a step or a triad skip apart (1–4 semitones), ending on 1, 3 or 5', () => {
    for (const level of FUNCTIONAL_LEVEL_IDS) {
      const contours = melodyContours(level, 1);
      expect(contours.length, `level ${level}`).toBeGreaterThan(0);
      for (const contour of contours) {
        expect(contour).toHaveLength(2);
        for (const leap of leaps(contour.map((n) => n.offset))) expect(leap >= 1 && leap <= 4).toBe(true);
        expect(TRIAD_DEGREES[FUNCTIONAL_LEVELS[level].mode]).toContain(contour[1]?.degree);
      }
    }
  });

  it('M1 at level 1: exactly 1→3, 3→1, 3→5 and 5→3 (the tonic triad, by skips)', () => {
    const asText = melodyContours(1, 1).map((c) => c.map((n) => `${n.degree}@${n.offset}`).join(' '));
    expect(asText.sort()).toEqual(['1@0 3@4', '3@4 1@0', '3@4 5@7', '5@7 3@4']);
  });

  it('M2: three notes, 1–7 semitones apart, any ending; M3: any leap in the narrow register, never the same note twice in a row', () => {
    for (const level of FUNCTIONAL_LEVEL_IDS) {
      const m2 = melodyContours(level, 2);
      const m3 = melodyContours(level, 3);
      for (const contour of m2) {
        expect(contour).toHaveLength(3);
        for (const leap of leaps(contour.map((n) => n.offset))) expect(leap >= 1 && leap <= 7).toBe(true);
      }
      for (const contour of m3) {
        expect(contour).toHaveLength(3);
        for (const leap of leaps(contour.map((n) => n.offset))) expect(leap).toBeGreaterThanOrEqual(1);
      }
      // M3 adds the larger leaps (an octave 1→1', a sixth 3→1'…); M2 ends anywhere, not only on the triad (level 1 asks only the triad).
      expect(m3.length).toBeGreaterThan(m2.length);
      const triad = TRIAD_DEGREES[FUNCTIONAL_LEVELS[level].mode];
      if (level !== 1) expect(m2.some((c) => !triad.includes(c[2]?.degree ?? '1'))).toBe(true);
      expect(m3.some((c) => Math.max(...leaps(c.map((n) => n.offset))) > MELODY_LEVELS[2].maxLeap)).toBe(true);
    }
  });

  it("uses only the level's degrees, in their narrow positions, in the level's mode, whatever the level's register", () => {
    for (const level of FUNCTIONAL_LEVEL_IDS) {
      for (const melodyLevel of MELODY_LEVEL_IDS) {
        for (const q of melodies(level, melodyLevel, 40, level * 10 + melodyLevel)) {
          expect(q.kind).toBe('melody');
          expect(q.mode).toBe(FUNCTIONAL_LEVELS[level].mode);
          expect(q.melody).toHaveLength(MELODY_LEVELS[melodyLevel].notes);
          for (const note of q.melody) {
            expect(FUNCTIONAL_LEVELS[level].degrees).toContain(note.degree);
            expect(degreePositions(note.degree)).toContain(note.midi - q.tonic);
            expect(note.midi).toBeGreaterThanOrEqual(NARROW_RANGE.low);
            expect(note.midi).toBeLessThanOrEqual(NARROW_RANGE.high);
          }
          // `degree` and `midi` repeat the last note (compare's reference).
          expect({ degree: q.degree, midi: q.midi }).toEqual(q.melody.at(-1));
          expect(cadencesOf(q.mode).map((c) => c.id)).toContain(q.cadenceId);
        }
      }
    }
  });

  it('changes the key every round (D2) and never asks the same degrees twice in a row', () => {
    const qs = melodies(3, 2, 200, 7);
    for (let i = 1; i < qs.length; i++) {
      const [a, b] = [qs[i - 1] as MelodyQuestion, qs[i] as MelodyQuestion];
      expect(pitchClassDistance(a.tonic, b.tonic)).toBeGreaterThanOrEqual(MIN_KEY_DISTANCE);
      expect(b.melody.map((n) => n.degree)).not.toEqual(a.melody.map((n) => n.degree));
    }
  });

  it('weights a melody by the probabilities of its notes: a weak degree comes up more often in any slot', () => {
    const weigh = (degrees: readonly DegreeId[]) => degrees.map((d) => (d === '4' ? 10 : 1) / (degrees.length + 9));
    const count = (selection?: { weigh: typeof weigh }) => {
      const rng = seededRng(3);
      let withFour = 0;
      let previous: MelodyQuestion | null = null;
      for (let i = 0; i < 400; i++) {
        previous = generateMelodyQuestion({ level: 3, melodyLevel: 2, previous, rng, ...(selection && { selection }) });
        if (previous.melody.some((n) => n.degree === '4')) withFour++;
      }
      return withFour;
    };
    expect(count({ weigh })).toBeGreaterThan(count() * 1.3);
  });
});

describe('custom degree set (#139, decision D33)', () => {
  const rounds = (spec: ReturnType<typeof customSpec>, n: number, seed: number) => {
    const rng = seededRng(seed);
    const out: FunctionalQuestion[] = [];
    for (let i = 0; i < n; i++) {
      out.push(generateFunctionalQuestion({ level: spec, previous: out.at(-1) ?? null, recent: out.map((q) => q.degree), range: listeningRange(spec.register), rng }));
    }
    return out;
  };

  it('asks only its degrees, in its mode, each of them in time', () => {
    for (const degrees of [['1', '4', '5'], ['1', 'b3', '5'], ['2', '3', 'b7'], ['1', '5']] as DegreeId[][]) {
      const spec = customSpec(degrees);
      const questions = rounds(spec, 120, 11);
      for (const q of questions) {
        expect(degrees).toContain(q.degree);
        expect(q.mode).toBe(spec.mode);
        expect(degreeOfMidi(q.midi, q.tonic)).toBe(q.degree);
      }
      expect(new Set(questions.map((q) => q.degree))).toEqual(new Set(degrees));
    }
  });

  it('asks a wide-register set in the wide band, a narrow one in its narrow positions', () => {
    const wide = rounds(customSpec(['1', 'b2', '5']), 80, 3);
    expect(wide.every((q) => q.midi >= WIDE_BAND.low && q.midi <= WIDE_BAND.high)).toBe(true);
    const narrow = rounds(customSpec(['1', '3', '5']), 80, 3);
    expect(narrow.every((q) => (degreePositions(q.degree) as readonly number[]).includes(q.midi - q.tonic))).toBe(true);
  });

  it('fits a voice range when singing', () => {
    const spec = customSpec(['1', '3', '5']);
    const range = { low: 55, high: 74 };
    expect(tonicsForRange(range, spec).length).toBeGreaterThan(0);
    const q = generateFunctionalQuestion({ level: spec, previous: null, recent: [], range, rng: seededRng(5), singing: true });
    expect(q.midi).toBeGreaterThanOrEqual(range.low);
    expect(q.midi).toBeLessThanOrEqual(range.high);
  });

  it('has melodies at every level for every set of the minimum size or more, even without a degree of the tonic triad', () => {
    for (let mask = 0; mask < 1 << CHROMATIC_DEGREES.length; mask++) {
      const degrees = CHROMATIC_DEGREES.filter((_, i) => mask & (1 << i)) as DegreeId[];
      if (degrees.length < 2) continue;
      const spec = customSpec(degrees);
      for (const melodyLevel of MELODY_LEVEL_IDS) expect(melodyContours(spec, melodyLevel).length).toBeGreaterThan(0);
    }
    // M1 still ends on the triad when the set has one.
    const withTriad = melodyContours(customSpec(['1', '2', '4']), 1);
    expect(withTriad.every((c) => c.at(-1)?.degree === '1')).toBe(true);
    const without = melodyContours(customSpec(['2', '4', '6']), 1);
    expect(without.length).toBeGreaterThan(0);
    // No triad degree but a pair within the leap (♭2 and 6 are 4 semitones apart): the leap limit stays, only the triad ending goes.
    const kept = melodyContours(customSpec(['b2', '6']), 1);
    expect(kept.length).toBeGreaterThan(0);
    for (const c of kept) expect(Math.abs((c[1]?.offset ?? 0) - (c[0]?.offset ?? 0))).toBeLessThanOrEqual(MELODY_LEVELS[1].maxLeap);
    // 2 and 6 are at least 5 apart: nothing is within the leap, so it goes as well.
    const unlimited = melodyContours(customSpec(['2', '6']), 1);
    expect(unlimited.some((c) => Math.abs((c[1]?.offset ?? 0) - (c[0]?.offset ?? 0)) > MELODY_LEVELS[1].maxLeap)).toBe(true);
    // Two degrees too far apart for M1's leap still make two-note melodies.
    expect(melodyContours(customSpec(['1', '5']), 1).every((c) => c.length === 2)).toBe(true);
  });
});

describe('retryQuestion', () => {
  const missed = generateFunctionalQuestion({ level: 3, previous: null, recent: [], range: listeningRange('narrow'), rng: seededRng(5) });

  it('asks one of the two degrees mixed up, whichever comes, in the same key after the same cadence', () => {
    const other: DegreeId = missed.degree === '5' ? '2' : '5';
    const rng = seededRng(9);
    const asked = new Set<DegreeId>();
    for (let i = 0; i < 40; i++) {
      const retry = retryQuestion(missed, other, rng);
      expect(retry).toMatchObject({ kind: 'degree', mode: missed.mode, tonic: missed.tonic, cadenceId: missed.cadenceId, position: missed.position });
      expect(degreeOfMidi(retry.midi, retry.tonic)).toBe(retry.degree);
      // Close to the missed note, so the register gives nothing away.
      expect(Math.abs(retry.midi - missed.midi)).toBeLessThanOrEqual(6);
      asked.add(retry.degree);
    }
    expect([...asked].sort()).toEqual([missed.degree, other].sort());
  });
});
