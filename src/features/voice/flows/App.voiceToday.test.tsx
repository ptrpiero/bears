import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { dayKey } from '../../../shared/logic/days';
import { dialog, headerButton, homePage, renderApp, swipeTo } from '../../../test/app';
import { en, t } from '../../../test/i18n';
import { FRAME_MS, mic } from '../../../test/mic';
import { seedSettings, seedVoice, TEST_NOW } from '../../../test/seed';
import { VOICE_RANGES } from '../../../core/music/logic/voices';
import { VOICE_PARTS, type DoneDays, type VoiceData, type VoicePart } from '../logic/data';
import { TURNS } from '../logic/flow';
import { WARM_UP_STEPS, warmUpPlan } from '../logic/warmUp';
import { loadVoice } from '../storage';

type User = ReturnType<typeof renderApp>['user'];
const TODAY = dayKey(TEST_NOW);
const YESTERDAY = '2026-06-14';
const HOLD = en['voice.hold.title'];
const ARPEGGIOS = en['voice.arpeggio.title'];
const WARM_UP = en['voice.warmUp'];
const DONE = en['voice.today.done'];
const HOLD_TILE = `${HOLD} ${en['voice.hold.tile']}`;
const ARPEGGIO_TILE = `${ARPEGGIOS} ${t('voice.arpeggio.tile', { mode: en['functional.mode.major'], n: 1 })}`;

const button = (name: string) => screen.getByRole('button', { name });
const page = () => within(homePage(en['pager.voice']));
const region = (name: string) => page().queryByRole('region', { name });
/** The buttons of the home, the range chip left out: what there is to do, in order. */
const ways = () => page().getAllByRole('button').map((el) => el.textContent?.trim()).filter((name) => !name?.includes('Change'));
/** The Start of the Voice home: Training has its own. */
const start = () => page().getByRole('button', { name: en['start.begin'] });
const flame = (n: number) => screen.queryByRole('img', { name: t.plural('app.dayStreak', n) });

const on = (day: string, ...parts: VoicePart[]): DoneDays => ({ warmUp: null, hold: null, arpeggio: null, ...Object.fromEntries(parts.map((part) => [part, day])) });

function openHome(data: Partial<VoiceData> = {}): User {
  seedSettings({ voices: ['T'], voiceSet: true });
  seedVoice({ rangeAnswered: true, ...data });
  const { user } = renderApp();
  swipeTo(1);
  return user;
}

/** The warm-up as on any day: the one main card, with its length and its Start. */
function everyday(): void {
  const card = within(region(WARM_UP)!);
  expect(card.getByRole('button', { name: en['start.begin'] })).toHaveAccessibleDescription(WARM_UP);
  expect(card.getAllByRole('listitem')).toHaveLength(WARM_UP_STEPS.length);
  expect(card.queryByText(DONE)).not.toBeInTheDocument();
}
/** The warm-up is done and `name` is next, with the only Start. */
function suggests(name: string, task: string): void {
  expect(within(region(WARM_UP)!).getByText(DONE)).toBeInTheDocument();
  expect(within(region(WARM_UP)!).getByRole('button', { name: en['voice.again'] })).toHaveAccessibleDescription(WARM_UP);
  const next = within(region(name)!);
  expect(next.getByText(en['voice.today.next'])).toBeInTheDocument();
  expect(next.getByText(task)).toBeInTheDocument();
  expect(next.getByRole('button', { name: en['start.begin'] })).toHaveAccessibleDescription(name);
  expect(page().getAllByRole('button', { name: en['start.begin'] })).toHaveLength(1);
}

