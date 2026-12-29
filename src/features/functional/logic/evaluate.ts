/**
 * Judging an answer (musicologist §3.4): the user names a degree, and it is right when it is the question's degree.
 * Degree identity is octave-folded: one `1` answer covers the tonic at `T` and at `T+12`, one `5` both positions.
 * A melody (#142) is right only when every note is (musicologist §1.4); `melodyResults` judges each note.
 */
import type { DegreeId } from '../../../core/music/logic/degrees';
import type { FunctionalQuestion, MelodyQuestion } from './question';

export function isCorrect(question: Pick<FunctionalQuestion, 'degree'>, answer: DegreeId): boolean {
  return answer === question.degree;
}

/** A melody's answer judged note by note (#142): each entry right when it is that note's degree, in order. */
export function melodyResults(question: Pick<MelodyQuestion, 'melody'>, entries: readonly DegreeId[]): boolean[] {
  return question.melody.map((note, i) => entries[i] === note.degree);
}
