import { act, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VOICE_RANGES } from '../../../core/music/logic/voices';
import type { Settings } from '../../../core/settings/logic/settings';
import { micMessage } from '../../../core/singing/logic/mic';
import { midiToFrequency } from '../../../shared/audio/midi';
import { dayKey } from '../../../shared/logic/days';
import { homePage } from '../../../test/app';
import { engine } from '../../../test/audio';
import { en, spokenNoteName, t } from '../../../test/i18n';
import { FRAME_MS, mic } from '../../../test/mic';
import { TEST_NOW } from '../../../test/seed';
import { button, loseFrames, noButton, openVoicePage, settle, type User } from '../../../test/voice';
import { glideNote, type Glide } from '../logic/glide';
import { startNote, safeRange } from '../logic/notes';
import { QUIET_HINT_MS, warmUpPlan, warmUpSteps, type Cue, type Step, type StepId } from '../logic/warmUp';
import { loadVoice } from '../storage';

const START_NOTE = startNote(VOICE_RANGES.T, 0);
const [BREATHE, HUM, LIPS, SIREN, SCALE] = warmUpPlan(warmUpSteps(true), VOICE_RANGES.T);
const cuesOf = (step: Step | undefined): Cue[] => step!.cycles.flat();

/** The steps on show, in order: those of the default build, until `showGlides`. */
let shown: readonly StepId[];
beforeEach(() => {
  shown = ['breathe', 'hum', 'scale'];
});
/** A build with the lip trill and the siren. */
function showGlides(): void {
  shown = ['breathe', 'hum', 'lips', 'siren', 'scale'];
  vi.stubEnv('VITE_VOICE_GLIDES', 'on');
}

const card = () => within(homePage(en['pager.voice'])).getByRole('region', { name: en['voice.warmUp'] });
const start = () => within(card()).getByRole('button', { name: en['start.begin'] });
/** What Start becomes once the warm-up is done. */
const again = () => within(card()).getByRole('button', { name: en['voice.again'] });
const heading = (name: string) => screen.getByRole('heading', { name });
const said = (text: string) => expect(screen.getAllByRole('status').some((region) => region.textContent === text), text).toBe(true);
const notSaid = (text: string) => expect(screen.queryAllByRole('status').some((region) => region.textContent === text), text).toBe(false);
/** The step on screen: its title and its place among the marks. */
function onStep(id: StepId): void {
  heading(en[`voice.warmUp.${id}`]);
  expect(screen.getByRole('img', { name: t('voice.warmUp.progress', { n: shown.indexOf(id) + 1, total: shown.length }) })).toBeInTheDocument();
}
/** The notes the app played last. */
const played = () => engine.playSchedule.mock.lastCall![0].map(({ midi }) => midi);
/** The app slid along `glide`, and shows it. */
function slides(glide: Glide): void {
  said(en['voice.listen']);
  expect(engine.playSchedule.mock.lastCall![0]).toEqual([glideNote(glide)]);
  const { low, high } = glide;
  expect(screen.getByRole('img', { name: new RegExp(t('voice.warmUp.glide', { low: spokenNoteName(low), high: spokenNoteName(high) })) })).toBeInTheDocument();
}
/** The voice line: a glide is a path too, but drawn twice, an edge and a fill. */
function lineDrawn(): boolean {
  const drawn = [...document.querySelectorAll('[role="img"] path')].flatMap((path) => path.getAttribute('d') || []);
  return drawn.some((d) => drawn.indexOf(d) === drawn.lastIndexOf(d));
}

