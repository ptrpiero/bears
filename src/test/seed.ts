import { emptyHistory, recordAttempt, type Attempt, type StatsHistory } from '../core/intervals/logic/stats';
import { emptyScores, updateScore, type AdaptiveScores, type Item } from '../core/intervals/logic/adaptive';
import { sanitizeSettings, type Practice, type Settings } from '../core/settings/logic/settings';
import { saveAdaptive, saveSettings, saveStats } from '../core/storage/storage';
import type { FunctionalData } from '../features/functional/logic/data';
import { saveFunctional } from '../features/functional/storage';
import { emptyVoiceData, type VoiceData } from '../features/voice/logic/data';
import { saveVoice } from '../features/voice/storage';
import { functionalData, type FunctionalSeed } from './functional';

/** A fixed local noon (the fake `Date` of every test): statistics are grouped by local day. */
export const TEST_NOW = new Date(2026, 5, 15, 12, 0, 0);

/** Defaults of every test: past the onboarding, in English, on Intervals (a new player starts on In key). */
export const TEST_SETTINGS: Partial<Settings> = { onboarded: true, language: 'en', trainingDomain: 'intervals' };

/** Writes settings into `localStorage` with the app's own validation and envelope. */
export function seedSettings(patch: Partial<Settings> = {}): Settings {
  const settings = sanitizeSettings({ ...TEST_SETTINGS, ...patch });
  saveSettings(settings);
  return settings;
}

/** Writes a statistics history built from the given attempts. */
export function seedStats(attempts: readonly Attempt[]): StatsHistory {
  const history = attempts.reduce(recordAttempt, emptyHistory());
  saveStats(history);
  return history;
}

/** Writes adaptive scores in which every given item has been missed once. */
export function seedAdaptive(practice: Practice, items: readonly Item[]): AdaptiveScores {
  const scores = items.reduce((acc, item) => updateScore(acc, practice, item, 1, TEST_NOW), emptyScores(TEST_NOW.getTime()));
  saveAdaptive(scores);
  return scores;
}

/** Writes functional data (level and answers) into the functional key, built with the app's own functions. */
export function seedFunctional(seed: FunctionalSeed = {}): FunctionalData {
  const data = functionalData(seed);
  saveFunctional(data);
  return data;
}

/** Writes Voice's own data (whether its range question was answered) into its key. */
export function seedVoice(patch: Partial<VoiceData>): VoiceData {
  const data = { ...emptyVoiceData(), ...patch };
  saveVoice(data);
  return data;
}
