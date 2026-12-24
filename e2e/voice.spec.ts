import { createT, LANGUAGES } from '../src/core/i18n/translations';
import { noteName } from '../src/core/i18n/format';
import { VOICE_RANGES } from '../src/core/music/logic/voices';
import { emptyVoiceData, HOLD_GOALS, VOICE_PARTS, type VoiceData, type VoicePart } from '../src/features/voice/logic/data';
import { arpeggioNotes, ARPEGGIOS } from '../src/features/voice/logic/arpeggio';
import { BREATHE_MS, TURNS } from '../src/features/voice/logic/flow';
import { glideAt } from '../src/features/voice/logic/glide';
import { arpeggioRoot, holdNote, PATTERN_SPAN } from '../src/features/voice/logic/notes';
import { WARM_UP_MINUTES, WARM_UP_STEPS } from '../src/features/voice/logic/warmUp';
import { saveVoice } from '../src/features/voice/storage';
import { midiToFrequency } from '../src/shared/audio/midi';
import { dayKey } from '../src/shared/logic/days';
import type { Locator } from '@playwright/test';
import { test, expect, type FakeVoice, type Page } from './fixtures';
import { bringToForeground, en, escapeRegExp, expectNoHorizontalOverflow, expectNotCovered, sendToBackground, t, templatePattern, waitForAppFont } from './helpers';
import { home } from './pages/home';

/** A tenor who answered the range question. */
const TENOR = { settings: { voices: ['T' as const], voiceSet: true }, voice: { rangeAnswered: true } };
const NOTE = holdNote(VOICE_RANGES.T);
const GOAL = HOLD_GOALS[0];
/** The app moves on by itself: the note heard, the breath, and a turn as long as the goal. */
const PHASE_TIMEOUT = { timeout: BREATHE_MS + GOAL * 1000 + 5000 };
/** What the card of an exercise announces; the first status region is the "?" bubble's. */
const announced = (page: Page) => page.getByRole('status').last();
const holdTile = (page: Page, title: string) => page.getByRole('button', { name: new RegExp(`^${escapeRegExp(title)}`) });

/** These parts show whole, every button in `area` can be tapped, and the page does not scroll sideways. */
async function expectFitsIn(area: Page | Locator, page: Page, parts: readonly Locator[]): Promise<void> {
  for (const part of parts) {
    await expect(part).toBeInViewport({ ratio: 1 });
    await expectNotCovered(part);
    // A tight line of text is a little taller than its box, a button never.
    expect(await part.evaluate((el) => el.scrollWidth <= el.clientWidth && (el.tagName !== 'BUTTON' || el.scrollHeight <= el.clientHeight))).toBe(true);
  }
  for (const control of await area.getByRole('button').all()) {
    const box = (await control.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  }
  await expectNoHorizontalOverflow(page);
}
/** The words of a button stay on one line. */
async function expectOneLine(button: Locator): Promise<void> {
  const lines = await button.evaluate((el) => {
    const words = document.createRange();
    words.selectNodeContents(el.lastChild!);
    return new Set([...words.getClientRects()].map(({ top }) => Math.round(top))).size;
  });
  expect(lines, `lines of "${await button.textContent()}"`).toBe(1);
}
const expectFits = (page: Page, ...parts: Locator[]): Promise<void> => expectFitsIn(page, page, parts);

const MAJOR = ARPEGGIOS.major;
/** The 1 of a tenor's first arpeggio, and how long each note is sung here: a rushed one, that still counts. */
const ROOT = arpeggioRoot(VOICE_RANGES.T, 0);
const ARPEGGIO_TIMEOUT = { timeout: 7000 + BREATHE_MS + 5000 };
const SUNG_MS = 500;

/** At Your turn, sings the arpeggio on `root` with each note `cents` away, and waits for its result. */
async function singArpeggio(page: Page, voice: FakeVoice, root: number, turn: string, cents: readonly number[] = [], { degrees } = MAJOR): Promise<void> {
  await expect(announced(page)).toHaveText(turn, ARPEGGIO_TIMEOUT);
  for (const [i, midi] of arpeggioNotes(root, degrees).entries()) {
    await voice.sing(midiToFrequency(midi + (cents[i] ?? 0) / 100));
    await page.waitForTimeout(SUNG_MS);
  }
  await voice.silence();
  await expect(announced(page)).not.toHaveText(turn, ARPEGGIO_TIMEOUT);
}

/** Voice's data with these parts done today. */
function doneToday(...parts: VoicePart[]): Partial<VoiceData> {
  const today = dayKey(new Date());
  return { ...TENOR.voice, done: Object.fromEntries(parts.map((part) => [part, today])) };
}
/** Starts the app again with other data of Voice's. */
async function reloadWith(page: Page, voice: Partial<VoiceData>): Promise<void> {
  const entries: [string, string][] = [];
  saveVoice({ ...emptyVoiceData(), ...voice }, { getItem: () => null, setItem: (key, value) => void entries.push([key, value]) });
  await page.evaluate((all) => { for (const [key, value] of all) localStorage.setItem(key, value); }, entries);
  await page.reload();
}

const historyLength = (page: Page) => page.evaluate(() => history.length);

test('the range question keeps its actions in view, also while measuring @landscape', async ({ page, seed }) => {
  await seed();
  await page.goto('/');
  const h = home(page);
  await h.tab(en['pager.voice']).click();
  await h.voice.getByRole('button', { name: en['voice.set'] }).click();
  await expect(page.getByRole('button', { name: en['onboarding.next'] })).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: en['onboarding.measure'] }).click();
  await expect(page.getByRole('button', { name: en['onboarding.setRange'] })).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: en['common.close'] }).click();
  await expect(page.getByRole('heading', { name: en['onboarding.voice'] })).toBeFocused();
});

