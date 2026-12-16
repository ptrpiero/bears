import { getInterval, type IntervalId } from '../core/intervals/logic/intervals';
import type { Direction } from '../core/intervals/logic/modes';
import type { GenerateOptions, Question } from '../core/intervals/logic/question';

/** A question with its end note computed from the interval and direction. */
export function question(intervalId: IntervalId, startMidi: number, direction: Direction = 'ascending'): Question {
  const { semitones } = getInterval(intervalId);
  const endMidi = direction === 'descending' ? startMidi - semitones : startMidi + semitones;
  return { intervalId, direction, startMidi, endMidi };
}

/**
 * Queue of the next questions the app will ask: `generateQuestion` (wrapped by `setup.ts`) returns
 * them in order, then falls back to the real generator. Every call's options are kept, so a test can
 * check the pool the app asked for.
 */
export const questions = {
  queue: [] as Question[],
  calls: [] as GenerateOptions[],

  push(...items: Question[]): void {
    questions.queue.push(...items);
  },

  reset(): void {
    questions.queue = [];
    questions.calls = [];
  },

  lastCall(): GenerateOptions {
    const call = questions.calls.at(-1);
    if (!call) throw new Error('generateQuestion was never called');
    return call;
  },
};

export function wrapGenerateQuestion(real: (options: GenerateOptions) => Question): (options: GenerateOptions) => Question {
  return (options) => {
    questions.calls.push(options);
    return questions.queue.shift() ?? real(options);
  };
}