/** A tap that starts a cue: the first frame comes a moment later. */
async function tap(user: User, target: HTMLElement): Promise<void> {
  await user.click(target);
  await settle();
  mic.advance(FRAME_MS);
}
async function startWarmUp(settings: Partial<Settings> = {}): Promise<User> {
  const user = openVoicePage({}, settings);
  await tap(user, start());
  return user;
}
/** From the first step to `id`, by Skip. */
async function skipTo(user: User, id: StepId): Promise<void> {
  for (let i = 0; i < shown.indexOf(id); i++) await tap(user, button(en['sing.skip']));
  onStep(id);
}
/** Lets cues go by, singing `midi` in the player's turns (null: silence). The schedule of a sound is a promise. */
async function pass(cues: readonly Cue[], midi: number | null = null): Promise<void> {
  for (const cue of cues) {
    mic.hold(cue.kind === 'sing' && midi !== null ? midiToFrequency(midi) : null, cue.ms - FRAME_MS);
    await settle();
  }
}

describe('the warm-up on the Voice home', () => {
  const steps = () => within(card()).getAllByRole('listitem').map((item) => item.textContent);

  it('is the main card, with its length and its steps in order', () => {
    openVoicePage();
    expect(within(card()).getByText(t('voice.warmUp.minutes', { n: 2 }))).toBeInTheDocument();
    expect(steps()).toEqual([en['voice.warmUp.breathe'], en['voice.warmUp.hum'], en['voice.warmUp.scale']]);
    expect(within(card()).getByText(en['voice.rest'])).toBeInTheDocument();
    expect(start()).toHaveAccessibleDescription(en['voice.warmUp']);
  });

  it('has the lip trill and the siren too with the glides on, and lasts longer', () => {
    showGlides();
    openVoicePage();
    expect(within(card()).getByText(t('voice.warmUp.minutes', { n: 4 }))).toBeInTheDocument();
    expect(steps()).toEqual(shown.map((id) => en[`voice.warmUp.${id}`]));
  });

  it.each(['', 'off', 'true', 'ON'])('leaves them out when the variable is "%s"', (value) => {
    vi.stubEnv('VITE_VOICE_GLIDES', value);
    openVoicePage();
    expect(steps()).toHaveLength(3);
  });

  it('asks the range first when it is unanswered, then the microphone, with the clock stopped until the answer', async () => {
    mic.defer = true;
    const user = openVoicePage({ rangeAnswered: false }, { voices: ['S'] });
    await user.click(start());
    expect(heading(en['onboarding.voice'])).toBeInTheDocument();
    expect(mic.starts).toBe(0);
    await user.click(button(en['onboarding.next']));

    expect(heading(en['voice.warmUp.breathe'])).toHaveFocus();
    expect(screen.getByText(en['sing.micRequesting'])).toBeInTheDocument();
    expect(mic.starts).toBe(1);
    noButton(en['voice.pause']);
    mic.advance(60_000);
    await settle();
    notSaid(en['voice.breathe']);
    await mic.grant();
    said(en['voice.breathe']);
    onStep('breathe');
  });
});

