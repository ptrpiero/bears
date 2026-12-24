import { describe, expect, it } from 'vitest';
import { fm, fq } from '../../../test/functionalQuestions';
import { functionalRoundReducer, INITIAL_FUNCTIONAL_ROUND_STATE, isAnswered, type FunctionalRoundState } from './round';

const started = (question = fq('5')): FunctionalRoundState =>
  functionalRoundReducer(INITIAL_FUNCTIONAL_ROUND_STATE, { type: 'new', question });

describe('functional round reducer', () => {
  it('starts each round with a new id, no answer and the cadence not heard', () => {
    const first = started();
    expect(first.round).toEqual({ id: 1, question: fq('5'), retry: false, answer: null, entries: [], submitted: false, cadenceHeard: false });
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

  it('fills a melody round note by note, takes entries back with undo, and is answered once full', () => {
    let state = started(fm(['5', '4', '3']));
    const enter = (answer: '1' | '3' | '4' | '5') => (state = functionalRoundReducer(state, { type: 'answer', answer }));
    enter('5');
    enter('3');
    expect(state.round?.entries).toEqual(['5', '3']);
    expect(state.round && isAnswered(state.round)).toBe(false);
    state = functionalRoundReducer(state, { type: 'undo' });
    expect(state.round?.entries).toEqual(['5']);
    enter('4');
    enter('3');
    expect(state.round?.entries).toEqual(['5', '4', '3']);
    expect(state.round?.answer).toBeNull();
    expect(state.round && isAnswered(state.round)).toBe(true);
    // Nothing changes once answered: neither another entry nor undo.
    expect(functionalRoundReducer(state, { type: 'answer', answer: '1' })).toBe(state);
    expect(functionalRoundReducer(state, { type: 'undo' })).toBe(state);
    const empty = started(fm(['1', '3']));
    expect(functionalRoundReducer(empty, { type: 'undo' })).toBe(empty);
  });

  it('on hold, the last note leaves the melody editable until it is submitted', () => {
    let state = started(fm(['5', '3']));
    const act = (action: Parameters<typeof functionalRoundReducer>[1]) => (state = functionalRoundReducer(state, action));
    act({ type: 'answer', answer: '5', hold: true });
    expect(act({ type: 'submit' }).round?.submitted).toBe(false);
    act({ type: 'answer', answer: '1', hold: true });
    expect(state.round && isAnswered(state.round)).toBe(false);
    const full = state;
    expect(act({ type: 'answer', answer: '2', hold: true })).toBe(full);
    act({ type: 'undo' });
    act({ type: 'answer', answer: '3', hold: true });
    act({ type: 'submit' });
    expect(state.round).toMatchObject({ entries: ['5', '3'], submitted: true });
    expect(state.round && isAnswered(state.round)).toBe(true);
  });
});