describe('what the Voice home says was done today', () => {
  it('starts every day from the warm-up, with the exercises open', () => {
    openHome({ done: on(YESTERDAY, ...VOICE_PARTS) });
    everyday();
    expect(ways()).toEqual([en['start.begin'], HOLD_TILE, ARPEGGIO_TILE]);
  });

  it('after the warm-up suggests Hold a note, and keeps Arpeggios as a tile', () => {
    openHome({ done: on(TODAY, 'warmUp') });
    suggests(HOLD, en['voice.hold.task']);
    expect(ways()).toEqual([en['voice.again'], en['start.begin'], ARPEGGIO_TILE]);
  });

  it('then suggests Arpeggios', () => {
    openHome({ done: on(TODAY, 'warmUp', 'hold') });
    suggests(ARPEGGIOS, en['voice.arpeggio.task']);
    expect(ways()).toEqual([en['voice.again'], en['start.begin'], `${HOLD} ${DONE}`]);
  });

  it('skips Arpeggios already done when it suggests Hold a note', () => {
    openHome({ done: on(TODAY, 'warmUp', 'arpeggio') });
    suggests(HOLD, en['voice.hold.task']);
    expect(ways()).toEqual([en['voice.again'], en['start.begin'], `${ARPEGGIOS} ${DONE}`]);
  });

  it('an exercise done before the warm-up is ticked, and the warm-up stays the main card', () => {
    openHome({ done: on(TODAY, 'hold') });
    everyday();
    expect(ways()).toEqual([en['start.begin'], `${HOLD} ${DONE}`, ARPEGGIO_TILE]);
  });

  it('so are both', () => {
    openHome({ done: on(TODAY, 'hold', 'arpeggio') });
    everyday();
    expect(ways()).toEqual([en['start.begin'], `${HOLD} ${DONE}`, `${ARPEGGIOS} ${DONE}`]);
  });

  it('says when all is done, and everything can be done again', async () => {
    const user = openHome({ done: on(TODAY, ...VOICE_PARTS) });
    const card = within(region(en['voice.today.all'])!);
    expect(card.getAllByRole('listitem')).toHaveLength(WARM_UP_STEPS.length);
    expect(card.getByRole('button', { name: en['voice.again'] })).toHaveAccessibleDescription(WARM_UP);
    expect(ways()).toEqual([en['voice.again'], `${HOLD} ${DONE}`, `${ARPEGGIOS} ${DONE}`]);

    for (const [name, title] of [[`${HOLD} ${DONE}`, HOLD], [`${ARPEGGIOS} ${DONE}`, ARPEGGIOS], [en['voice.again'], en['voice.warmUp.breathe']]] as const) {
      await user.click(button(name));
      expect(screen.getByRole('heading', { name: title })).toHaveFocus();
      await user.click(button(en['app.homeLabel']));
      expect(button(name)).toHaveFocus();
    }
  });

  it.each([
    ['any day', []],
    ['the warm-up done', ['warmUp']],
    ['the exercises done', ['hold', 'arpeggio']],
    ['all done', VOICE_PARTS],
  ] as [string, VoicePart[]][])('reminds to rest a sore voice, once: %s', (_, parts) => {
    openHome({ done: on(TODAY, ...parts) });
    expect(page().getAllByText(en['voice.rest'])).toHaveLength(1);
  });
});