describe('a warm-up', () => {
  it('runs from Breathe to Scale by itself, counts for the streak and leads to Hold a note', async () => {
    const user = await startWarmUp();
    onStep('breathe');
    expect(engine.playSchedule).not.toHaveBeenCalled();
    for (let breath = 0; breath < 3; breath++) {
      said(en['voice.breathe']);
      said(en['voice.warmUp.micReady']);
      // The voice is ignored here.
      mic.hold(midiToFrequency(START_NOTE), 4000 - FRAME_MS);
      said(en['voice.breatheOut']);
      mic.hold(null, 6000 - FRAME_MS);
    }

    onStep('hum');
    said(en['voice.turn']);
    expect(screen.getByText(en['voice.warmUp.hum.task'])).toBeInTheDocument();
    mic.hold(midiToFrequency(47), 1000);
    expect(lineDrawn()).toBe(true);
    await pass([{ ...cuesOf(HUM)[0]!, ms: cuesOf(HUM)[0]!.ms - 1000 - FRAME_MS }], 47);
    for (let up = 0; up < 4; up++) {
      said(en['voice.listen']);
      expect(played()).toEqual([START_NOTE + up]);
      expect(screen.getByText(en['voice.warmUp.hum.note'])).toBeInTheDocument();
      expect(screen.getByRole('img', { name: new RegExp(t('voice.warmUp.hum.picture', { note: spokenNoteName(START_NOTE + up) })) })).toBeInTheDocument();
      expect(lineDrawn()).toBe(false);
      await pass([cuesOf(HUM)[1]!]);
      said(en['voice.turn']);
      await pass([cuesOf(HUM)[2]!], START_NOTE + up);
    }

    for (const up of [0, 1, 2, 1, 0]) {
      onStep('scale');
      said(en['voice.listen']);
      expect(played()).toEqual([0, 2, 4, 5, 7, 5, 4, 2, 0].map((semitones) => START_NOTE + up + semitones));
      await pass([cuesOf(SCALE)[0]!]);
      said(en['voice.turn']);
      await pass([cuesOf(SCALE)[1]!], START_NOTE + up);
    }

    expect(heading(en['voice.warmUp.done'])).toHaveFocus();
    expect(screen.getByText(t('voice.warmUp.all', { n: 3, min: 2 }))).toBeInTheDocument();
    expect(screen.getByText(t.plural('app.dayStreak', 1))).toBeInTheDocument();
    expect(loadVoice().practiceDays).toEqual([dayKey(TEST_NOW)]);
    expect(mic.listening.size).toBe(0);
    await user.click(button(en['voice.hold.title']));
    expect(heading(en['voice.hold.title'])).toHaveFocus();
    expect(button(en['start.begin'])).toBeInTheDocument();
    // Two minutes of frames.
  }, 30_000);

  it('with steps skipped, says how many were done; Done goes back to its card', async () => {
    const user = await startWarmUp();
    await tap(user, button(en['sing.skip']));
    onStep('hum');
    await pass(cuesOf(HUM), START_NOTE);
    onStep('scale');
    await tap(user, button(en['sing.skip']));
    expect(heading(en['voice.warmUp.part'])).toHaveFocus();
    expect(screen.getByText(t('voice.warmUp.some', { n: 1, total: shown.length }))).toBeInTheDocument();
    expect(screen.getByText(t.plural('app.dayStreak', 1))).toBeInTheDocument();
    expect(button(en['voice.hold.title'])).toBeInTheDocument();
    await user.click(button(en['common.done']));
    expect(again()).toHaveFocus();
  });

  it('goes home without an ending when every step is skipped', async () => {
    const user = await startWarmUp();
    for (let i = 0; i < shown.length; i++) await tap(user, button(en['sing.skip']));
    expect(start()).toHaveFocus();
    expect(loadVoice().practiceDays).toEqual([]);
    expect(mic.listening.size).toBe(0);
  });

  it('in silence, says to take one’s time and hold the phone closer, and ends without a streak', async () => {
    const user = await startWarmUp();
    await tap(user, button(en['sing.skip']));
    mic.hold(null, QUIET_HINT_MS);
    said(en['voice.takeTime']);
    said(en['voice.closer']);
    mic.hold(midiToFrequency(START_NOTE), 100);
    said(en['voice.takeTime']);
    await pass([{ ...cuesOf(HUM)[0]!, ms: cuesOf(HUM)[0]!.ms - QUIET_HINT_MS - 100 - 2 * FRAME_MS }, ...cuesOf(HUM).slice(1)]);
    onStep('scale');
    await pass(cuesOf(SCALE));

    expect(heading(en['voice.warmUp.part'])).toHaveFocus();
    expect(screen.getByText(t('voice.warmUp.some', { n: shown.length - 1, total: shown.length }))).toBeInTheDocument();
    expect(screen.queryByText(t.plural('app.dayStreak', 0))).not.toBeInTheDocument();
    noButton(en['voice.hold.title']);
    expect(loadVoice().practiceDays).toEqual([]);
    await user.click(button(en['common.done']));
    expect(again()).toHaveFocus();
  });

  it('outlines the note of the scale the voice is on', async () => {
    const user = await startWarmUp();
    await skipTo(user, 'scale');
    const outlined = () => [...document.querySelectorAll('[role="img"] [data-current]')].map((note) => [...note.parentElement!.children].indexOf(note));
    await pass([cuesOf(SCALE)[0]!]);
    said(en['voice.turn']);
    expect(outlined()).toEqual([]);
    mic.hold(midiToFrequency(START_NOTE), 600);
    expect(outlined()).toEqual([0]);
    mic.hold(midiToFrequency(START_NOTE + 2), 600);
    expect(outlined()).toEqual([1]);
  });

  it('sings the scale at one height in a narrow range', async () => {
    const user = await startWarmUp({ measuredRange: { low: 50, high: 57 } });
    await skipTo(user, 'scale');
    engine.playSchedule.mockClear();
    await pass(cuesOf(SCALE));
    expect(engine.playSchedule.mock.calls.map(([notes]) => notes[0]!.midi)).toEqual([50, 50, 50, 50]);
  });
});

