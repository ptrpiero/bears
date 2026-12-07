import type { Page } from '@playwright/test';
import { DICTIONARIES, translate, type TranslationKey } from '../src/i18n/translations';
import { MIN_NOTE_MS } from '../src/logic/attempt';
import { noteName } from '../src/logic/singing';

/** English dictionary: selectors read the UI strings from here, never hard-coded. */
export const en = DICTIONARIES.en;
export const it = DICTIONARIES.it;

export function t(key: TranslationKey, params?: Record<string, string | number>): string {
  return translate('en', key, params);
}

/** Escapes a string for use inside a RegExp. */
export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * A regex for a translated template: every `{placeholder}` becomes a capture group. `anchored`
 * matches the whole string (needed to capture a placeholder at the end).
 */
export function templatePattern(key: TranslationKey, anchored = false): RegExp {
  const parts = en[key].split(/\{\w+\}/g).map(escapeRegExp);
  const body = parts.join('(.+?)');
  return new RegExp(anchored ? `^${body}$` : body);
}

/** MIDI number of an English note name such as `C♯4` (the inverse of the app's `noteName`). */
export function midiFromName(name: string): number {
  for (let midi = 0; midi <= 127; midi++) if (noteName(midi, 'en') === name) return midi;
  throw new Error(`Unknown note name: ${name}`);
}

/** The notes named by the result strip label (`sing.keys`). */
export function parseKeyStrip(label: string): { start: number; target: number; sung: number } {
  const match = templatePattern('sing.keys', true).exec(label);
  if (!match) throw new Error(`Unexpected key strip label: ${label}`);
  const [, start, target, sung] = match as unknown as [string, string, string, string];
  return { start: midiFromName(start), target: midiFromName(target), sung: midiFromName(sung) };
}

/** SingExercise ignores the microphone for this long after the record tap (not exported). */
export const QUIET_AFTER_START_MS = 250;
/**
 * How long a sung note lasts in real time: past the quiet window, then long enough to make a stable
 * note even after the analysis window (4096 samples) fills with the new tone.
 */
export const SING_MS = QUIET_AFTER_START_MS + 2 * MIN_NOTE_MS;

/** Simulates the app going to the background (another app in front, screen locked). */
export function sendToBackground(page: Page): Promise<void> {
  return page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

/** Brings the app back to the foreground after `sendToBackground`. */
export function bringToForeground(page: Page): Promise<void> {
  return page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
}
