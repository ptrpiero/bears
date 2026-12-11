import type { Locator, Page } from '@playwright/test';
import { midiToFrequency } from '../../src/audio/midi';
import { chordSymbol, type DegreeId, type Mode } from '../../src/test/functional';
import { chordName, degreeName } from '../../src/test/i18n';
import { escapeRegExp, en, SING_MS, t, templatePattern } from '../helpers';
import { expect, type FakeVoice } from '../fixtures';
import { home } from './home';

/** Opens the Degrees page by its tab and waits until it is the selected one (the pager follows the scroll). */
export async function openDegrees(page: Page) {
  const h = home(page);
  await h.tab(en['pager.degrees']).click();
  await expect(h.tab(en['pager.degrees'])).toHaveAttribute('aria-selected', 'true');
  return {
    start: h.degrees.getByRole('button', { name: en['start.begin'] }),
    chip: (n: number) => h.degrees.getByRole('button', { name: t('level.n', { n }) }),
    /** The level chip while the custom degree set is the level ("Custom", #139). */
    customChip: h.degrees.getByRole('button', { name: en['level.custom'] }),
    /** The melody chip: "1 note" for single degrees, else "Melody n" (#142). */
    melodyChip: (n: number | null) => h.degrees.getByRole('button', { name: n === null ? t.plural('functional.melody.notes', 1, { n: 1 }) : t('functional.melody.n', { n }) }),
    /** The chip set to a chord level ("Chords n", #143). */
    chordChip: (n: number) => h.degrees.getByRole('button', { name: t('functional.chords.n', { n }) }),
    /** The Listen / Sing toggle's buttons. */
    practice: (key: 'practice.choose' | 'practice.sing') => h.degrees.getByRole('button', { name: en[key], exact: true }),
  };
}

/** A play button by its fixed label, also while it shows the playing state ("Note (playing)"). */
const playButton = (page: Page, label: string) => page.getByRole('button', { name: new RegExp(`^${escapeRegExp(label)}( |$)`) });

