import { describe, expect, it } from 'vitest';
import { fq } from '../../test/functionalQuestions';
import { functionalRoundReducer, INITIAL_FUNCTIONAL_ROUND_STATE, type FunctionalRoundState } from './round';

const started = (question = fq('5')): FunctionalRoundState =>
  functionalRoundReducer(INITIAL_FUNCTIONAL_ROUND_STATE, { type: 'new', question });

describe('functional round reducer', () => {
  it('starts each round with a new id, no answer and the cadence not heard', () => {
    const first = started();
    expect(first.round).toEqual({ id: 1, question: fq('5'), answer: null, cadenceHeard: false });
    const second = functionalRoundReducer(first, { type: 'new', question: fq('3', { tonic: 62 }) });
    expect(second.round).toMatchObject({ id: 2, answer: null, cadenceHeard: false });
    expect(second.round?.question.degree).toBe('3');
  });

  it('keeps only the first answer', () => {
    const answered = functionalRoundReducer(started(), { type: 'answer', answer: '3' });
    expect(answered.round?.answer).toBe('3');
    expect(functionalRoundReducer(answered, { type: 'answer', answer: '5' })).toBe(answered);
  });

  it('marks the cadence heard only for the round it was played in', () => {
    const question = fq('5');
    const state = started(question);
    expect(functionalRoundReducer(state, { type: 'cadenceHeard', question }).round?.cadenceHeard).toBe(true);
    expect(functionalRoundReducer(state, { type: 'cadenceHeard', question: fq('5') })).toBe(state);
  });

  it('forgets the cadence when it was cut before its end', () => {
    const question = fq('5');
    const heard = functionalRoundReducer(started(question), { type: 'cadenceHeard', question });
    expect(functionalRoundReducer(heard, { type: 'cadenceCut' }).round?.cadenceHeard).toBe(false);
    const notHeard = started();
    expect(functionalRoundReducer(notHeard, { type: 'cadenceCut' })).toBe(notHeard);
  });

  it('leaves the exercise on home, keeping the id counter', () => {
    const question = fq('5');
    const home = functionalRoundReducer(started(question), { type: 'home' });
    expect(home.round).toBeNull();
    expect(functionalRoundReducer(home, { type: 'cadenceHeard', question })).toBe(home);
    expect(functionalRoundReducer(home, { type: 'new', question: fq('1') }).round?.id).toBe(2);
  });
});