test('Back goes from the range question to Voice, then to Training, and adds nothing to the history', async ({ page, seed }) => {
  await seed({ settings: { voices: ['T'] } });
  await page.goto('/');
  const h = home(page);
  const title = page.getByRole('heading', { name: en['onboarding.voice'] });
  const start = await historyLength(page);
  await h.tab(en['pager.voice']).click();
  await expect(h.tab(en['pager.voice'])).toHaveAttribute('aria-selected', 'true');
  await h.voice.getByRole('button', { name: en['voice.set'] }).click();
  await expect(title).toBeFocused();
  await page.goBack();
  await expect(h.voice.getByRole('button', { name: en['voice.set'] })).toBeFocused();
  await expect(h.tab(en['pager.voice'])).toHaveAttribute('aria-selected', 'true');
  await page.goBack();
  await expect(h.tab(en['pager.train'])).toHaveAttribute('aria-selected', 'true');

  // Answered in the app instead: Voice again, and one Back from Training.
  await h.tab(en['pager.voice']).click();
  await expect(h.tab(en['pager.voice'])).toHaveAttribute('aria-selected', 'true');
  await h.voice.getByRole('button', { name: en['voice.set'] }).click();
  await page.getByRole('button', { name: en['onboarding.next'] }).click();
  await expect(h.tab(en['pager.voice'])).toHaveAttribute('aria-selected', 'true');
  await expect.poll(() => page.evaluate(() => history.state?.bearsAway)).toBe(1);
  await page.goBack();
  await expect(h.tab(en['pager.train'])).toHaveAttribute('aria-selected', 'true');
  expect(await historyLength(page)).toBeLessThanOrEqual(start + 2);
});

test('Hold a note lands on a real voice, an octave below too, and the day counts at the end', async ({ page, seed, voice }) => {
  await seed(TENOR);
  await page.goto('/');
  await home(page).tab(en['pager.voice']).click();
  await holdTile(page, en['voice.hold.title']).click();
  expect(await voice.liveTracks()).toBe(0);
  await page.getByRole('button', { name: en['start.begin'] }).click();
  for (const midi of [NOTE + 0.2, NOTE - 12]) {
    await expect(announced(page)).toHaveText(en['voice.turn'], PHASE_TIMEOUT);
    await voice.sing(midiToFrequency(midi));
    await expect(announced(page)).toContainText(en['voice.hold.steady'], PHASE_TIMEOUT);
    await voice.silence();
    await page.getByRole('button', { name: en['exercise.next'] }).click();
  }
  await page.getByRole('button', { name: en['sing.skip'] }).click();
  await expect(page.getByRole('heading', { name: en['voice.finished'] })).toBeFocused();
  await expect(page.getByText(t.plural('voice.hold.done', 2))).toBeVisible();
  await expect(page.getByText(t.plural('app.dayStreak', 1))).toBeVisible();
  expect(await voice.liveTracks()).toBe(0);
  await page.getByRole('button', { name: en['common.done'] }).click();
  await expect(holdTile(page, en['voice.hold.title'])).toBeFocused();
  await expect(home(page).header.getByRole('img', { name: t.plural('app.dayStreak', 1) })).toBeVisible();
});

test('Back leaves Hold a note for the Voice home, with the microphone off', async ({ page, seed, voice }) => {
  await seed(TENOR);
  await page.goto('/');
  const h = home(page);
  await h.tab(en['pager.voice']).click();
  await holdTile(page, en['voice.hold.title']).click();
  await page.getByRole('button', { name: en['start.begin'] }).click();
  await expect(announced(page)).toHaveText(en['voice.listen']);
  await page.goBack();
  await expect(h.tab(en['pager.voice'])).toHaveAttribute('aria-selected', 'true');
  await expect(holdTile(page, en['voice.hold.title'])).toBeFocused();
  expect(await voice.liveTracks()).toBe(0);
});

test('a call or another app pauses Hold a note; Resume starts the turn again, and the microphone is only on in between', async ({ page, seed, voice }) => {
  await seed(TENOR);
  await page.goto('/');
  await home(page).tab(en['pager.voice']).click();
  await holdTile(page, en['voice.hold.title']).click();
  // The headers of the site allow the lock that keeps the screen on.
  expect(await page.evaluate(() => (document as Document & { featurePolicy: { allowsFeature(name: string): boolean } }).featurePolicy.allowsFeature('screen-wake-lock'))).toBe(true);
  await page.getByRole('button', { name: en['start.begin'] }).click();
  await expect(announced(page)).toHaveText(en['voice.turn'], PHASE_TIMEOUT);
  expect(await voice.liveTracks()).toBe(1);

  await sendToBackground(page);
  await expect(announced(page)).toHaveText(en['voice.paused']);
  expect(await voice.liveTracks()).toBe(0);
  await bringToForeground(page);
  const resume = page.getByRole('button', { name: en['voice.resume'] });
  await expect(resume).toBeFocused();
  await expect(announced(page)).toHaveText(en['voice.paused']);
  expect(await voice.liveTracks()).toBe(0);

  await resume.click();
  await expect(announced(page)).toHaveText(en['voice.listen']);
  await expect(announced(page)).toHaveText(en['voice.turn'], PHASE_TIMEOUT);
  await voice.sing(midiToFrequency(NOTE));
  await expect(announced(page)).toContainText(en['voice.hold.steady'], PHASE_TIMEOUT);
});