describe('a warm-up with the glides', () => {
  beforeEach(showGlides);

  it('goes from Hum to the lip trill, the siren and the scale by itself, and its ending counts them', async () => {
    const user = await startWarmUp();
    await pass(cuesOf(BREATHE));
    await tap(user, button(en['sing.skip']));

    for (const up of [0, 1, 2, 3, 4]) {
      onStep('lips');
      slides({ low: START_NOTE + up, high: START_NOTE + up + 7, ms: 4000 });
      notSaid(en['voice.warmUp.lips.soft']);
      await pass([cuesOf(LIPS)[0]!]);
      said(en['voice.turn']);
      said(en['voice.warmUp.lips.soft']);
      await pass([cuesOf(LIPS)[1]!], START_NOTE + up);
    }

    const whole = safeRange(VOICE_RANGES.T);
    for (const [low, high] of [[START_NOTE, START_NOTE + 7], [START_NOTE, START_NOTE + 7], [whole.low, whole.high]] as const) {
      onStep('siren');
      slides({ low, high, ms: 8000 });
      await pass([cuesOf(SIREN)[0]!]);
      said(en['voice.turn']);
      mic.hold(midiToFrequency(low), 4000);
      notSaid(en['voice.warmUp.smooth']);
      expect(lineDrawn()).toBe(true);
      await pass([{ ...cuesOf(SIREN)[1]!, ms: 4000 - FRAME_MS }], low);
      said(en['voice.warmUp.smooth']);
      expect(lineDrawn(), 'the voice stays while resting').toBe(true);
      await pass([cuesOf(SIREN)[2]!]);
      notSaid(en['voice.warmUp.smooth']);
    }

    onStep('scale');
    await pass(cuesOf(SCALE), START_NOTE);
    expect(heading(en['voice.warmUp.part'])).toHaveFocus();
    expect(screen.getByText(t('voice.warmUp.some', { n: 4, total: 5 }))).toBeInTheDocument();
    // Three minutes of frames.
  }, 30_000);

  it('done whole, says its five steps and its four minutes', async () => {
    await startWarmUp();
    for (const step of [BREATHE, HUM, LIPS, SIREN, SCALE]) await pass(cuesOf(step));
    expect(heading(en['voice.warmUp.done'])).toHaveFocus();
    expect(screen.getByText(t('voice.warmUp.all', { n: 5, min: 4 }))).toBeInTheDocument();
    // Four minutes of frames.
  }, 30_000);

  it('never asks a lip trill it does not hear for more, nor lets it change the ending', async () => {
    const user = await startWarmUp();
    await tap(user, button(en['sing.skip']));
    await pass(cuesOf(HUM), START_NOTE);
    onStep('lips');
    for (const [i, cue] of cuesOf(LIPS).entries()) {
      if (cue.kind === 'listen') {
        await pass([cue]);
        continue;
      }
      mic.hold(null, cue.ms - 2 * FRAME_MS);
      said(en['voice.turn']);
      said(en['voice.warmUp.lips.soft']);
      notSaid(en['voice.takeTime']);
      notSaid(en['voice.closer']);
      // The dot goes on without a voice: it has nearly come back down.
      const dot = [...document.querySelectorAll<HTMLElement>('[role="img"] span')].find((el) => el.style.animationDuration)!;
      expect(dot.style.left).toBe('75%');
      expect(lineDrawn()).toBe(false);
      mic.hold(null, 0);
      await settle();
      if (i < cuesOf(LIPS).length - 1) onStep('lips');
    }
    onStep('siren');
    await tap(user, button(en['sing.skip']));
    await tap(user, button(en['sing.skip']));
    expect(screen.getByText(t('voice.warmUp.some', { n: 2, total: shown.length }))).toBeInTheDocument();
    expect(screen.getByText(t.plural('app.dayStreak', 1))).toBeInTheDocument();
    expect(button(en['voice.hold.title'])).toBeInTheDocument();
  });

  it('rests after a siren it did not hear with no praise, and offers help while it waits', async () => {
    const user = await startWarmUp();
    await skipTo(user, 'siren');
    await pass([cuesOf(SIREN)[0]!]);
    mic.hold(null, QUIET_HINT_MS);
    said(en['voice.takeTime']);
    said(en['voice.closer']);
    await pass([{ ...cuesOf(SIREN)[1]!, ms: 8000 - QUIET_HINT_MS - FRAME_MS }]);
    notSaid(en['voice.warmUp.smooth']);
    notSaid(en['voice.closer']);
    said(en['voice.warmUp.breathe']);
    await pass([cuesOf(SIREN)[2]!]);
    said(en['voice.listen']);
  });

  it('cuts the slide when it is paused, skipped or left', async () => {
    const user = await startWarmUp();
    await skipTo(user, 'lips');
    engine.stopAll.mockClear();
    await user.click(button(en['voice.pause']));
    expect(engine.stopAll).toHaveBeenCalled();
    await tap(user, button(en['voice.resume']));
    slides({ low: START_NOTE, high: START_NOTE + 7, ms: 4000 });
    engine.stopAll.mockClear();
    await tap(user, button(en['sing.skip']));
    expect(engine.stopAll).toHaveBeenCalled();
    onStep('siren');
    engine.stopAll.mockClear();
    await user.click(button(en['app.homeLabel']));
    expect(engine.stopAll).toHaveBeenCalled();
  });
});

