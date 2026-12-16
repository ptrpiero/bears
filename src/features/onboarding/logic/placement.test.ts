import { describe, expect, it } from 'vitest';
import { seededRng } from '../../../test/rng';
import { earPlacement, placedEar, placedVoice, voicePlacement } from './placement';

describe('placement', () => {
  it.each([0, 1, 2, 3, 4, 5])('places %i correct listening answers', (correct) => {
    expect(placedEar(Array.from({ length: 5 }, (_, i) => i < correct))).toBe([1, 1, 2, 3, 4, 4][correct]);
  });

  it('uses consecutive notes and the three singing grades', () => {
    expect(placedVoice([false, true, true])).toBe(1);
    expect(placedVoice([true, false, false])).toBe(1);
    expect(placedVoice([true, true, false])).toBe(2);
    expect(placedVoice([true, true, true])).toBe(3);
  });

  it('uses the specified ascending groups, with cumulative distractors and no repeated final item', () => {
    for (let seed = 0; seed < 40; seed++) {
      const entries = earPlacement(seededRng(seed));
      expect(entries.map(({ answers }) => answers.length)).toEqual([3, 5, 8, 12, 12]);
      const [a, b, c, d, e] = entries.map(({ question }) => question.intervalId);
      expect(['M3', 'P5', 'P8']).toContain(a);
      expect(['m3', 'P4']).toContain(b);
      expect(['M2', 'M6', 'm6']).toContain(c);
      expect(['m2', 'm7', 'M7', 'TT']).toContain(d);
      expect(['M2', 'M6', 'm6', 'm2', 'm7', 'M7', 'TT'].filter((id) => id !== c && id !== d)).toContain(e);
      for (const { question, answers } of entries) {
        expect(answers).toContain(question.intervalId);
        expect(question.direction).toBe('ascending');
      }
    }
  });

  it.each([{ low: 52, high: 70 }, { low: 52, high: 59 }])('keeps targets inside the range $low–$high', (range) => {
    const entries = voicePlacement(range, seededRng(7));
    expect(entries.map(({ question, judge, tolerance }) => [question.intervalId, judge, tolerance])).toEqual([
      ['M3', 'class', 35], ['P5', 'exact', 30], ['m6', 'exact', 30],
    ]);
    for (const { question } of entries) {
      expect(question.endMidi).toBeGreaterThanOrEqual(range.low);
      expect(question.endMidi).toBeLessThanOrEqual(range.high);
    }
  });
});