test('a call that leaves the page visible pauses Hold a note in Listen and in Your turn, and the try costs nothing', async ({ page, seed, voice }) => {
  await seed(TENOR);
  await page.goto('/');
  const h = home(page);
  await h.tab(en['pager.voice']).click();
  await expect(h.tab(en['pager.voice'])).toHaveAttribute('aria-selected', 'true');
  await holdTile(page, en['voice.hold.title']).click();
  await page.getByRole('button', { name: en['start.begin'] }).click();
  await expect(announced(page)).toHaveText(en['voice.listen']);
  await voice.interrupt();
  await expect(announced(page)).toHaveText(en['voice.paused']);
  expect(await voice.liveTracks()).toBe(0);
  await voice.endInterruption();

  const resume = page.getByRole('button', { name: en['voice.resume'] });
  await resume.click();
  await expect(announced(page)).toHaveText(en['voice.listen']);
  await expect(announced(page)).toHaveText(en['voice.turn'], PHASE_TIMEOUT);
  const held = page.getByText(t('voice.seconds', { n: 1 }), { exact: true });
  await voice.sing(midiToFrequency(NOTE));
  await expect(held).toBeVisible();
  await voice.interrupt();
  await expect(announced(page)).toHaveText(en['voice.paused']);
  await expect(resume).toBeFocused();
  await voice.silence();
  await voice.endInterruption();

  // The same turn; and a voice that stops by itself still ends it.
  await resume.click();
  await expect(page.getByRole('img', { name: t('placement.voice.progress', { n: 1, total: TURNS }) })).toBeVisible();
  await expect(announced(page)).toHaveText(en['voice.turn'], PHASE_TIMEOUT);
  await voice.sing(midiToFrequency(NOTE));
  await expect(held).toBeVisible();
  await voice.silence();
  await expect(announced(page)).toContainText(t.plural('voice.hold.short', 1), PHASE_TIMEOUT);
});

test('a call during a warm-up without the microphone pauses it: a guide cut short is not passed over', async ({ page, seed, voice }) => {
  await seed(TENOR);
  await page.goto('/');
  const h = home(page);
  await h.tab(en['pager.voice']).click();
  await expect(h.tab(en['pager.voice'])).toHaveAttribute('aria-selected', 'true');
  const says = (text: string) => page.getByRole('status').getByText(text, { exact: true });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await voice.deny();
  await h.voice.getByRole('button', { name: en['start.begin'], exact: true }).click();
  await button(en['voice.warmUp.noMic']).click();
  for (let i = 0; i < WARM_UP_STEPS.findIndex(({ id }) => id === 'lips'); i++) await button(en['sing.skip']).click();
  await expect(says(en['voice.listen'])).toBeVisible();
  await voice.interrupt();
  await expect(says(en['voice.paused'])).toBeVisible();
  await voice.endInterruption();
  await button(en['voice.resume']).click();
  await expect(says(en['voice.listen'])).toBeVisible();
});

test('a permission given after leaving Hold a note leaves the microphone off', async ({ page, seed, voice }) => {
  await seed(TENOR);
  await page.goto('/');
  await home(page).tab(en['pager.voice']).click();
  await holdTile(page, en['voice.hold.title']).click();
  await voice.holdPermission();
  await page.getByRole('button', { name: en['start.begin'] }).click();
  await expect(page.getByText(en['sing.micRequesting'])).toBeVisible();
  await page.getByRole('button', { name: en['voice.back'] }).click();
  await expect(holdTile(page, en['voice.hold.title'])).toBeFocused();
  await expect.poll(() => voice.pendingRequests()).toBe(1);
  await voice.grant();
  await expect.poll(() => voice.liveTracks()).toBe(0);
});

test('an arpeggio sung in tune lands through the real pitch detection, and the next is a semitone higher', async ({ page, seed, voice }) => {
  // Three whole turns, heard and sung.
  test.slow();
  await seed(TENOR);
  await page.goto('/');
  await home(page).tab(en['pager.voice']).click();
  await holdTile(page, en['voice.arpeggio.title']).click();
  await page.getByRole('button', { name: en['start.begin'] }).click();
  await expect(announced(page)).toHaveText(en['voice.listen']);
  await singArpeggio(page, voice, ROOT, en['voice.turn']);
  await expect(announced(page)).toHaveText(en['voice.arpeggio.landed']);
  await page.getByRole('button', { name: en['exercise.next'] }).click();
  // The same notes again are now a semitone low, all of them.
  await singArpeggio(page, voice, ROOT, en['voice.turn']);
  await expect(announced(page)).toHaveText(en['voice.arpeggio.most']);
  await page.getByRole('button', { name: en['voice.arpeggio.listenAgain'] }).click();
  await singArpeggio(page, voice, ROOT + 1, en['voice.turn'], [0, 0, -60]);
  await expect(announced(page)).toContainText(t('voice.arpeggio.lowAt', { n: 3, total: MAJOR.degrees.length }));
});

test('minor, chosen in the levels sheet, lands through the real pitch detection, and is still there after a reload', async ({ page, seed, voice }) => {
  test.slow();
  const level = (n: number, mode: 'major' | 'minor') => t('voice.arpeggio.level', { n, mode: en[`functional.mode.${mode}`] });
  await seed(TENOR);
  await page.goto('/');
  await home(page).tab(en['pager.voice']).click();
  await holdTile(page, en['voice.arpeggio.title']).click();
  await page.getByRole('button', { name: level(1, 'major') }).click();
  await page.getByRole('dialog').getByRole('button', { name: level(2, 'minor') }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: level(2, 'minor') })).toBeFocused();
  await page.getByRole('button', { name: en['start.begin'] }).click();
  await singArpeggio(page, voice, ROOT, en['voice.turn'], [], ARPEGGIOS.minor);
  await expect(announced(page)).toHaveText(en['voice.arpeggio.landed']);
  await page.reload();
  await home(page).tab(en['pager.voice']).click();
  await expect(holdTile(page, en['voice.arpeggio.title'])).toContainText(t('voice.arpeggio.tile', { mode: en['functional.mode.minor'], n: 2 }));
});