describe('a warm-up without the microphone', () => {
  /** Time goes by with no frames: only the clock's own tick is left. */
  async function wait(ms: number, sees: () => void): Promise<void> {
    mic.advance(ms);
    await vi.waitFor(sees);
  }

  it.each([
    ['', 3, 2, () => undefined],
    [', glides included', 5, 4, showGlides],
  ])('runs the same steps on time, with no voice line, no hint and no streak%s', async (_, n, min, build) => {
    build();
    mic.deny = true;
    const user = await startWarmUp();
    expect(screen.getByText(en[micMessage('denied')!.key])).toBeInTheDocument();
    expect(button(en['sing.retry'])).toHaveFocus();
    await user.click(button(en['voice.warmUp.noMic']));
    onStep('breathe');
    said(en['voice.breathe']);
    notSaid(en['voice.warmUp.micReady']);
    for (const step of [BREATHE, HUM, LIPS, SIREN, SCALE].filter((step) => shown.includes(step!.id))) {
      onStep(step!.id);
      for (const cue of step!.cycles.flat()) {
        const word = { in: 'voice.breathe', out: 'voice.breatheOut', listen: 'voice.listen', sing: 'voice.turn', rest: 'voice.warmUp.breathe' } as const;
        await vi.waitFor(() => said(en[word[cue.kind]]));
        if (cue.kind === 'sing') {
          await wait(QUIET_HINT_MS + 500, () => said(en['voice.turn']));
          notSaid(en['voice.closer']);
          expect(lineDrawn()).toBe(false);
          await wait(cue.ms - QUIET_HINT_MS - 500, () => notSaid(en['voice.turn']));
        } else {
          await settle();
          await wait(cue.ms, () => notSaid(en[word[cue.kind]]));
        }
      }
    }
    expect(heading(en['voice.warmUp.done'])).toBeInTheDocument();
    expect(screen.getByText(t('voice.warmUp.all', { n, min }))).toBeInTheDocument();
    noButton(en['voice.hold.title']);
    expect(button(en['common.done'])).toBeInTheDocument();
    expect(loadVoice().practiceDays).toEqual([]);
    expect(mic.listening.size).toBe(0);
    // A real tick for each of its cues.
  }, 30_000);

  it('is the main way on where the browser has no microphone', async () => {
    mic.unsupported = true;
    const user = await startWarmUp();
    expect(screen.getByText(en['sing.micUnsupported'])).toBeInTheDocument();
    noButton(en['sing.retry']);
    expect(button(en['voice.warmUp.noMic'])).toHaveFocus();
    await user.click(button(en['voice.warmUp.noMic']));
    onStep('breathe');
  });

  it('can be chosen while the microphone is asked, and a later yes opens nothing', async () => {
    mic.defer = true;
    const user = await startWarmUp();
    await user.click(button(en['voice.warmUp.noMic']));
    onStep('breathe');
    await mic.grant();
    expect(mic.listening.size).toBe(0);
    expect(screen.queryByText(en['sing.micRequesting'])).not.toBeInTheDocument();
  });

  it('pauses in the background too, and Resume does not ask for it again', async () => {
    mic.deny = true;
    const user = await startWarmUp();
    await user.click(button(en['voice.warmUp.noMic']));
    const { starts } = mic;
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    hidden.mockRestore();
    said(en['voice.paused']);
    await tap(user, button(en['voice.resume']));
    said(en['voice.breathe']);
    expect(mic.starts).toBe(starts);
  });
});

