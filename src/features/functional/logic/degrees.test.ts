import { expect, it } from 'vitest';
import { isQuestionKind } from './degrees';

it('guards the kinds of question', () => {
  expect(isQuestionKind('chord')).toBe(true);
  expect(isQuestionKind('interval')).toBe(false);
});
