import { emptyHistory, recordAttempt, type Attempt, type StatsHistory } from '../logic/stats';
import { emptyScores, updateScore, type AdaptiveScores, type Item } from '../logic/adaptive';
import { sanitizeSettings, type Practice, type Settings } from '../logic/settings';
import { sanitizeFeatures, type FeatureChoices } from '../logic/features';
import { saveAdaptive, saveFeatures, saveSettings, saveStats } from '../storage';
import type { FunctionalData } from '../functional/logic/data';
import { saveFunctional } from '../functional/storage';
import { functionalData, type FunctionalSeed } from './functional';

/** A fixed local noon (the fake `Date` of every test): statistics are grouped by local day. */
export const TEST_NOW = new Date(2026, 5, 15, 12, 0, 0);

/** Defaults of every test: past the onboarding, in English. */
export const TEST_SETTINGS: Partial<Settings> = { onboarded: true, language: 'en' };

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

/** Writes the feature flags (the device's choices), e.g. `seedFeatures({ degrees: true })`. */
export function seedFeatures(patch: Partial<FeatureChoices> = {}): FeatureChoices {
  const choices = sanitizeFeatures(patch);
  saveFeatures(choices);
  return choices;
}

/** Writes functional data (level and answers) into the functional key, built with the app's own functions. */
export function seedFunctional(seed: FunctionalSeed = {}): FunctionalData {
  const data = functionalData(seed);
  saveFunctional(data);
  return data;
}