describe('a part is done once its ending is reached', () => {
  const plan = warmUpPlan(VOICE_RANGES.T);
  /** Lets the first step go by in silence, then skips the others. */
  async function finishWarmUp(user: User): Promise<void> {
    const breaths = plan[0]!.rounds.flat();
    for (const [i, cue] of breaths.entries()) {
      const { kind } = breaths[i + 1] ?? {};
      mic.advance(cue.ms);
      // Without the microphone there are no frames: the clock's own tick moves on.
      await vi.waitFor(() => (kind
        ? expect(screen.getAllByRole('status').map((el) => el.textContent)).toContain(en[kind === 'in' ? 'voice.breathe' : 'voice.breatheOut'])
        : screen.getByRole('heading', { name: en[`voice.warmUp.${plan[1]!.id}`] })));
    }
    for (let i = 1; i < plan.length; i++) await user.click(button(en['sing.skip']));
    expect(screen.getByRole('heading', { name: en['voice.warmUp.part'] })).toBeInTheDocument();
  }

  it('the warm-up also without the microphone, with no streak for it', async () => {
    mic.deny = true;
    const user = openHome();
    await user.click(start());
    await user.click(button(en['voice.warmUp.noMic']));
    mic.advance(FRAME_MS);
    await finishWarmUp(user);
    await user.click(button(en['common.done']));
    suggests(HOLD, en['voice.hold.task']);
    expect(button(en['voice.again'])).toHaveFocus();
    expect(loadVoice()).toMatchObject({ practiceDays: [], done: on(TODAY, 'warmUp') });
    expect(flame(1)).not.toBeInTheDocument();
  });

  it('an exercise also when no voice was heard; leaving midway does nothing', async () => {
    const user = openHome({ done: on(TODAY, 'warmUp') });
    await user.click(start());
    await user.click(button(en['start.begin']));
    await user.click(button(en['sing.skip']));
    await user.click(button(en['app.homeLabel']));
    suggests(HOLD, en['voice.hold.task']);

    for (const name of [HOLD, ARPEGGIOS]) {
      await user.click(start());
      expect(screen.getByRole('heading', { name })).toHaveFocus();
      await user.click(button(en['start.begin']));
      for (let turn = 0; turn < TURNS; turn++) await user.click(button(en['sing.skip']));
      await user.click(button(en['common.done']));
      expect(button(`${name} ${DONE}`)).toHaveFocus();
    }
    expect(region(en['voice.today.all'])).toBeInTheDocument();
    expect(loadVoice()).toMatchObject({ practiceDays: [], done: on(TODAY, ...VOICE_PARTS) });
    expect(flame(1)).not.toBeInTheDocument();
  });
});

describe('a new day', () => {
  it('brings the everyday home back at midnight, with the app left open', async () => {
    const night = new Date(TEST_NOW);
    night.setHours(23, 59, 59, 900);
    vi.setSystemTime(night);
    openHome({ done: on(TODAY, ...VOICE_PARTS) });
    expect(region(en['voice.today.all'])).toBeInTheDocument();
    vi.setSystemTime(new Date(night.getTime() + 2000));
    await waitFor(everyday, { timeout: 3000 });
    expect(ways()).toEqual([en['start.begin'], HOLD_TILE, ARPEGGIO_TILE]);
  });

  it('and when the app comes back to the front', () => {
    openHome({ done: on(TODAY, 'warmUp') });
    suggests(HOLD, en['voice.hold.task']);
    vi.setSystemTime(new Date(2026, 5, 16, 8));
    fireEvent.focus(window);
    everyday();
  });
});

describe('the reset in Statistics', () => {
  const resetButton = () => screen.queryByRole('button', { name: en['stats.reset'] });
  async function openStats(user: User): Promise<void> {
    swipeTo(0);
    await user.click(headerButton(en['stats.open']));
  }

  it('is there with Voice’s days alone, clears them and keeps the choices', async () => {
    const user = openHome({
      practiceDays: [YESTERDAY, TODAY], done: on(TODAY, 'warmUp', 'hold'), easyNote: 57,
      hold: { level: 7, successDays: [TODAY], stayedOn: YESTERDAY }, arpeggio: { level: 'minor', successDays: [TODAY], stayedOn: null },
    });
    expect(flame(2)).toBeInTheDocument();
    await openStats(user);
    await user.click(resetButton()!);
    await user.click(within(dialog(en['stats.resetConfirm'])).getByRole('button', { name: en['stats.resetAccept'] }));

    expect(resetButton()).not.toBeInTheDocument();
    expect(loadVoice()).toEqual({
      rangeAnswered: true, practiceDays: [], done: on(TODAY), easyNote: 57,
      hold: { level: 7, successDays: [], stayedOn: null }, arpeggio: { level: 'minor', successDays: [], stayedOn: null },
    });
    await user.click(within(dialog(en['stats.title'])).getByRole('button', { name: en['stats.close'] }));
    expect(flame(2)).not.toBeInTheDocument();
    swipeTo(1);
    everyday();
  });

  it('is not offered for choices alone', async () => {
    const user = openHome({ easyNote: 57 });
    await openStats(user);
    expect(resetButton()).not.toBeInTheDocument();
  });
});
