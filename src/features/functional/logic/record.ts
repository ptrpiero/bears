/**
 * Recording a finished listening round of Degrees: the one place that decides what a round writes. Pure.
 *
 * `recordRound(data, { question, entries, level }, date)` takes what happened (the question and the degrees the user
 * entered: one for a degree or a chord, one per note for a melody; `level` is the level it is logged at, `undefined`
 * on a custom set) and returns the next data and whether the round was right. Nothing else records a listening
 * round. The rules, in one place:
 *
 * - A round is judged once: a degree or a chord is right when its answer is the degree asked; a melody only when every
 *   note is (`evaluate.ts`). The same `right` feeds the session counter (the hook gets it from the store), so the counter
 *   and Stats cannot disagree (review #09).
 * - Answers: one per entered degree, so a melody holds one per note. Each is tallied in `history` under the degree it
 *   asked (the per-degree breakdown reads it) and, for a degree or a melody note, logged in `recent` with its day, the
 *   `level` and the `position` of its question note (`positionOf`; the mastery rules read them) and fed to `adaptive`.
 * - A chord answer goes to `history` only, at the chord level it was asked at (`question.chordLevel`, never `level`),
 *   without a position: it never reaches `recent` nor `adaptive`, so it cannot move degree mastery, level offers or
 *   which degree comes up (decision D30).
 * - Rounds: one result per round (a melody once) in `rounds`, which Questions, Accuracy, best day and the chart read
 *   through `dayResults`.
 * - A round with fewer entries than it needs (a skipped one) records nothing and is not right.
 * - All of it is one update, so a saved state never holds an answer without its round.
 *
 * What a round does not record: the sung rounds (`sung.ts`, `recordSung`) and the in-memory session state (totals,
 * confusion schedule), which stay with their owners. The stored shape is described in the `data.ts` header.
 */
import { dayKey } from '../../../shared/logic/days';
import { adaptiveOf, appendRecent, isFunctionalLevelNumber, type FunctionalData } from './data';
import { isAdaptiveKind, updateAdaptive } from './adaptive';
import type { DegreeId } from '../../../core/music/logic/degrees';
import { positionOf, type Position } from './degrees';
import { isCorrect, melodyResults } from './evaluate';
import type { FunctionalQuestion } from './question';
import { isRight, recordInHistory, recordInRounds, type Answer } from './stats';

/** A finished listening round: its question, the degrees entered (one, or one per melody note) and the level it is logged at (none on a custom set). */
export interface RoundOutcome {
  question: FunctionalQuestion;
  entries: readonly DegreeId[];
  level: number | undefined;
}

/** How many degrees a round needs before it is answered: one per melody note, else one. */
function entriesNeeded(question: FunctionalQuestion): number {
  return question.kind === 'melody' ? question.melody.length : 1;
}

/** Whether the round was right (false while it lacks entries): a melody only when every note is. */
export function isRoundRight({ question, entries }: Pick<RoundOutcome, 'question' | 'entries'>): boolean {
  if (entries.length < entriesNeeded(question)) return false;
  if (question.kind === 'melody') return melodyResults(question, entries).every(Boolean);
  return entries[0] !== undefined && isCorrect(question, entries[0]);
}

/** One answer of a round, with the level and position it is logged at. */
interface LoggedAnswer {
  answer: Answer;
  level: number | undefined;
  position: Position | undefined;
}

function answersOf({ question, entries, level }: RoundOutcome): LoggedAnswer[] {
  const { mode, kind } = question;
  if (question.kind === 'melody') {
    return question.melody.map((note, i) => ({
      answer: { mode, kind, asked: note.degree, answered: entries[i] ?? note.degree },
      level,
      position: positionOf({ midi: note.midi, tonic: question.tonic }),
    }));
  }
  const answered = entries[0] ?? question.degree;
  if (question.kind === 'chord') return [{ answer: { mode, kind, asked: question.degree, answered }, level: question.chordLevel, position: undefined }];
  return [{ answer: { mode, kind, asked: question.degree, answered }, level, position: positionOf(question) }];
}

/** An answer in the history, and (a degree or a melody note) in the recent log and the adaptive data; a chord in the history only. */
function recordAnswer(data: FunctionalData, { answer, level, position }: LoggedAnswer, date: Date): FunctionalData {
  if (answer.kind === 'chord') return { ...data, history: recordInHistory(data.history, answer, date) };
  return {
    ...data,
    history: recordInHistory(data.history, answer, date),
    ...(isAdaptiveKind(answer.kind) && { adaptive: updateAdaptive(adaptiveOf(data, date), answer, date) }),
    recent: appendRecent(data.recent, {
      ...answer,
      right: isRight(answer),
      day: dayKey(date),
      ...(isFunctionalLevelNumber(level) && { level }),
      ...(position && { position }),
    }),
  };
}

/** Records a round answered on `date`: its answers and its one result (see the header). */
export function recordRound(data: FunctionalData, outcome: RoundOutcome, date: Date): { data: FunctionalData; right: boolean } {
  const right = isRoundRight(outcome);
  if (outcome.entries.length < entriesNeeded(outcome.question)) return { data, right };
  const answered = answersOf(outcome).reduce((acc, logged) => recordAnswer(acc, logged, date), data);
  const { mode, kind } = outcome.question;
  return { data: { ...answered, rounds: recordInRounds(answered.rounds, { mode, kind, right }, date) }, right };
}
