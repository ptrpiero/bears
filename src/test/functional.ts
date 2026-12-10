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

// What tests outside src/functional/ read of the domain (ESLint lets only App.tsx and src/test/ import it).
export { FUNCTIONAL_KEY, loadFunctional } from '../functional/storage';
export { NARROW_RANGE } from '../functional/logic/question';
export { FUNCTIONAL_LEVELS } from '../functional/logic/levels';
export { voiceCadence } from '../functional/logic/cadences';
export { RESOLUTION_TRIAD_OFFSETS } from '../functional/logic/timeline';
export { resolutionDegrees } from '../functional/logic/resolution';
