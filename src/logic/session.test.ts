import { describe, expect, it } from 'vitest';
import { chooseMiss, singMiss } from './adaptive';
import type { Question } from './question';
import { MAX_POINTS } from './score';
import {
  addToSession,
  attemptFor,
  EMPTY_SESSION,
  errorsAt,
  missFor,
  nextErrorStreak,
  pickSuggestion,
  previousLevel,
  type ErrorStreak,
} from './session';

const question: Question = { intervalId: 'M3', direction: 'descending', startMidi: 64, endMidi: 60 };
const date = new Date(2026, 11, 7, 12);

describe('attemptFor', () => {
  it('keeps interval and direction of the question', () => {
    expect(attemptFor(question, { practice: 'choose', correct: false }, date)).toEqual({
      practice: 'choose',
      intervalId: 'M3',
      direction: 'descending',
      correct: false,
      date,
    });
    expect(attemptFor(question, { practice: 'sing', points: 2 }, date)).toEqual({
      practice: 'sing',
      intervalId: 'M3',
      direction: 'descending',
      points: 2,
      date,
    });
  });
});

describe('missFor', () => {
  it('uses the adaptive miss of each practice', () => {
    expect(missFor({ practice: 'choose', correct: true })).toBe(chooseMiss(true));
    expect(missFor({ practice: 'choose', correct: false })).toBe(chooseMiss(false));
    expect(missFor({ practice: 'sing', points: 1 })).toBe(singMiss(1));
  });
});

describe('addToSession', () => {
  it('listening scores one point per right answer', () => {
    const after = addToSession(addToSession(EMPTY_SESSION, { practice: 'choose', correct: true }), {
      practice: 'choose',
      correct: false,
    });
    expect(after).toEqual({ answered: 2, correct: 1, points: 1, maxPoints: 2 });
  });

  it('singing adds the stars; a round with 0 points is not right', () => {
    const after = addToSession(addToSession(EMPTY_SESSION, { practice: 'sing', points: 2 }), { practice: 'sing', points: 0 });
    expect(after).toEqual({ answered: 2, correct: 1, points: 2, maxPoints: 2 * MAX_POINTS });
  });
});

describe('error streak', () => {
  it('counts wrong answers in a row and restarts on a right answer', () => {
    let streak: ErrorStreak = { level: 2, count: 0 };
    streak = nextErrorStreak(streak, 2, false);
    streak = nextErrorStreak(streak, 2, false);
    expect(errorsAt(streak, 2)).toBe(2);
    expect(errorsAt(nextErrorStreak(streak, 2, true), 2)).toBe(0);
  });

  it('restarts when the level changes', () => {
    const streak = nextErrorStreak({ level: 2, count: 2 }, 3, false);
    expect(streak).toEqual({ level: 3, count: 1 });
    expect(errorsAt(streak, 2)).toBe(0);
  });
});

describe('previousLevel', () => {
  it('only below numbered levels above 1', () => {
    expect(previousLevel(3)).toBe(2);
    expect(previousLevel(1)).toBeNull();
    expect(previousLevel('custom')).toBeNull();
  });
});

describe('pickSuggestion', () => {
  it('the lower level wins over the next one', () => {
    expect(pickSuggestion(1, 3, true)).toEqual({ level: 1, kind: 'down' });
  });

  it('the next level only when it may be offered', () => {
    expect(pickSuggestion(null, 3, true)).toEqual({ level: 3, kind: 'up' });
    expect(pickSuggestion(null, 3, false)).toBeNull();
    expect(pickSuggestion(null, null, true)).toBeNull();
  });
});
