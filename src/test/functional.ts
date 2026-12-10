import { emptyFunctionalData, recordAnswer, setLevel, type FunctionalData } from '../functional/logic/data';
import type { DegreeId } from '../functional/logic/degrees';
import type { Answer } from '../functional/logic/stats';

/** What a test seeds into the functional key: the chosen level and the answers given (oldest first). */
export interface FunctionalSeed {
  level?: number;
  answers?: readonly SeedAnswer[];
}

/** An answer to a degree: major / degree unless said otherwise, today unless `date` is given (component tests fix `Date` at `TEST_NOW`). */
export type SeedAnswer = Pick<Answer, 'asked' | 'answered'> & Partial<Pick<Answer, 'mode' | 'kind'>> & { date?: Date };

/** A right answer to `degree`. */
export function rightAnswer(degree: DegreeId, date?: Date): SeedAnswer {
  return { asked: degree, answered: degree, date };
}

/** A wrong answer: `answered` instead of `asked`. */
export function wrongAnswer(asked: DegreeId, answered: DegreeId, date?: Date): SeedAnswer {
  return { asked, answered, date };
}

/** Functional data built with the app's own functions (`recordAnswer`, `setLevel`), never hand-written JSON. */
export function functionalData({ level, answers = [] }: FunctionalSeed = {}): FunctionalData {
  const withLevel = level === undefined ? emptyFunctionalData() : setLevel(emptyFunctionalData(), level);
  return answers.reduce(
    (data, { date = new Date(), mode = 'major', kind = 'degree', asked, answered }) =>
      recordAnswer(data, { mode, kind, asked, answered }, date),
    withLevel,
  );
}

export { FUNCTIONAL_KEY, loadFunctional } from '../functional/storage';

/** The functional data as the app saved it, read with the app's own load function. */
export { loadFunctional as savedFunctional } from '../functional/storage';