test('a warm-up runs by itself, hears a real voice and counts for the day, with the steps done so far', async ({ page, seed, voice }) => {
  // The clock is the app's own: Breathe takes its half minute.
  test.setTimeout(90_000);
  await seed(TENOR);
  await page.goto('/');
  await home(page).tab(en['pager.voice']).click();
  const says = (text: string) => page.getByRole('status').getByText(text, { exact: true });
  const title = (name: string) => page.getByRole('heading', { name, exact: true });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await home(page).voice.getByRole('button', { name: en['start.begin'], exact: true }).click();
  await expect(says(en['voice.breathe'])).toBeVisible();
  const circle = page.getByRole('img', { name: en['voice.warmUp.breathe.task'] });
  const moving = () => circle.evaluate((el) => el.getAnimations({ subtree: true }).length);
  /** The size of the breath's circle, over the still ring around it. */
  const size = async () => {
    const [ring, breath] = await Promise.all([circle.locator('circle').first().boundingBox(), circle.locator('circle').last().boundingBox()]);
    return breath!.width / ring!.width;
  };
  expect(await moving()).toBe(1);
  const small = await size();
  await expect.poll(size).toBeGreaterThan(small + 0.05);
  await expect(says(en['voice.breatheOut'])).toBeVisible();
  // Breathing out it starts whole and gets smaller.
  const whole = await size();
  expect(whole).toBeGreaterThan(0.85);
  await expect.poll(size).toBeLessThan(whole - 0.05);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await moving()).toBe(0);
  const count = (await circle.textContent())!;
  await expect(circle).not.toHaveText(count);

  await expect(title(en['voice.warmUp.hum'])).toBeVisible({ timeout: 40_000 });
  await expect(says(en['voice.takeTime'])).toBeVisible();
  await voice.sing(midiToFrequency(NOTE));
  await expect(page.getByRole('img', { name: en['voice.warmUp.hum.task'] }).locator('path').first()).toHaveAttribute('d', /^M0 /);
  await expect(says(en['voice.turn'])).toBeVisible();
  await voice.silence();
  await expect(says(en['voice.listen'])).toBeVisible({ timeout: 15_000 });
  await button(en['voice.pause']).click();
  await expect.poll(() => voice.liveTracks()).toBe(0);
  await button(en['voice.warmUp.end']).click();
  await expect(title(en['voice.warmUp.part'])).toBeFocused();
  await expect(page.getByText(t.plural('app.dayStreak', 1))).toBeVisible();
  await button(en['voice.hold.title']).click();
  await expect(title(en['voice.hold.title'])).toBeFocused();
  await expect(button(en['start.begin'])).toBeVisible();
});

test('the lip trill keeps its pace by itself, and a siren sung with a real voice is a smooth glide', async ({ page, seed, voice }) => {
  test.setTimeout(90_000);
  await seed(TENOR);
  await page.goto('/');
  await home(page).tab(en['pager.voice']).click();
  const says = (text: string) => page.getByRole('status').getByText(text, { exact: true });
  const skip = page.getByRole('button', { name: en['sing.skip'], exact: true });
  await home(page).voice.getByRole('button', { name: en['start.begin'], exact: true }).click();
  await skip.click();
  await skip.click();
  await expect(says(en['voice.warmUp.lips.soft'])).toBeVisible({ timeout: 10_000 });
  const picture = page.getByRole('img', { name: templatePattern('voice.warmUp.glide', false) });
  const moving = () => picture.evaluate((el) => el.getAnimations({ subtree: true }).length);
  expect(await moving()).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await moving()).toBe(0);

  await skip.click();
  await expect(says(en['voice.listen'])).toBeVisible();
  await expect(says(en['voice.turn'])).toBeVisible({ timeout: 15_000 });
  const glide = { low: ROOT, high: ROOT + PATTERN_SPAN, ms: 8000 };
  const from = Date.now();
  for (let gone = 0; gone < glide.ms; gone = Date.now() - from) {
    await voice.sing(midiToFrequency(glideAt(glide, gone)));
    await page.waitForTimeout(100);
  }
  await expect(says(en['voice.warmUp.smooth'])).toBeVisible();
  await voice.silence();
  await expect(says(en['voice.listen'])).toBeVisible();
});

for (const [from, answered] of [['its card', true], ['the range question', false]] as const) {
  test(`the warm-up asks for the microphone in the tap that starts it from ${from}, even before its screen is loaded`, async ({ page, seed, voice }) => {
    await seed({ ...TENOR, voice: { rangeAnswered: answered } });
    let load = (): void => undefined;
    const loaded = new Promise<void>((resolve) => { load = resolve; });
    await page.route('**/assets/VoiceScreen-*.js', async (route) => {
      await loaded;
      await route.continue();
    });
    await page.goto('/');
    const h = home(page);
    await h.tab(en['pager.voice']).click();
    await expect(h.tab(en['pager.voice'])).toHaveAttribute('aria-selected', 'true');
    await voice.holdPermission();
    await h.voice.getByRole('button', { name: en['start.begin'], exact: true }).click();
    if (!answered) {
      expect(await voice.pendingRequests()).toBe(0);
      await page.getByRole('button', { name: en['onboarding.next'] }).click();
    }
    await expect.poll(() => voice.pendingRequests()).toBe(1);
    load();
    await expect(page.getByText(en['sing.micRequesting'])).toBeVisible();
    await voice.grant();
    await expect(page.getByRole('status').getByText(en['voice.breathe'], { exact: true })).toBeVisible();
    expect(await voice.liveTracks()).toBe(1);
    await page.getByRole('button', { name: en['app.homeLabel'] }).click();
    await expect.poll(() => voice.liveTracks()).toBe(0);
  });
}

