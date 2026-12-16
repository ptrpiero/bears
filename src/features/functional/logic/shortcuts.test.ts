import { describe, expect, it } from 'vitest';
import { FUNCTIONAL_LEVELS } from './levels';
import { degreeForDigit } from './shortcuts';

const digits = (level: 1 | 3 | 5 | 6 | 7 | 8) => ['1', '2', '3', '4', '5', '6', '7'].map((key) => degreeForDigit(FUNCTIONAL_LEVELS[level].degrees, key));

describe('degreeForDigit', () => {
  it('maps a digit to the plain degree of the level', () => {
    expect(digits(1)).toEqual(['1', null, '3', null, '5', null, null]);
    expect(digits(3)).toEqual(['1', '2', '3', '4', '5', '6', '7']);
  });

  it('maps 3 and 6 to the flat degrees of a minor level, and keeps the raised 7', () => {
    expect(digits(5)).toEqual(['1', '2', 'b3', '4', '5', null, null]);
    expect(digits(6)).toEqual(['1', '2', 'b3', '4', '5', 'b6', '7']);
  });

  it('gives the chromatic degrees that share a number with a plain one no digit', () => {
    expect(digits(7)).toEqual(['1', '2', '3', '4', '5', '6', '7']);
    expect(digits(8)).toEqual(['1', '2', '3', '4', '5', '6', '7']);
  });

  it('ignores every other key', () => {
    for (const key of ['0', '8', '9', 'a', '12', '', 'Enter']) expect(degreeForDigit(FUNCTIONAL_LEVELS[3].degrees, key)).toBeNull();
  });
});
