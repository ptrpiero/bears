import { describe, expect, it } from 'vitest';
import { seededRng } from '../../test/rng';
import { isCorrect } from './evaluate';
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