/** The Degrees exercise: play buttons, degree keys, feedback and Skip / Next. */
export function degreesExercise(page: Page) {
  // "Choose the degree" until the answer, "Listen to the degrees" after it.
  const row = page.getByRole('group', { name: new RegExp(`^(${escapeRegExp(en['functional.answers.group'])}|${escapeRegExp(en['functional.answers.compare'])})$`) });
  // The visible feedback line ("Not quite. It was 3 / You chose 5"), found by its text.
  const feedback = page.getByText(templatePattern('functional.was')).and(page.locator(':not([aria-live]):not(.sr-only)'));
  return {
    heading: page.getByRole('heading', { name: en['functional.question'] }),
    cadence: playButton(page, en['functional.cadence']),
    note: playButton(page, en['functional.note']),
    /** The Melody play button of a melody round ("Melody", "Melody (playing)"), not the melody replay after the answer. */
    melody: page.getByRole('button', {
      name: new RegExp(`^(${escapeRegExp(en['functional.melody'])}|${escapeRegExp(t('exercise.playing', { label: en['functional.melody'] }))})$`),
    }),
    /** The melody replay of the feedback card ("Melody 5, 4, 3", also while it plays). */
    melodyReplay: page.getByRole('button', {
      name: new RegExp(`^${escapeRegExp(en['functional.melody.replay'].split('{degrees}')[0] ?? '')}(?!${escapeRegExp(t('exercise.playing', { label: '' }).trim())})`),
    }),
    /** The answer strip of a melody round, its slots and its Undo button. */
    strip: page.getByRole('list', { name: en['functional.melody.strip'] }),
    slots: page.getByRole('list', { name: en['functional.melody.strip'] }).getByRole('listitem'),
    undo: page.getByRole('button', { name: en['functional.undo'] }),
    /** A play button while its part sounds. */
    playing: (label: string) => page.getByRole('button', { name: t('exercise.playing', { label }) }),
    row,
    keys: row.getByRole('button'),
    /** The key of a degree ("Degree 5", plus the correct / your-answer suffix after the answer). */
    key: (degree: string) => row.getByRole('button', { name: new RegExp(`^${escapeRegExp(degreeName(degree))}(?!\\d)`) }),
    /** The Chord play button of a chord round ("Chord", "Chord (playing)", #143). */
    chord: page.getByRole('button', {
      name: new RegExp(`^(${escapeRegExp(en['functional.chord'])}|${escapeRegExp(t('exercise.playing', { label: en['functional.chord'] }))})$`),
    }),
    /** The chord row's group: "Choose the chord" until the answer, "Listen to the chords" after it. */
    chordRow: page.getByRole('group', { name: new RegExp(`^(${escapeRegExp(en['functional.chord.group'])}|${escapeRegExp(en['functional.chord.compare'])})$`) }),
    /** The key of a chord by its root ("Chord 2, minor", plus the correct / your-answer suffix after the answer). */
    chordKey: (mode: 'major' | 'minor', root: string) => page.getByRole('button', { name: new RegExp(`^${escapeRegExp(chordName(mode, root))}`) }),
    /** The resolution replay in the feedback card ("Resolution 4, 3, 2, 1"). */
    resolution: page.getByRole('button', { name: templatePattern('functional.resolution', true) }),
    skip: page.getByRole('button', { name: en['exercise.skip'] }),
    next: page.getByRole('button', { name: en['exercise.next'] }),
    home: page.getByRole('button', { name: en['exercise.home'], exact: true }),
    feedback,

    /**
     * Starts recording the degrees whose key lights up as sounding (`aria-current`), in order: `read()` gives them so
     * far, `clear()` starts over. `group`: the chord row in a chord round. A `MutationObserver` in the page sees every change, however short the step.
     */
    async recordLit(group: Locator = row) {
      const lit = await group.evaluateHandle((group) => {
        const seen: string[] = [];
        new MutationObserver((records) => {
          for (const { target } of records) {
            if (target instanceof HTMLElement && target.getAttribute('aria-current') === 'true') seen.push(target.textContent ?? '');
          }
        }).observe(group, { subtree: true, attributeFilter: ['aria-current'] });
        return seen;
      });
      return {
        read: () => lit.evaluate((seen) => [...seen]),
        clear: () => lit.evaluate((seen) => void seen.splice(0)),
      };
    },
    /** The keys lit as sounding now. */
    lit: row.locator('[aria-current="true"]'),

    /** The degrees of a melody, read from the feedback once answered ("It was 5 4 3", ids as `b3` / `#4`). */
    async melodyAnswer(): Promise<string[]> {
      await expect(feedback).toBeVisible();
      const was = new RegExp(escapeRegExp(en['functional.was']).replace(escapeRegExp('{degree}'), '([♭♯]?\\d(?: [♭♯]?\\d)+)'));
      const degrees = was.exec((await feedback.textContent()) ?? '')?.[1];
      if (!degrees) throw new Error(`No melody in the feedback: ${await feedback.textContent()}`);
      return degrees.split(' ').map((d) => d.replace('♭', 'b').replace('♯', '#'));
    },
    /** The chord asked, read from the feedback once answered: its Roman numeral ("It was ii", "It was V6"). */
    /** The root of the chord asked, among `roots`, read from the feedback once answered ("It was ii.", "It was V6."). */
    async chordAnswer(mode: Mode, roots: readonly DegreeId[]): Promise<DegreeId> {
      await expect(feedback).toBeVisible();
      const text = (await feedback.textContent()) ?? '';
      const root = roots.find((r) => [false, true].some((inverted) => text.includes(t('functional.was', { degree: chordSymbol(mode, r, inverted) }))));
      if (!root) throw new Error(`No chord in the feedback: ${text}`);
      return root;
    },
    /** The degree asked, read from the feedback once answered ("It was 3", "It was ♭3" for the id `b3`, "It was ♯4" for `#4`). */
    async answer(): Promise<string> {
      await expect(feedback).toBeVisible();
      // One digit, with the flat or sharp sign of an altered degree before it.
      const was = new RegExp(escapeRegExp(en['functional.was']).replace(escapeRegExp('{degree}'), '([♭♯]?\\d)'));
      const degree = was.exec((await feedback.textContent()) ?? '')?.[1];
      if (!degree) throw new Error(`No degree in the feedback: ${await feedback.textContent()}`);
      return degree.replace('♭', 'b').replace('♯', '#');
    },
  };
}