test('leaving the app while the warm-up asks for the microphone drops the question; Start asks again', async ({ page, seed, voice }) => {
  await seed(TENOR);
  await page.goto('/');
  await home(page).tab(en['pager.voice']).click();
  await voice.holdPermission();
  await home(page).voice.getByRole('button', { name: en['start.begin'], exact: true }).click();
  await expect(page.getByText(en['sing.micRequesting'])).toBeVisible();
  await sendToBackground(page);
  await bringToForeground(page);
  const again = page.getByRole('button', { name: en['start.begin'], exact: true });
  await expect(again).toBeFocused();
  await expect(page.getByRole('button', { name: en['voice.warmUp.noMic'] })).toBeVisible();
  await again.click();
  await voice.grant();
  await expect(page.getByRole('status').getByText(en['voice.breathe'], { exact: true })).toBeVisible();
  expect(await voice.liveTracks()).toBe(1);
});

for (const [width, height] of [[320, 568], [390, 844], [844, 390], [667, 375], [568, 320]] as const) {
  test.describe(`Voice at ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, reducedMotion: 'reduce' });

    for (const language of LANGUAGES) {
      test(`${language}: the home, a pause, a refused microphone and the range question show whole, with their action in view`, async ({ page, seed, voice }) => {
        const tl = createT(language);
        // A measured range adds the fifth card, the most the question has to fit.
        await seed({ settings: { language, measuredRange: VOICE_RANGES.T } });
        await page.goto('/');
        await waitForAppFont(page);
        await page.getByRole('tab', { name: tl('pager.voice') }).click();
        const panel = page.getByRole('tabpanel', { name: tl('pager.voice') });
        const chip = panel.getByRole('button', { name: templatePattern('voice.range', false, language) });
        const tile = holdTile(page, tl('voice.hold.title'));
        for (const part of [panel.getByText(tl('voice.rest')), chip, tile]) {
          await expect(part).toBeInViewport({ ratio: 1 });
          await expectNotCovered(part);
        }
        await expectNoHorizontalOverflow(page);

        await tile.click();
        const start = page.getByRole('button', { name: tl('start.begin'), exact: true });
        for (const part of [start, page.getByRole('heading', { name: tl('voice.hold.title') }), page.getByText(tl('voice.hold.task')), page.getByRole('button', { name: tl('help.open') })]) {
          await expect(part).toBeInViewport({ ratio: 1 });
          await expectNotCovered(part);
        }
        await expectNoHorizontalOverflow(page);

        const button = (name: string) => page.getByRole('button', { name, exact: true });
        await start.click();
        await button(tl('voice.pause')).click();
        await expectFits(page, button(tl('voice.resume')), button(tl('voice.stop')), announced(page));
        await voice.deny();
        await button(tl('voice.resume')).click();
        await expectFits(page, button(tl('sing.retry')), button(tl('voice.back')), page.getByText(tl('sing.micDenied')));
        await button(tl('voice.back')).click();
        await chip.click();

        const next = page.getByRole('button', { name: tl('onboarding.next'), exact: true });
        const controls = [next, page.getByRole('button', { name: tl('onboarding.preview') }), page.getByRole('button', { name: tl('onboarding.measure') }), page.getByRole('button', { name: tl('common.close') })];
        for (const control of controls) {
          await expect(control).toBeInViewport({ ratio: 1 });
          await expectNotCovered(control);
          expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        }
        const cards = page.getByRole('group', { name: tl('onboarding.voice') }).locator('label');
        await expect(cards).toHaveCount(5);
        for (const card of await cards.all()) {
          await expect(card).toBeInViewport({ ratio: 1 });
          expect(await card.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
          expect((await card.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        }
        await expectNoHorizontalOverflow(page);
      });
    }

    for (const language of LANGUAGES) {
      test(`${language}: the next goal and the easy note show whole, and taking the goal moves nothing`, async ({ page, seed }) => {
        const tl = createT(language);
        const goal = HOLD_GOALS[2];
        await seed({
          settings: { ...TENOR.settings, language },
          voice: { ...TENOR.voice, hold: { current: HOLD_GOALS[1], successDays: ['2026-06-10', '2026-06-12'], stayedOn: null } },
        });
        await page.goto('/');
        await waitForAppFont(page);
        await page.getByRole('tab', { name: tl('pager.voice') }).click();
        await holdTile(page, tl('voice.hold.title')).click();
        const button = (name: string) => page.getByRole('button', { name, exact: true });
        const picture = page.getByRole('img', { name: templatePattern('voice.hold.notes', false, language) });
        const showWhole = async (...controls: Locator[]) => {
          for (const control of controls) {
            await expect(control).toBeInViewport({ ratio: 1 });
            await expectNotCovered(control);
            expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
            expect(await control.evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
          }
          await expectNoHorizontalOverflow(page);
        };

        const chip = page.getByRole('button', { name: templatePattern('voice.note', false, language) });
        const accept = button(tl('voice.hold.tryGoal', { n: goal }));
        await showWhole(chip, accept, button(tl('exercise.suggestionDismiss')));
        await expect(page.getByText(tl('voice.hold.offer', { n: goal }))).toBeInViewport({ ratio: 1 });
        await expect(button(tl('start.begin'))).toHaveCount(0);
        const place = await picture.boundingBox();
        await accept.click();
        await showWhole(button(tl('start.begin')));
        expect(await picture.boundingBox()).toEqual(place);
        const numbers = await Promise.all((await picture.getByText(/^\d+$/).all()).map(async (number) => (await number.boundingBox())!));
        expect(numbers.length).toBeGreaterThan(1);
        numbers.slice(1).forEach((number, i) => expect(number.x).toBeGreaterThan(numbers[i]!.x + numbers[i]!.width));

        await chip.click();
        const sheet = page.getByRole('dialog', { name: tl('voice.easyNote') });
        const inSheet = (name: string) => sheet.getByRole('button', { name, exact: true });
        await showWhole(...(['voice.easyNote.lower', 'voice.easyNote.higher', 'voice.easyNote.listen', 'common.close'] as const).map((key) => inSheet(tl(key))));
        await inSheet(tl('common.close')).click();
        await expect(chip).toBeFocused();
      });
    }

    for (const language of LANGUAGES) {
      test(`${language}: the offer of minor and the levels sheet show whole, and the choice moves nothing`, async ({ page, seed }) => {
        const tl = createT(language);
        await seed({
          settings: { ...TENOR.settings, language },
          voice: { ...TENOR.voice, arpeggio: { current: 'major', successDays: ['2026-06-10', '2026-06-12'], stayedOn: null } },
        });
        await page.goto('/');
        await waitForAppFont(page);
        await page.getByRole('tab', { name: tl('pager.voice') }).click();
        const tile = holdTile(page, tl('voice.arpeggio.title'));
        await tile.click();
        const button = (name: string) => page.getByRole('button', { name, exact: true });
        const level = ({ level: n, mode }: (typeof ARPEGGIOS)['major']) => tl('voice.arpeggio.level', { n, mode: tl(`functional.mode.${mode}`) });
        const picture = page.getByRole('img', { name: templatePattern('voice.arpeggio.notes', false, language) });

        await expectFits(page, button(level(ARPEGGIOS.major)), page.getByText(tl('voice.arpeggio.offerMinor')), button(tl('voice.arpeggio.tryMinor')), button(tl('exercise.suggestionDismiss')));
        await expect(button(tl('start.begin'))).toHaveCount(0);
        const place = await picture.boundingBox();
        await button(level(ARPEGGIOS.major)).click();
        const sheet = page.getByRole('dialog', { name: tl('voice.arpeggio.title') });
        const [major, minor] = [ARPEGGIOS.major, ARPEGGIOS.minor].map((arpeggio) => sheet.getByRole('button', { name: level(arpeggio) }));
        // The dialog slides in.
        await expect(minor!).toBeInViewport({ ratio: 1 });
        await expectFits(page, major!, minor!, sheet.getByRole('button', { name: tl('common.close') }));
        await minor!.click();

        await expectFits(page, button(level(ARPEGGIOS.minor)), button(tl('start.begin')));
        expect(await picture.boundingBox()).toEqual(place);
        // The degree of the middle line stays clear of the notes and of the name under the lowest.
        const degree = (await picture.getByText(language === 'it' ? '♭III' : '♭3', { exact: true }).boundingBox())!;
        expect(degree.x).toBeGreaterThanOrEqual(place!.x);
        const root = (await picture.getByText(noteName(ROOT, language), { exact: true }).boundingBox())!;
        expect(degree.y + degree.height).toBeLessThanOrEqual(root.y);
        await page.getByRole('button', { name: tl('app.homeLabel') }).click();
        await expect(tile).toContainText(tl('voice.arpeggio.tile', { mode: tl('functional.mode.minor'), n: 2 }));
        await expectNotCovered(tile);
        await expectNoHorizontalOverflow(page);
      });
    }

    for (const language of LANGUAGES) {
      test(`${language}: the home shows whole whatever was done today, with its main action in view`, async ({ page, seed }) => {
        const tl = createT(language);
        const done = tl('voice.today.done');
        const panel = page.getByRole('tabpanel', { name: tl('pager.voice') });
        const button = (name: string) => panel.getByRole('button', { name, exact: true });
        const title = (name: string) => panel.getByRole('heading', { name, exact: true });
        const [warmUp, hold, arpeggios, start, again] = [tl('voice.warmUp'), tl('voice.hold.title'), tl('voice.arpeggio.title'), tl('start.begin'), tl('voice.again')];
        const arpeggioTile = `${arpeggios} ${tl('voice.arpeggio.tile', { mode: tl('functional.mode.major'), n: 1 })}`;
        const states: [VoicePart[], Locator[]][] = [
          [['hold', 'arpeggio'], [title(warmUp), button(start), button(`${hold} ${done}`), button(`${arpeggios} ${done}`)]],
          [['warmUp'], [title(warmUp), button(again), title(hold), panel.getByText(tl('voice.hold.task')), button(start), button(arpeggioTile)]],
          [['warmUp', 'hold'], [title(warmUp), button(again), title(arpeggios), panel.getByText(tl('voice.arpeggio.task')), button(start), button(`${hold} ${done}`)]],
          [[...VOICE_PARTS], [title(tl('voice.today.all')), button(again), button(`${hold} ${done}`), button(`${arpeggios} ${done}`)]],
        ];
        await seed({ settings: { ...TENOR.settings, language }, voice: TENOR.voice });
        await page.goto('/');
        for (const [parts, shown] of states) {
          await reloadWith(page, doneToday(...parts));
          await waitForAppFont(page);
          await page.getByRole('tab', { name: tl('pager.voice') }).click();
          // The other pages stay mounted: only this one is on screen.
          await expectFitsIn(panel, page, [...shown, panel.getByText(tl('voice.rest')), panel.getByRole('button', { name: templatePattern('voice.range', false, language) })]);
        }
      });
    }

    for (const language of LANGUAGES) {
      test(`${language}: the warm-up shows whole, from its card to its last step`, async ({ page, seed, voice }) => {
        const tl = createT(language);
        await seed({ settings: { ...TENOR.settings, language }, voice: TENOR.voice });
        await page.goto('/');
        await waitForAppFont(page);
        await page.getByRole('tab', { name: tl('pager.voice') }).click();
        const card = page.getByRole('region', { name: tl('voice.warmUp') });
        const button = (name: string) => page.getByRole('button', { name, exact: true });
        const says = (text: string) => page.getByRole('status').getByText(text, { exact: true });
        const title = (name: string) => page.getByRole('heading', { name, exact: true });
        const start = card.getByRole('button', { name: tl('start.begin'), exact: true });
        for (const part of [start, title(tl('voice.warmUp')), card.getByText(tl('voice.warmUp.minutes', { n: WARM_UP_MINUTES })), card.getByText(tl('voice.rest')), ...(await card.getByRole('listitem').all())]) {
          await expect(part).toBeInViewport({ ratio: 1 });
          await expectNotCovered(part);
        }
        // The names of the steps stay apart.
        const names = await Promise.all(WARM_UP_STEPS.map(({ id }) => card.getByText(tl(`voice.warmUp.${id}`), { exact: true }).boundingBox()));
        for (let i = 1; i < names.length; i++) expect(names[i]!.x - (names[i - 1]!.x + names[i - 1]!.width)).toBeGreaterThanOrEqual(4);
        await expectNoHorizontalOverflow(page);
        expect((await start.boundingBox())!.height).toBeGreaterThanOrEqual(44);

        await voice.deny();
        await start.click();
        await expectFits(page, button(tl('sing.retry')), button(tl('voice.warmUp.noMic')), page.getByText(tl('sing.micDenied')));
        await button(tl('voice.warmUp.noMic')).click();
        for (const [i, { id }] of WARM_UP_STEPS.entries()) {
          const marks = page.getByRole('img', { name: tl('voice.warmUp.progress', { n: i + 1, total: WARM_UP_STEPS.length }) });
          const skip = button(tl('sing.skip'));
          await expectFits(page, title(tl(`voice.warmUp.${id}`)), page.getByText(tl(`voice.warmUp.${id}.task`)), marks, skip, button(tl('voice.pause')));
          const [marksBox, skipBox] = [(await marks.boundingBox())!, (await skip.boundingBox())!];
          expect(marksBox.x + marksBox.width).toBeLessThanOrEqual(skipBox.x);
          if (height > width && (id === 'lips' || id === 'siren')) {
            // One line, so that the card under it stays where it was.
            const lines = await page.getByText(tl(`voice.warmUp.${id}.task`)).evaluate((el) => el.clientHeight / parseFloat(getComputedStyle(el).lineHeight));
            expect(Math.round(lines), `${id}: ${tl(`voice.warmUp.${id}.task`)}`).toBe(1);
          }
          if (id === 'lips') {
            const soft = says(tl('voice.warmUp.lips.soft'));
            await expect(soft).toBeVisible({ timeout: 10_000 });
            await expectFits(page, soft, says(tl('voice.turn')));
          }
          if (i === 0) {
            await button(tl('voice.pause')).click();
            await expectFits(page, button(tl('voice.resume')), button(tl('voice.warmUp.end')), says(tl('voice.paused')));
          }
          await skip.click();
        }
        await expect(start).toBeFocused();

        await start.click();
        await expectFits(page, says(tl('voice.breathe')), says(tl('voice.warmUp.micReady')));
        await button(tl('sing.skip')).click();
        await expect(says(tl('voice.takeTime'))).toBeVisible();
        await expectFits(page, says(tl('voice.takeTime')), says(tl('voice.closer')));
      });
    }

    for (const language of LANGUAGES) {
      test(`${language}: without microphone support the warm-up says so and goes on, its button on one line`, async ({ page, seed }) => {
        await page.addInitScript(() => {
          Object.defineProperty(Navigator.prototype, 'mediaDevices', { configurable: true, get: () => undefined });
        });
        const tl = createT(language);
        await seed({ settings: { ...TENOR.settings, language }, voice: TENOR.voice });
        await page.goto('/');
        await waitForAppFont(page);
        await page.getByRole('tab', { name: tl('pager.voice') }).click();
        await page.getByRole('region', { name: tl('voice.warmUp') }).getByRole('button', { name: tl('start.begin'), exact: true }).click();
        const goOn = page.getByRole('button', { name: tl('voice.warmUp.noMic'), exact: true });
        await expectFits(page, page.getByText(tl('sing.micUnsupported')), goOn);
        await expectOneLine(goOn);
        await goOn.click();
        await expect(page.getByRole('status').getByText(tl('voice.breathe'), { exact: true })).toBeVisible();
      });
    }

    // German has the longest words.
    test('Hold a note keeps its picture in place and its actions in view, from Ready to the ending', async ({ page, seed, voice }) => {
      // Three whole turns, heard and sung.
      test.slow();
      const tl = createT('de');
      await seed({ ...TENOR, settings: { ...TENOR.settings, language: 'de' } });
      await page.goto('/');
      await waitForAppFont(page);
      await page.getByRole('tab', { name: tl('pager.voice') }).click();
      await holdTile(page, tl('voice.hold.title')).click();
      const button = (name: string) => page.getByRole('button', { name, exact: true });
      const picture = page.getByRole('img', { name: templatePattern('voice.hold.notes', false, 'de') });
      const place = await picture.boundingBox();
      const turnMarks = (n: number) => page.getByRole('img', { name: tl('placement.voice.progress', { n, total: TURNS }) });
      const fits = (...parts: Locator[]) => expectFits(page, ...parts);
      const inPlace = async () => expect(await picture.boundingBox()).toEqual(place);

      await button(tl('start.begin')).click();
      await expect(announced(page)).toHaveText(tl('voice.listen'));
      await fits(turnMarks(1), button(tl('sing.skip')), button(tl('voice.pause')));
      const [marks, skip] = [(await turnMarks(1).boundingBox())!, (await button(tl('sing.skip')).boundingBox())!];
      expect(marks.x + marks.width).toBeLessThanOrEqual(skip.x);
      await inPlace();
      const pausePlace = await button(tl('voice.pause')).boundingBox();
      await button(tl('voice.pause')).click();
      await expect(announced(page)).toHaveText(tl('voice.paused'));
      await inPlace();
      await button(tl('voice.resume')).click();
      await expect(announced(page)).toHaveText(tl('voice.turn'), PHASE_TIMEOUT);
      expect(await button(tl('voice.pause')).boundingBox()).toEqual(pausePlace);
      await inPlace();
      // A semitone low, up to the goal.
      await voice.sing(midiToFrequency(NOTE - 1));
      await expect(announced(page)).toContainText(tl('voice.hold.low'), PHASE_TIMEOUT);
      await voice.silence();
      await fits(button(tl('sing.retry')), button(tl('sing.compareLabel')), button(tl('exercise.next')), announced(page));
      const inBand = await announced(page).evaluate((el) => el.getBoundingClientRect().height <= el.parentElement!.clientHeight);
      expect(inBand).toBe(true);
      await inPlace();

      await button(tl('exercise.next')).click();
      await expect(announced(page)).toHaveText(tl('sing.noVoice'), PHASE_TIMEOUT);
      await fits(button(tl('sing.retry')), page.getByText(tl('voice.closer')), button(tl('exercise.next')));
      await inPlace();

      // An octave lower: one line, under the numbers of the seconds and over the seconds held.
      await button(tl('exercise.next')).click();
      await expect(announced(page)).toHaveText(tl('voice.turn'), PHASE_TIMEOUT);
      await voice.sing(midiToFrequency(NOTE - 12));
      await expect(announced(page)).toContainText(tl('voice.hold.steady'), PHASE_TIMEOUT);
      await voice.silence();
      const octave = picture.getByText(tl('voice.octaveBelow'));
      await expect(octave).toBeInViewport({ ratio: 1 });
      const words = (await octave.boundingBox())!;
      expect(words.height).toBeLessThan(24);
      const number = (await picture.getByText(String(GOAL), { exact: true }).boundingBox())!;
      expect(words.y).toBeGreaterThanOrEqual(number.y + number.height);
      await inPlace();

      await button(tl('exercise.next')).click();
      await fits(button(tl('common.done')), button(tl('voice.again')), page.getByText(tl.plural('app.dayStreak', 1)), page.getByRole('heading', { name: tl('voice.finished') }));
    });

    // The languages with the widest buttons; a whole run in all of them takes minutes.
    for (const language of ['de', 'it', 'pt'] as const) {
      test(`${language}: Arpeggios shows whole, with its longest results and the way higher`, async ({ page, seed, voice }) => {
        test.slow();
        const tl = createT(language);
        await seed({ ...TENOR, settings: { ...TENOR.settings, language } });
        await page.goto('/');
        await waitForAppFont(page);
        await page.getByRole('tab', { name: tl('pager.voice') }).click();
        const tile = holdTile(page, tl('voice.arpeggio.title'));
        await expect(tile).toBeInViewport({ ratio: 1 });
        await expectNotCovered(tile);
        await tile.click();
        const button = (name: string) => page.getByRole('button', { name, exact: true });
        const picture = page.getByRole('img', { name: templatePattern('voice.arpeggio.notes', false, language) });
        const place = await picture.boundingBox();
        const inPlace = async () => expect(await picture.boundingBox()).toEqual(place);
        const turn = tl('voice.turn');
        const landed = tl('voice.arpeggio.landed');
        await expectFits(page, button(tl('start.begin')), page.getByText(tl('voice.arpeggio.task')));
        await button(tl('start.begin')).click();
        await expect(announced(page)).toHaveText(tl('voice.listen'));
        await expectFits(page, page.getByRole('img', { name: tl('voice.arpeggio.progress', { n: 1, total: TURNS }) }), button(tl('sing.skip')), button(tl('voice.pause')));

        // The lowest note a little low: the arrow has the least room.
        await singArpeggio(page, voice, ROOT, turn, [-70]);
        await expect(announced(page)).toContainText(tl('voice.arpeggio.lowAt', { n: 1, total: MAJOR.degrees.length }));
        await expectFits(page, button(tl('sing.retry')), button(tl('sing.compareLabel')), button(tl('exercise.next')), announced(page));
        await inPlace();
        await button(tl('sing.retry')).click();

        // An octave lower: the sentence is one line, clear of the notes and their names.
        await singArpeggio(page, voice, ROOT - 12, turn);
        await expect(announced(page)).toContainText(landed);
        const octave = picture.getByText(tl('voice.octaveBelow'));
        await expect(octave).toBeInViewport({ ratio: 1 });
        const box = (await octave.boundingBox())!;
        expect(box.height).toBeLessThan(24);
        const name = (await picture.getByText(noteName(ROOT, language), { exact: true }).boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(name.x + name.width);
        await expectFits(page, button(tl('exercise.next')), button(tl('voice.again')), announced(page));
        await inPlace();

        await button(tl('exercise.next')).click();
        await button(tl('sing.skip')).click();
        await singArpeggio(page, voice, ROOT + 1, turn);
        await expect(announced(page)).toHaveText(landed);
        await expectFits(page, page.getByText(tl('voice.arpeggio.ask')), page.getByText(tl('voice.arpeggio.easy')), button(tl('exercise.suggestionDismiss')), button(tl('voice.arpeggio.higher')), button(tl('common.done')));
        await expectOneLine(button(tl('exercise.suggestionDismiss')));
        await expectOneLine(button(tl('voice.arpeggio.higher')));
        await inPlace();
        await button(tl('exercise.suggestionDismiss')).click();
        await expectFits(page, button(tl('common.done')), button(tl('voice.again')), page.getByText(tl.plural('voice.arpeggio.done', 2)));
      });
    }
  });
}
