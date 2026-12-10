import { describe, expect, it } from 'vitest';
import { seededRng } from '../../test/rng';
import { CADENCE_IDS } from './cadences';
import { degreeOfMidi, MIN_KEY_DISTANCE, pitchClassDistance, TONIC_MAX, TONIC_MIN } from './keys';
import { FUNCTIONAL_LEVEL_IDS, FUNCTIONAL_LEVELS, type FunctionalLevel } from './levels';
import {
  generateFunctionalQuestion,
  MAX_DEGREE_REPEATS,
  NARROW_RANGE,
  type FunctionalQuestion,
  type NoteRange,
} from './question';

/** `rounds` consecutive questions, each generated after the previous one as the app does. */
function play(level: FunctionalLevel, rounds: number, seed: number, range: NoteRange = NARROW_RANGE): FunctionalQuestion[] {
  const rng = seededRng(seed);
  const out: FunctionalQuestion[] = [];
  for (let i = 0; i < rounds; i++) {
    out.push(generateFunctionalQuestion({ level, previous: out.at(-1) ?? null, recent: out.map((q) => q.degree), range, rng }));
  }
  return out;
}

describe('generateFunctionalQuestion', () => {
  it('asks only the degrees of the level, in their narrow positions, in major', () => {
    for (const level of FUNCTIONAL_LEVEL_IDS) {
      const asked = new Set<string>();
      for (const q of play(level, 600, level)) {
        expect(q.kind).toBe('degree');
        expect(q.mode).toBe('major');
        expect(FUNCTIONAL_LEVELS[level].degrees).toContain(q.degree);
        expect(degreeOfMidi(q.midi, q.tonic)).toBe(q.degree);
        expect(q.midi - q.tonic).toBeGreaterThanOrEqual(-5);
        expect(q.midi - q.tonic).toBeLessThanOrEqual(12);
        asked.add(q.degree);
      }
      expect([...asked].sort()).toEqual([...FUNCTIONAL_LEVELS[level].degrees]);
    }
  });

  it('uses both positions of 1, 5, 6 and 7 and the single one of 2, 3, 4', () => {
    const offsets = new Map<string, Set<number>>();
    for (const q of play(3, 1500, 11)) {
      const set = offsets.get(q.degree) ?? new Set<number>();
      set.add(q.midi - q.tonic);
      offsets.set(q.degree, set);
    }
    const sorted = (degree: string) => [...(offsets.get(degree) ?? [])].sort((a, b) => a - b);
    expect(sorted('1')).toEqual([0, 12]);
    expect(sorted('2')).toEqual([2]);
    expect(sorted('3')).toEqual([4]);
    expect(sorted('4')).toEqual([5]);
    expect(sorted('5')).toEqual([-5, 7]);
    expect(sorted('6')).toEqual([-3, 9]);
    expect(sorted('7')).toEqual([-1, 11]);
  });

  it('never asks the same MIDI note twice in a row, nor a degree more than twice in a row', () => {
    for (const level of FUNCTIONAL_LEVEL_IDS) {
      const questions = play(level, 1000, 20 + level);
      for (let i = 1; i < questions.length; i++) {
        expect(questions[i]!.midi).not.toBe(questions[i - 1]!.midi);
        const run = questions.slice(Math.max(0, i - MAX_DEGREE_REPEATS), i + 1).map((q) => q.degree);
        if (run.length > MAX_DEGREE_REPEATS) expect(new Set(run).size).toBeGreaterThan(1);
      }
    }
  });

  it('still allows a degree twice in a row', () => {
    const questions = play(1, 300, 30);
    expect(questions.some((q, i) => i > 0 && q.degree === questions[i - 1]!.degree)).toBe(true);
  });

  it('changes key every round, never by a semitone, within 55–66, using every pitch class', () => {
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
    expect(new Set(questions.map((q) => q.position))).toEqual(new Set(['A', 'B']));
  });

  it('keeps every note inside the narrow listening bounds', () => {
    expect(NARROW_RANGE).toEqual({ low: 50, high: 78 });
    for (const q of play(3, 600, 60)) {
      expect(q.midi).toBeGreaterThanOrEqual(NARROW_RANGE.low);
      expect(q.midi).toBeLessThanOrEqual(NARROW_RANGE.high);
    }
  });

  it('keeps every note inside a given range, choosing keys that fit it', () => {
    const range = { low: 57, high: 69 };
    for (const q of play(3, 600, 70, range)) {
      expect(q.midi).toBeGreaterThanOrEqual(range.low);
      expect(q.midi).toBeLessThanOrEqual(range.high);
    }
  });

  it('defaults the repeat history to the previous question', () => {
    const rng = seededRng(80);
    const previous = generateFunctionalQuestion({ level: 1, previous: null, range: NARROW_RANGE, rng });
    for (let i = 0; i < 100; i++) {
      const q = generateFunctionalQuestion({ level: 1, previous, range: NARROW_RANGE, rng });
      expect(q.midi).not.toBe(previous.midi);
    }
    for (let i = 0; i < 100; i++) {
      const q = generateFunctionalQuestion({ level: 1, previous, recent: [previous.degree, previous.degree], range: NARROW_RANGE, rng });
      expect(q.degree).not.toBe(previous.degree);
    }
  });

  it('throws when no note of the level fits the range', () => {
    expect(() => generateFunctionalQuestion({ level: 1, previous: null, range: { low: 40, high: 42 }, rng: seededRng(1) })).toThrow();
  });
});
