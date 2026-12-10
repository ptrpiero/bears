import { describe, expect, it } from 'vitest';
import { seededRng } from '../../test/rng';
import { CADENCE_IDS, CADENCE_POSITIONS } from './cadences';
import type { DegreeId } from './degrees';
import { degreeOfMidi, MIN_KEY_DISTANCE, pitchClassDistance, TONIC_MAX, TONIC_MIN, TONICS } from './keys';
import { degreePositions, FUNCTIONAL_LEVEL_IDS, FUNCTIONAL_LEVELS, NARROW_POSITIONS, type FunctionalLevel } from './levels';
import {
  generateFunctionalQuestion,
  MAX_DEGREE_REPEATS,
  NARROW_RANGE,
  type FunctionalQuestion,
  type NoteRange,
} from './question';

const narrowOffsets = Object.values(NARROW_POSITIONS).flat();
const NARROW_LOW = Math.min(...narrowOffsets);
const NARROW_HIGH = Math.max(...narrowOffsets);

/** `rounds` consecutive questions, each generated after the previous one as the app does. */
function play(level: FunctionalLevel, rounds: number, seed: number, range: NoteRange = NARROW_RANGE): FunctionalQuestion[] {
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
  it('asks only the degrees of the level, in their narrow positions, in major', () => {
    for (const level of FUNCTIONAL_LEVEL_IDS) {
      const asked = new Set<string>();
      for (const q of play(level, 600, level)) {
        expect(q.kind).toBe('degree');
        expect(q.mode).toBe('major');
        expect(FUNCTIONAL_LEVELS[level].degrees).toContain(q.degree);
        expect(degreePositions(q.degree, 'narrow')).toContain(q.midi - q.tonic);
        expect(degreeOfMidi(q.midi, q.tonic)).toBe(q.degree);
        asked.add(q.degree);
      }
      expect([...asked].sort()).toEqual([...FUNCTIONAL_LEVELS[level].degrees]);
    }
  });

  it('uses every narrow position of every degree', () => {
    const offsets = new Map<string, Set<number>>();
    for (const q of play(3, 1500, 11)) {
      const set = offsets.get(q.degree) ?? new Set<number>();
      set.add(q.midi - q.tonic);
      offsets.set(q.degree, set);
    }
    for (const degree of FUNCTIONAL_LEVELS[3].degrees) {
      expect([...(offsets.get(degree) ?? [])].sort((a, b) => a - b)).toEqual(degreePositions(degree, 'narrow'));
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
      for (let i = 0; i < 500; i++) recent.push(generateFunctionalQuestion({ level, previous: null, recent, range: NARROW_RANGE, rng }).degree);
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
    for (const id of CADENCE_IDS) expect(questions.filter((q) => q.cadenceId === id).length / 300).toBeGreaterThanOrEqual(0.2);
    expect(new Set(questions.map((q) => q.position))).toEqual(new Set(CADENCE_POSITIONS));
  });

  it('sets the listening bounds to the narrow register of every tonic', () => {
    expect(NARROW_RANGE).toEqual({ low: TONIC_MIN + NARROW_LOW, high: TONIC_MAX + NARROW_HIGH });
    for (const q of play(3, 600, 60)) {
      expect(q.midi).toBeGreaterThanOrEqual(NARROW_RANGE.low);
      expect(q.midi).toBeLessThanOrEqual(NARROW_RANGE.high);
    }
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
