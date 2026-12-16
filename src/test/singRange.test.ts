import { describe, expect, it } from 'vitest';
import { voiceCadence } from '../features/functional/logic/cadences';
import { MIN_KEY_DISTANCE, pitchClassDistance } from '../features/functional/logic/keys';
import { FUNCTIONAL_LEVEL_IDS, FUNCTIONAL_LEVELS } from '../features/functional/logic/levels';
import { generateFunctionalQuestion, MIN_BASS_MIDI, tonicsForRange, type FunctionalQuestion } from '../features/functional/logic/question';
import { rangeForVoices, VOICES, type Voice } from '../core/music/logic/voices';
import { seededRng } from './rng';

// The Degrees singing exercise (story #144) gets its range from the interval domain's voices through App: this test
// checks the two together, which no test inside either domain may import.

/** Every non-empty combination of voices, as the Start chips allow. */
const COMBINATIONS: Voice[][] = Array.from({ length: 2 ** VOICES.length - 1 }, (_, i) => VOICES.filter((_, bit) => (i + 1) & (1 << bit)));

describe('Degrees singing in every voice range', () => {
  it.each([{ low: 52, high: 70 }, { low: 45, high: 52 }, { low: 21, high: 28 }])(
    'keeps the sung target within $low–$high even when the cadence cannot fit', (range) => {
      for (const level of FUNCTIONAL_LEVEL_IDS) {
        const q = generateFunctionalQuestion({ level, previous: null, recent: [], range, rng: seededRng(level), singing: true });
        expect(q.midi).toBeGreaterThanOrEqual(range.low);
        expect(q.midi).toBeLessThanOrEqual(range.high);
        expect(voiceCadence(q.cadenceId, q.position, q.tonic).every(([bass]) => bass! >= MIN_BASS_MIDI)).toBe(true);
      }
    },
  );

  it.each(COMBINATIONS.map((voices) => [voices.join(''), voices] as const))('%s: every level has keys to change to', (_, voices) => {
    const range = rangeForVoices(voices);
    for (const level of FUNCTIONAL_LEVEL_IDS) {
      const tonics = tonicsForRange(range, level);
      expect(tonics.length).toBeGreaterThan(0);
      // The key rule (D2) never needs its exception: from every key there is another one far enough.
      for (const tonic of tonics) expect(tonics.some((other) => pitchClassDistance(other, tonic) >= MIN_KEY_DISTANCE)).toBe(true);
    }
  });

  it.each(COMBINATIONS.map((voices) => [voices.join(''), voices] as const))('%s: the target and the upper voices fit, the bass is audible, the key changes every round', (_, voices) => {
    const range = rangeForVoices(voices);
    for (const level of FUNCTIONAL_LEVEL_IDS) {
      const rng = seededRng(level);
      const asked: FunctionalQuestion[] = [];
      for (let i = 0; i < 100; i++) {
        const q = generateFunctionalQuestion({ level, previous: asked.at(-1) ?? null, recent: asked.map((a) => a.degree), range, rng, singing: true });
        const previous = asked.at(-1);
        if (previous) expect(pitchClassDistance(q.tonic, previous.tonic)).toBeGreaterThanOrEqual(MIN_KEY_DISTANCE);
        expect(FUNCTIONAL_LEVELS[level].degrees).toContain(q.degree);
        expect(q.midi).toBeGreaterThanOrEqual(range.low);
        expect(q.midi).toBeLessThanOrEqual(range.high);
        const voiced = voiceCadence(q.cadenceId, q.position, q.tonic);
        expect(Math.min(...voiced.map(([bass]) => bass!))).toBeGreaterThanOrEqual(MIN_BASS_MIDI);
        const upper = voiced.flatMap(([, ...notes]) => notes);
        expect(Math.min(...upper)).toBeGreaterThanOrEqual(range.low);
        expect(Math.max(...upper)).toBeLessThanOrEqual(range.high);
        asked.push(q);
      }
      // Every degree of the level comes up.
      expect(new Set(asked.map((q) => q.degree)).size).toBe(FUNCTIONAL_LEVELS[level].degrees.length);
    }
  });
});
