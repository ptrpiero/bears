import type { Page } from '@playwright/test';
import { midiToFrequency } from '../../src/audio/midi';
import { createT, DICTIONARIES, type Language } from '../../src/i18n/translations';
import { parseKeyStrip, SING_MS, templatePattern } from '../helpers';
import type { FakeVoice } from '../fixtures';
import { expect } from '../fixtures';

/** A singing round: record, sing with the fake voice, read the result. */
export function singRound(page: Page, voice: FakeVoice, language: Language = 'en') {
  const labels = DICTIONARIES[language];
  const record = page.getByRole('button', { name: labels['sing.record'], exact: true });
  const strip = page.getByRole('img', { name: templatePattern('sing.keys', true, language) });
  return {
    record,
    stop: page.getByRole('button', { name: labels['sing.stop'], exact: true }),
    next: page.getByRole('button', { name: labels['exercise.next'] }),
    strip,
    /** The round's stars: still available, or earned once the round is over. */
    stars: (n: number, earned = false) => {
      const key = earned ? 'sing.starsEarned' : 'sing.stars';
      return page.getByRole('img', { name: createT(language).plural(key, n) });
    },
    compare: page.getByRole('button', { name: labels['sing.compare'], exact: true }),
    /** How long the note has been held, around the record button while recording. */
    holdRing: page.getByRole('progressbar', { name: labels['sing.noteHeld'] }),
    /** Visible result title (the same text is also in a polite live region). */
    result: (key: 'sing.hit' | 'sing.close' | 'sing.miss' | 'sing.noVoice') =>
      page.getByText(labels[key], { exact: true }).and(page.locator(':not([aria-live])')),

    /** One attempt: tap record, hold `midi` for SING_MS of real audio, then silence until the result. */
    async attempt(midi: number): Promise<void> {
      await record.click();
      await expect(page.getByRole('button', { name: labels['sing.stop'], exact: true })).toBeVisible();
      await voice.sing(midiToFrequency(midi));
      // A real note has to last: the attempt logic needs MIN_NOTE_MS of stable pitch after the quiet window.
      await page.waitForTimeout(SING_MS);
      await voice.silence();
      // The attempt closes END_SILENCE_MS after the voice stops: wait for the result, not for a fixed time.
      await expect(strip.or(page.getByText(labels['sing.noVoice'], { exact: true }).first())).toBeVisible();
    },

    /** Notes named by the result strip of the last attempt. */
    async readStrip(): Promise<{ start: number; target: number; sung: number }> {
      const label = await strip.getAttribute('aria-label');
      if (!label) throw new Error('No key strip');
      return parseKeyStrip(label, language);
    },
  };
}
