/**
 * Judging an answer (musicologist §3.4): the user names a degree, and it is right when it is the question's degree.
 * Degree identity is octave-folded: one `1` answer covers the tonic at `T` and at `T+12`, one `5` both positions.
 */
import type { DegreeId } from './degrees';
import type { FunctionalQuestion } from './question';

export function isCorrect(question: Pick<FunctionalQuestion, 'degree'>, answer: DegreeId): boolean {
  return answer === question.degree;
}