/** The Degrees sing exercise: record with the fake voice, read the outcome. */
export function degreesSing(page: Page, voice: FakeVoice) {
  const record = page.getByRole('button', { name: en['sing.record'], exact: true });
  const stop = page.getByRole('button', { name: en['sing.stop'], exact: true });
  const gauge = page.getByRole('img', { name: templatePattern('sing.centsLabel') });
  const noVoice = page.getByText(en['sing.noVoice'], { exact: true }).and(page.locator(':not([aria-live])'));
  return {
    heading: page.getByRole('heading', { name: templatePattern('functional.sing') }),
    cadence: page.getByRole('button', { name: new RegExp(`^${escapeRegExp(en['functional.cadence'])}( |$)`) }),
    record,
    stop,
    gauge,
    next: page.getByRole('button', { name: en['exercise.next'] }),
    home: page.getByRole('button', { name: en['exercise.home'], exact: true }),
    resolution: page.getByRole('button', { name: templatePattern('functional.resolution', true) }),
    /** The resolution while it sounds ("Resolution 5, 6, 7, 1 (playing)"). */
    resolutionPlaying: page.getByRole('button', {
      name: new RegExp(
        escapeRegExp(en['exercise.playing']).replace(escapeRegExp('{label}'), escapeRegExp(en['functional.resolution']).replace(escapeRegExp('{path}'), '.+')),
      ),
    }),
    /** The tonic drone hint, also while it sounds ("Tonic drone (playing)"). */
    drone: page.getByRole('button', { name: new RegExp(`^${escapeRegExp(en['functional.drone'])}( |$)`) }),
    dronePlaying: page.getByRole('button', { name: t('exercise.playing', { label: en['functional.drone'] }) }),
    /** The level offer's accept button ("Go to level 2"). */
    acceptLevel: (n: number) => page.getByRole('button', { name: t('exercise.suggestionAccept', { n }) }),
    holdRing: page.getByRole('progressbar', { name: en['sing.noteHeld'] }),
    stars: (n: number, earned = false) => page.getByRole('img', { name: t.plural(earned ? 'sing.starsEarned' : 'sing.stars', n) }),
    /** Visible result title (the same text is also in a polite live region). */
    result: (key: 'sing.hit' | 'sing.close' | 'sing.miss') => page.getByText(en[key], { exact: true }).and(page.locator(':not([aria-live])')),

    /** One attempt: tap record, hold `midi` for SING_MS of real audio, then silence until the outcome shows. */
    async attempt(midi: number): Promise<void> {
      await record.click();
      await expect(stop).toBeVisible();
      await voice.sing(midiToFrequency(midi));
      await page.waitForTimeout(SING_MS);
      await voice.silence();
      await expect(gauge.or(noVoice)).toBeVisible();
    },

    /** The target, read from the last attempt's error: the note sung, moved by the error it shows, in that octave. */
    async target(sung: number): Promise<number> {
      const label = (await gauge.getAttribute('aria-label')) ?? '';
      const value = templatePattern('sing.centsLabel').exec(label)?.[1];
      if (!value) throw new Error(`No error in the gauge: ${label}`);
      // "+50", "−50" (a minus sign), "±0".
      const cents = Number(value.replace('−', '-').replace('±', ''));
      return Math.round(sung - cents / 100);
    },
  };
}