describe('a warm-up, interrupted', () => {
  it('stops the clock while paused; Resume starts the cycle again', async () => {
    const user = await startWarmUp();
    await tap(user, button(en['sing.skip']));
    await pass(cuesOf(HUM).slice(0, 2));
    said(en['voice.turn']);
    await user.click(button(en['voice.pause']));
    said(en['voice.paused']);
    expect(button(en['voice.resume'])).toHaveFocus();
    expect(mic.listening.size).toBe(0);
    engine.playSchedule.mockClear();
    mic.advance(300_000);
    await settle();
    said(en['voice.paused']);
    onStep('hum');
    expect(engine.playSchedule).not.toHaveBeenCalled();

    await tap(user, button(en['voice.resume']));
    said(en['voice.listen']);
    expect(played()).toEqual([START_NOTE]);
    expect(heading(en['voice.warmUp.hum'])).toHaveFocus();
    await pass([cuesOf(HUM)[1]!]);
    said(en['voice.turn']);
  });

  it('pauses by itself in the background', async () => {
    const user = await startWarmUp();
    mic.interrupt();
    said(en['voice.paused']);
    expect(mic.starts).toBe(1);
    await tap(user, button(en['voice.resume']));
    expect(mic.starts).toBe(2);
    said(en['voice.breathe']);
  });

  it('a call that stops the frames with the page still visible pauses it, in the cycle on screen', async () => {
    const user = await startWarmUp();
    await tap(user, button(en['sing.skip']));
    await pass(cuesOf(HUM).slice(0, 2));
    said(en['voice.turn']);
    mic.hold(midiToFrequency(START_NOTE), 1000);
    await loseFrames();
    said(en['voice.paused']);
    expect(mic.listening.size).toBe(0);
    await tap(user, button(en['voice.resume']));
    said(en['voice.listen']);
    expect(played()).toEqual([START_NOTE]);
  });

  it('a call during a Listen without the microphone pauses it: nobody heard that guide to its end', async () => {
    mic.deny = true;
    const user = await startWarmUp();
    await user.click(button(en['voice.warmUp.noMic']));
    await skipTo(user, 'scale');
    said(en['voice.listen']);
    act(() => engine.onPlaybackLost.mock.lastCall![0]());
    said(en['voice.paused']);
    engine.playSchedule.mockClear();
    await tap(user, button(en['voice.resume']));
    said(en['voice.listen']);
    expect(played()[0]).toBe(START_NOTE);
  });

  it('a lost microphone pauses it, and it can go on without', async () => {
    const user = await startWarmUp();
    mic.interrupt('error');
    expect(screen.getByText(en['sing.micError'])).toBeInTheDocument();
    expect(button(en['sing.retry'])).toHaveFocus();
    await user.click(button(en['voice.warmUp.noMic']));
    said(en['voice.breathe']);
    expect(screen.queryByText(en['sing.micError'])).not.toBeInTheDocument();
  });

  it('a sound that cannot play pauses it, and says how to go on', async () => {
    const user = await startWarmUp();
    await tap(user, button(en['sing.skip']));
    engine.playSchedule.mockRejectedValueOnce(new Error('audio-blocked'));
    await pass(cuesOf(HUM).slice(0, 1));
    expect(screen.getByText(t('exercise.audioError', { label: en['voice.resume'] }))).toBeInTheDocument();
    await tap(user, button(en['voice.resume']));
    said(en['voice.listen']);
  });

  it('a refused microphone can be asked again', async () => {
    mic.defer = true;
    const user = openVoicePage();
    await user.click(start());
    await mic.refuse();
    expect(button(en['voice.warmUp.noMic'])).toBeInTheDocument();
    mic.defer = false;
    await user.click(button(en['sing.retry']));
    said(en['voice.breathe']);
  });

  it('a refusal here is past in an exercise: its Ready asks nothing back', async () => {
    mic.deny = true;
    const user = await startWarmUp();
    await user.click(button(en['app.homeLabel']));
    await user.click(button(`${en['voice.hold.title']} ${en['voice.hold.tile']}`));
    expect(screen.queryByText(en['sing.micDenied'])).not.toBeInTheDocument();
    expect(button(en['start.begin'])).toBeInTheDocument();
  });

  it('Skip on a pause starts the next step', async () => {
    const user = await startWarmUp();
    await user.click(button(en['voice.pause']));
    await tap(user, button(en['sing.skip']));
    onStep('hum');
    said(en['voice.turn']);
    expect(mic.listening.size).toBe(1);
  });

  it('ends early: the steps done so far, or home when there are none', async () => {
    const user = await startWarmUp();
    await user.click(button(en['voice.pause']));
    await user.click(button(en['voice.warmUp.end']));
    expect(start()).toHaveFocus();

    await tap(user, start());
    await pass(cuesOf(BREATHE));
    onStep('hum');
    mic.hold(midiToFrequency(START_NOTE), 1000);
    await user.click(button(en['voice.pause']));
    await user.click(button(en['voice.warmUp.end']));
    expect(heading(en['voice.warmUp.part'])).toBeInTheDocument();
    expect(screen.getByText(t('voice.warmUp.some', { n: 1, total: shown.length }))).toBeInTheDocument();
    expect(loadVoice().practiceDays).toEqual([dayKey(TEST_NOW)]);
  });

  it('left midway, counts for nothing and turns the microphone off', async () => {
    const user = await startWarmUp();
    await tap(user, button(en['sing.skip']));
    mic.hold(midiToFrequency(START_NOTE), 1000);
    await user.click(button(en['app.homeLabel']));
    expect(start()).toHaveFocus();
    expect(mic.listening.size).toBe(0);
    expect(loadVoice().practiceDays).toEqual([]);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
