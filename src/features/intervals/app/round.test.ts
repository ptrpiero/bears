import { describe, expect, it } from 'vitest';
import type { Question } from '../../../core/intervals/logic/question';
import { INITIAL_ROUND_STATE, roundReducer, type RoundState } from './round';

const first: Question = { intervalId: 'M3', direction: 'ascending', startMidi: 60, endMidi: 64 };
const second: Question = { intervalId: 'P5', direction: 'descending', startMidi: 67, endMidi: 60 };

describe('roundReducer', () => {
  it('every new round gets a new id', () => {
    const a = roundReducer(INITIAL_ROUND_STATE, { type: 'new', question: first, played: true });
    const b = roundReducer(a, { type: 'new', question: second, played: false });
    expect(a.round).toEqual({ id: 1, question: first, purpose: 'scored', answer: null, played: true });
    expect(b.round).toEqual({ id: 2, question: second, purpose: 'scored', answer: null, played: false });
  });

  it('keeps only the first answer', () => {
    let state = roundReducer(INITIAL_ROUND_STATE, { type: 'new', question: first, played: true });
    state = roundReducer(state, { type: 'answer', answer: 'P4' });
    state = roundReducer(state, { type: 'answer', answer: 'M3' });
    expect(state.round?.answer).toBe('P4');
  });

  it('marks the question as played', () => {
    const state = roundReducer(INITIAL_ROUND_STATE, { type: 'new', question: first, played: false });
    expect(roundReducer(state, { type: 'played' }).round?.played).toBe(true);
  });

  it('going home keeps the last question; without a round nothing changes', () => {
    const state = roundReducer(INITIAL_ROUND_STATE, { type: 'new', question: first, played: true });
    const home = roundReducer(state, { type: 'home' });
    expect(home.round).toBeNull();
    expect(home.lastQuestion).toEqual(first);
    const again: RoundState = roundReducer(home, { type: 'home' });
    expect(again.lastQuestion).toEqual(first);
    expect(roundReducer(home, { type: 'answer', answer: 'M3' })).toBe(home);
    expect(roundReducer(home, { type: 'played' })).toBe(home);
  });

  it('ids keep growing after going home', () => {
    let state = roundReducer(INITIAL_ROUND_STATE, { type: 'new', question: first, played: true });
    state = roundReducer(state, { type: 'home' });
    state = roundReducer(state, { type: 'new', question: second, played: true });
    expect(state.round?.id).toBe(2);
  });
});
