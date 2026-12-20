import { expect, type Locator, type Page } from '@playwright/test';
import { createT, type Language, type TranslationKey } from '../src/core/i18n/translations';
import { DICTIONARIES } from '../src/test/dictionaries';
import { MIN_NOTE_MS, NOTE_HOLD_MS, QUIET_AFTER_START_MS } from '../src/core/singing/logic/attempt';
import { spokenNoteName, type AccidentalPreference } from '../src/core/i18n/format';
import { midiToFrequency } from '../src/shared/audio/midi';
import { HOLD_RING_LENGTH } from '../src/core/singing/components/holdRing';
import type { FakeVoice } from './fixtures';

/** English dictionary: selectors read the UI strings from here, never hard-coded. */
export const en = DICTIONARIES.en;
export const it = DICTIONARIES.it;

/** How a degree is written on screen (`b3` is `♭3`) and said by a screen reader ("flat 3"), from the app's own rules. */
export { degreeSymbol } from '../src/test/functional';
export { degreeName, spokenDegree } from '../src/test/i18n';

/** English translation function: `t(key, params)` and `t.plural(base, n)`, as in the app. */
export const t = createT('en');

/**
 * Waits for the self-hosted Nunito face, so that widths measured afterwards are the app's and not
 * the system fallback font's.
 */
export async function waitForAppFont(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(async () => {
        await document.fonts.ready;
        return [...document.fonts].some((f) => f.family.replace(/["']/g, '') === 'Nunito' && f.status === 'loaded');
      }),
    )
    .toBe(true);
}

/**
 * Draws the app's body text in a wide system font, as on CI's runners and many phones: call it after `page.goto` in a
 * test of what fits. The body text is `system-ui`, so its width depends on the machine. Without DejaVu Sans installed
 * the default font stays.
 */
export async function useWideFont(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--font-sans', '"DejaVu Sans", system-ui, sans-serif');
  });
}

/** The element at the centre of `locator` is the locator itself or inside it: nothing covers it. */
export async function expectNotCovered(locator: Locator): Promise<void> {
  const onTop = await locator.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return hit !== null && el.contains(hit);
  });
  expect(onTop, 'covered by another element').toBe(true);
}

/** Answers the first step of a first run with "Set up singing": the voice step opens. */
export async function setUpSinging(page: Page): Promise<void> {
  await page.getByRole('button', { name: en['onboarding.sing'] }).click();
}

/** Escapes a string for use inside a RegExp. */
export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * A regex for a translated template: every `{placeholder}` becomes a capture group. `anchored`
 * matches the whole string (needed to capture a placeholder at the end).
 */
export function templatePattern(key: TranslationKey, anchored = false, language: Language = 'en'): RegExp {
  // Any space matches any space: the accessible name turns no-break spaces (French punctuation) into plain ones.
  const parts = DICTIONARIES[language][key].split(/\{\w+\}/g).map((part) => escapeRegExp(part).replace(/[\u00a0\u202f ]/g, '[\\s\\u00a0\\u202f]'));
  const body = parts.join('(.+?)');
  return new RegExp(anchored ? `^${body}$` : body);
}

/** MIDI number of a spoken note name such as `C sharp 4`. */
function midiFromName(name: string, language: Language, accidentals?: AccidentalPreference): number {
  for (let midi = 0; midi <= 127; midi++) if (spokenNoteName(midi, language, accidentals) === name) return midi;
  throw new Error(`Unknown note name: ${name}`);
}

/** The notes named by the result strip label (`sing.keys`). */
export function parseKeyStrip(label: string, language: Language = 'en', accidentals?: AccidentalPreference): { start: number; target: number; sung: number } {
  const match = templatePattern('sing.keys', true, language).exec(label);
  if (!match) throw new Error(`Unexpected key strip label: ${label}`);
  const [, start, target, sung] = match as unknown as [string, string, string, string];
  return { start: midiFromName(start, language, accidentals), target: midiFromName(target, language, accidentals), sung: midiFromName(sung, language, accidentals) };
}

/**
 * How long a sung note lasts in real time: past the quiet window, then long enough to make a stable
 * note even after the analysis window (4096 samples) fills with the new tone.
 */
export const SING_MS = QUIET_AFTER_START_MS + 2 * MIN_NOTE_MS;

/** Hold through the minimum captured duration, then let silence end the attempt. */
export async function singStableNote(voice: FakeVoice, midi: number, holdRing: Locator, result: Locator): Promise<void> {
  const captured = Math.ceil(MIN_NOTE_MS / NOTE_HOLD_MS * HOLD_RING_LENGTH);
  await voice.sing(midiToFrequency(midi));
  try {
    await expect.poll(async () => {
      if (await result.isVisible()) return true;
      return holdRing.evaluateAll(([ring], minimum) => Number(ring?.getAttribute('aria-valuenow')) >= minimum, captured);
    }).toBe(true);
  } finally {
    await voice.silence();
  }
  await expect(result).toBeVisible();
}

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

/**
 * Halfway between two semitones: at least 50 cents from every possible target, so it is never a hit with the default
 * tolerance (25 cents), whatever question the seeded RNG asks.
 */
export const OFF_PITCH = 61.5;

/** The document is no wider than the viewport (nothing makes mobile browsers zoom out). */
export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scrollWidth, 'document wider than the viewport').toBeLessThanOrEqual(innerWidth);
}
