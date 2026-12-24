import { describe, expect, it } from 'vitest';
import { CHROMATIC_DEGREES, DEGREE_SEMITONES } from '../../../core/music/logic/degrees';
import { MAX_POINTS, type Points } from '../../../core/singing/logic/points';
import { FUNCTIONAL_LEVELS } from './levels';
import { isSungLevelMastered, SING_MASTERY_ROUNDS, SING_MASTERY_SHARE, singLevelUpFor, singNextLevelProgress, sungDegree, sungOtherDegree } from './sing';
import type { SungRound } from './sung';

describe('sungDegree', () => {
  it('names every degree of the key, octave-folded', () => {
    for (const degree of CHROMATIC_DEGREES) {
      for (const octave of [-12, 0, 12]) expect(sungDegree(62 + DEGREE_SEMITONES[degree] + octave, 62)).toBe(degree);
    }
  });

  it('rounds a sung note to the nearest semitone', () => {
    expect(sungDegree(64.4, 60)).toBe('3');
    expect(sungDegree(63.6, 60)).toBe('3');
    expect(sungDegree(59.7, 60)).toBe('1');
    expect(sungDegree(59.3, 60)).toBe('7');
  });
});

describe('sungOtherDegree', () => {
  it('names another degree sung', () => {
    expect(sungOtherDegree(65, 60, '3')).toBe('4');
    expect(sungOtherDegree(66.4, 60, '5')).toBe('#4');
  });

  it('is null for a sub-semitone miss that rounds to the target (regression: "Close" read "You sang 5" for a 5)', () => {
    expect(sungOtherDegree(67.3, 60, '5')).toBeNull();
    expect(sungOtherDegree(66.6, 60, '5')).toBeNull();
    expect(sungOtherDegree(67, 60, '5')).toBeNull();
  });
});

/** `n` rounds of `degree` with `points` stars each, at `level` (major unless said otherwise). */
const rounds = (degree: SungRound['degree'], n: number, points: Points, level = 1, mode: SungRound['mode'] = 'major'): SungRound[] =>
  Array.from({ length: n }, () => ({ mode, degree, points, level }));
/** Every degree of level 1 with `points` stars over the window. */
const level1 = (points: Points) => (['1', '3', '5'] as const).flatMap((d) => rounds(d, SING_MASTERY_ROUNDS, points));
const PASS = Math.ceil(SING_MASTERY_SHARE * MAX_POINTS) as Points;

describe('Sing mastery', () => {
  it('needs two thirds of the stars over the last SING_MASTERY_ROUNDS rounds of every degree', () => {
    expect(SING_MASTERY_ROUNDS).toBe(6);
    expect(isSungLevelMastered(level1(PASS), 1)).toBe(true);
    expect(isSungLevelMastered(level1((PASS - 1) as Points), 1)).toBe(false);
    // Exactly on the mark: 3 + 1 per pair of rounds averages 2 of 3.
    const mixed = (['1', '3', '5'] as const).flatMap((d) => [...rounds(d, 3, 3), ...rounds(d, 3, 1)]);
    expect(isSungLevelMastered(mixed, 1)).toBe(true);
    expect(isSungLevelMastered([...mixed.slice(0, -1), { mode: 'major', degree: '5', points: 0, level: 1 }], 1)).toBe(false);
  });

  it('reads only the last rounds of a degree: old failures are forgotten, recent ones are not', () => {
    const old = [...rounds('5', 10, 0), ...level1(MAX_POINTS)];
    expect(isSungLevelMastered(old, 1)).toBe(true);
    expect(isSungLevelMastered([...level1(MAX_POINTS), ...rounds('5', 3, 0)], 1)).toBe(false);
  });

  it('a degree with fewer rounds, another mode or another level fails', () => {
    expect(isSungLevelMastered(level1(MAX_POINTS).slice(1), 1)).toBe(false);
    const minor = (['1', '3', '5'] as const).flatMap((d) => rounds(d, SING_MASTERY_ROUNDS, MAX_POINTS, 1, 'minor'));
    expect(isSungLevelMastered(minor, 1)).toBe(false);
    // Only the current stint at the level counts.
    expect(isSungLevelMastered([...level1(MAX_POINTS), ...rounds('2', 1, 3, 2)], 1)).toBe(false);
    expect(isSungLevelMastered(level1(MAX_POINTS), 99)).toBe(false);
  });

  it('offers the next level, never past the last', () => {
    expect(singLevelUpFor(level1(MAX_POINTS), 1)).toBe(2);
    expect(singLevelUpFor(level1(1), 1)).toBeNull();
    const all8 = FUNCTIONAL_LEVELS[8].degrees.flatMap((d) => rounds(d, SING_MASTERY_ROUNDS, MAX_POINTS, 8));
    expect(isSungLevelMastered(all8, 8)).toBe(true);
    expect(singLevelUpFor(all8, 8)).toBeNull();
  });
});

describe('singNextLevelProgress', () => {
  it('fills with the sung rounds of the stint, up to the least that can master the level', () => {
    expect(singNextLevelProgress(level1(MAX_POINTS).slice(0, 9), 1)).toEqual({ value: 0.5, left: 9 });
    expect(singNextLevelProgress(level1(1), 1)).toEqual({ value: 17 / 18, left: null });
    expect(singNextLevelProgress(level1(MAX_POINTS), 1)).toEqual({ value: 1, left: null });
  });

  it('is nothing before the first round and at the last level', () => {
    expect(singNextLevelProgress([], 1)).toBeNull();
    expect(singNextLevelProgress(rounds('1', 3, 3, 8), 8)).toBeNull();
  });
});
