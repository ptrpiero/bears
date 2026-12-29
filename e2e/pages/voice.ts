import type { Locator, Page } from '@playwright/test';
import { createT, type Language } from '../../src/core/i18n/translations';
import { VOICE_RANGES } from '../../src/core/music/logic/voices';
import { MIN_NOTE_MS } from '../../src/core/singing/logic/attempt';
import { arpeggioNotes, ARPEGGIOS, guide } from '../../src/features/voice/logic/arpeggio';
import { HOLD_GOALS } from '../../src/features/voice/logic/data';
import { BREATHE_MS } from '../../src/features/voice/logic/flow';
import { warmUpPlan, warmUpSteps, type StepId } from '../../src/features/voice/logic/warmUp';
import { midiToFrequency } from '../../src/shared/audio/midi';
import { expect, type FakeVoice } from '../fixtures';
import { escapeRegExp } from '../helpers';
import { home } from './home';

/** For the page to follow what the app does by itself. */
const MARGIN_MS = 5000;
/** The longest wait between two phases of Hold a note: the note heard, the breath, and a turn as long as the goal. */
export const PHASE_TIMEOUT = { timeout: BREATHE_MS + HOLD_GOALS[0] * 1000 + MARGIN_MS };
const GUIDE_END = guide(arpeggioNotes(0, ARPEGGIOS.major.degrees)).at(-1)!;
/** The same for Arpeggios, whose guide is longer. */
const ARPEGGIO_TIMEOUT = { timeout: (GUIDE_END.at + GUIDE_END.duration) * 1000 + BREATHE_MS + MARGIN_MS };
/** How long each note of an arpeggio is sung here: a rushed one, that still counts. */
const SUNG_MS = 2 * MIN_NOTE_MS;

/** The steps of the warm-up in the default build, for the seeded tenor. */
export const WARM_UP = warmUpPlan(warmUpSteps(false), VOICE_RANGES.T);
export const warmUpStep = (id: StepId) => WARM_UP.find((step) => step.id === id)!;
/** The next cue of a step comes after the one on screen. */
export const cueTimeout = (id: StepId) => ({ timeout: Math.max(...warmUpStep(id).cycles.flat().map(({ ms }) => ms)) + MARGIN_MS });
/** The next step comes after the whole of this one. */
export const stepTimeout = (id: StepId) => ({ timeout: warmUpStep(id).ms + MARGIN_MS });

/** Voice's page of the home, reached by its tab: the pager's active page follows the scroll, so it waits for the tab. */
export async function openVoice(page: Page, language: Language = 'en'): Promise<Locator> {
  const name = createT(language)('pager.voice');
  await home(page).tab(name).click();
  await expect(home(page).tab(name)).toHaveAttribute('aria-selected', 'true');
  return home(page).panel(name);
}

/** The tile of an exercise, by its title. */
export const exerciseTile = (page: Page, title: string) => page.getByRole('button', { name: new RegExp(`^${escapeRegExp(title)}`) });
/** What the card of an exercise announces: the page's last status region, after those of the "?" bubble and of a problem. */
export const announced = (page: Page) => page.getByRole('status').last();
/** A sentence of the warm-up, which has two status regions: the band and the hint. */
export const says = (page: Page, text: string) => page.getByRole('status').getByText(text, { exact: true });

/** At Your turn (`turn`: its words), sings the arpeggio on `root` with each note `cents` away, and waits for its result. */
export async function singArpeggio(page: Page, voice: FakeVoice, root: number, turn: string, cents: readonly number[] = [], { degrees } = ARPEGGIOS.major): Promise<void> {
  await expect(announced(page)).toHaveText(turn, ARPEGGIO_TIMEOUT);
  for (const [i, midi] of arpeggioNotes(root, degrees).entries()) {
    await voice.sing(midiToFrequency(midi + (cents[i] ?? 0) / 100));
    await page.waitForTimeout(SUNG_MS);
  }
  await voice.silence();
  await expect(announced(page)).not.toHaveText(turn, ARPEGGIO_TIMEOUT);
}
