import { describe, expect, it } from 'vitest';
import { seededRng } from '../../../test/rng';
import { isCorrect, melodyResults } from './evaluate';
import { degreeOfMidi } from './keys';
import { generateFunctionalQuestion, NARROW_RANGE } from './question';

describe('isCorrect', () => {
  it('accepts the question degree and nothing else', () => {
    const q = { degree: '5' } as const;
    expect(isCorrect(q, '5')).toBe(true);
    expect(isCorrect(q, '4')).toBe(false);
    expect(isCorrect(q, '1')).toBe(false);
  });

  it('judges octave-folded: one answer covers both positions of a degree', () => {
    const rng = seededRng(5);
    for (let i = 0; i < 300; i++) {
      const q = generateFunctionalQuestion({ level: 3, previous: null, recent: [], range: NARROW_RANGE, rng });
      expect(isCorrect(q, degreeOfMidi(q.midi, q.tonic))).toBe(true);
      expect(isCorrect(q, degreeOfMidi(q.midi + 12, q.tonic))).toBe(true);
      expect(isCorrect(q, degreeOfMidi(q.midi + 1, q.tonic))).toBe(false);
    }
  });
});

describe('melodyResults', () => {
  it('judges every note in order: right only where the entry is that note’s degree', () => {
    const question = { melody: [{ degree: '5', midi: 67 }, { degree: '4', midi: 65 }, { degree: '3', midi: 64 }] } as const;
    expect(melodyResults(question, ['5', '4', '3'])).toEqual([true, true, true]);
    expect(melodyResults(question, ['5', '3', '3'])).toEqual([true, false, true]);
    expect(melodyResults(question, ['3', '4', '5'])).toEqual([false, true, false]);
  });
});
