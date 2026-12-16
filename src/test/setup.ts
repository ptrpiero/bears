import './dictionaries';
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { functionalQuestions } from './functionalQuestions';
import { mic } from './mic';
import { pwa } from './pwa';
import { questions } from './questions';
import { TEST_NOW } from './seed';

// No Web Audio and no microphone in happy-dom: the engine and the mic hook are replaced in every
// component test. `generateQuestion` and `generateFunctionalQuestion` keep their real behaviour unless a test
// queues questions (`questions`, `functionalQuestions`).
vi.mock('../core/audio/engine', async () => (await import('./audio')).engine);
vi.mock('../core/audio/useMicPitch', async () => (await import('./mic')).micModule);
// No service worker either: `pwa.newVersion()` stands for a deploy (see `./pwa`).
vi.mock('virtual:pwa-register/react', async () => (await import('./pwa')).pwaModule);
vi.mock('../core/intervals/logic/question', async (importOriginal) => {
  const real = await importOriginal<typeof import('../core/intervals/logic/question')>();
  const { wrapGenerateQuestion } = await import('./questions');
  return { ...real, generateQuestion: wrapGenerateQuestion(real.generateQuestion) };
});
vi.mock('../features/functional/logic/question', async (importOriginal) => {
  const real = await importOriginal<typeof import('../features/functional/logic/question')>();
  const { wrapGenerateChordQuestion, wrapGenerateFunctionalQuestion, wrapGenerateMelodyQuestion } = await import('./functionalQuestions');
  return {
    ...real,
    generateFunctionalQuestion: wrapGenerateFunctionalQuestion(real.generateFunctionalQuestion),
    generateMelodyQuestion: wrapGenerateMelodyQuestion(real.generateMelodyQuestion),
    generateChordQuestion: wrapGenerateChordQuestion(real.generateChordQuestion),
  };
});

beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = '';
  document.documentElement.removeAttribute('data-palette');
  vi.clearAllMocks();
  mic.reset();
  pwa.reset();
  questions.reset();
  functionalQuestions.reset();
  // SingExercise times attempts with performance.now(): it follows the fake microphone's clock.
  vi.spyOn(performance, 'now').mockImplementation(() => mic.now);
  vi.useFakeTimers({ toFake: ['Date'], now: TEST_NOW });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
