import type { Locator, Page } from '@playwright/test';
import { chordSymbol, type DegreeId, type Mode } from '../../src/test/functional';
import { chordName, degreeName } from '../../src/test/i18n';
import { escapeRegExp, en, singStableNote, t, templatePattern } from '../helpers';
import { expect, type FakeVoice } from '../fixtures';
import { home } from './home';

/** Selects Degrees within Training. */
export async function openDegrees(page: Page) {
  const h = home(page);
  await h.degreesChoice.locator('..').click();
  await expect(h.degreesChoice).toBeChecked();
  return {
    start: h.degrees.getByRole('button', { name: en['start.begin'] }),
    /** The setup chip when it says a level, Custom, a melody level (null: single notes) or a chord level. */
    chip: (n: number) => h.setupChip(t('level.n', { n })),
    customChip: h.setupChip(en['level.custom']),
    melodyChip: (n: number | null) => h.setupChip(n === null ? en['functional.kind.single'] : t('functional.melody.n', { n })),
    chordChip: (n: number) => h.setupChip(t('functional.chords.n', { n })),
    setup: h.setup,
    setupList: h.setupList,
    closeSetup: h.closeSetup,
    /** Chooses the kind of exercise in the open setup sheet; melody and chords then show their levels there. */
    pickKind: (kind: 'single' | 'melody' | 'chord') => h.setupList(en['functional.kind']).getByText(en[`functional.kind.${kind}`], { exact: true }).click(),
    practice: h.practice,
  };
}

/** A play button by its fixed label, also with what it plays ("Hear the key: Key of C major") and while it plays ("Hear the note (playing)"). */
const playButton = (page: Page, label: string) => page.getByRole('button', { name: new RegExp(`^${escapeRegExp(label)}(:| |$)`) });

/** The way home after an answer: "Hear 5 return home", "Hear home" for 1, "Hear chord 2, minor return home". `playing`: only while it sounds. */
function resolutionButton(page: Page, playing = false) {
  const labels = [
    escapeRegExp(en['functional.resolution']).replace(escapeRegExp('{degree}'), '.+'),
    escapeRegExp(en['functional.resolution.home']),
    escapeRegExp(en['functional.chord.resolution']).replace(escapeRegExp('{chord}'), '.+'),
  ].join('|');
  const sounding = escapeRegExp(t('exercise.playing', { label: '' }));
  return page.getByRole('button', { name: new RegExp(`^(${labels})${playing ? sounding : `(${sounding})?`}$`) });
}

/** The Degrees exercise: play buttons, degree keys, feedback and Skip / Next. */
export function degreesExercise(page: Page) {
  // "Choose the degree" until the answer, "Listen to the degrees" after it.
  const row = page.getByRole('group', { name: new RegExp(`^(${escapeRegExp(en['functional.answers.group'])}|${escapeRegExp(en['functional.answers.compare'])})$`) });
  // The outcome ("Almost! It was 3. You chose 5."), announced as one.
  const feedback = page.locator('[aria-live="polite"][aria-atomic="true"]').filter({ hasText: templatePattern('functional.was') });
  return {
    heading: page.getByRole('heading', { name: en['functional.question'] }),
    cadence: playButton(page, en['functional.cadence']),
    note: playButton(page, en['functional.note']),
    /** Plays the melody: the big button of the question and, once answered, the replay that lights its keys. Also while it plays. */
    melody: page.getByRole('button', {
      name: new RegExp(`^(${escapeRegExp(en['functional.melody'])}|${escapeRegExp(t('exercise.playing', { label: en['functional.melody'] }))})$`),
    }),
    /** The answer strip of a melody round, its slots and its Undo button. */
    strip: page.getByRole('list', { name: en['functional.melody.strip'] }),
    slots: page.getByRole('list', { name: en['functional.melody.strip'] }).getByRole('listitem'),
    undo: page.getByRole('button', { name: en['functional.undo'] }),
    /** A play button while its part sounds. */
    playing: (label: string) => page.getByRole('button', { name: new RegExp(`^${escapeRegExp(label)}(:.*)?${escapeRegExp(t('exercise.playing', { label: '' }))}$`) }),
    row,
    keys: row.getByRole('button'),
    /** What the keys show, without the words under them ("home", "you", "it was"). */
    numerals: row.getByRole('button').locator('> span:first-child'),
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
    resolution: resolutionButton(page),
    skip: page.getByRole('button', { name: en['exercise.skip'] }),
    next: page.getByRole('button', { name: en['exercise.next'] }),
    home: page.getByRole('button', { name: en['app.homeLabel'], exact: true }),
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
            if (target instanceof HTMLElement && target.getAttribute('aria-current') === 'true') seen.push(target.firstElementChild?.textContent ?? '');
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

    /** The degrees of a melody, read from what the feedback says once answered ("It was 5, 4, flat 3.", ids as `b3` / `#4`). */
    async melodyAnswer(): Promise<string[]> {
      await expect(feedback).toBeVisible();
      const was = new RegExp(escapeRegExp(en['functional.melody.was']).replace(escapeRegExp('{degrees}'), '((?:\\w+ )?\\d(?:, (?:\\w+ )?\\d)+)'));
      const degrees = was.exec((await feedback.textContent()) ?? '')?.[1];
      if (!degrees) throw new Error(`No melody in the feedback: ${await feedback.textContent()}`);
      return degrees.split(', ').map((d) => d.replace(/^flat /, 'b').replace(/^sharp /, '#'));
    },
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
  const holdRing = page.getByRole('progressbar', { name: en['sing.noteHeld'] });
  return {
    heading: page.getByRole('heading', { name: templatePattern('functional.sing') }),
    cadence: playButton(page, en['functional.cadence']),
    record,
    stop,
    gauge,
    next: page.getByRole('button', { name: en['exercise.next'] }),
    home: page.getByRole('button', { name: en['app.homeLabel'], exact: true }),
    resolution: resolutionButton(page),
    resolutionPlaying: resolutionButton(page, true),
    /** The tonic drone hint, also while it sounds ("Tonic drone (playing)"). */
    drone: page.getByRole('button', { name: new RegExp(`^${escapeRegExp(en['functional.drone'])}( |$)`) }),
    dronePlaying: page.getByRole('button', { name: t('exercise.playing', { label: en['functional.drone'] }) }),
    /** The level offer's accept button ("Go to level 2"). */
    acceptLevel: (n: number) => page.getByRole('button', { name: t('exercise.suggestionAccept', { n }) }),
    holdRing,
    stars: (n: number, earned = false) => page.getByRole('img', { name: t.plural(earned ? 'sing.starsEarned' : 'sing.stars', n) }),
    /** Visible result title (the same text is also in a polite live region). */
    result: (key: 'sing.hit' | 'sing.close' | 'sing.miss') => page.getByText(en[key], { exact: true }).and(page.locator(':not([aria-live])')),

    /** One attempt: tap record and sing a note through the real capture pipeline. */
    async attempt(midi: number): Promise<void> {
      await record.click();
      await expect(stop).toBeVisible();
      await singStableNote(voice, midi, holdRing, gauge);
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
