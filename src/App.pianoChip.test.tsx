import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Settings } from './logic/settings';
import { degreeGroup, degreeKey, dialog, degreesStart, headerButton, homePage, renderApp, trainingStart } from './test/app';
import { engine } from './test/audio';
import { fq, functionalQuestions, scheduledNotes, startsInCadenceGapMs } from './test/functionalQuestions';
import { en, t } from './test/i18n';
import { question, questions } from './test/questions';
import { seedSettings } from './test/seed';

const pianoPage = () => within(homePage(en['pager.piano']));
const degreesChip = () => pianoPage().queryByRole('button', { name: t('piano.replayLast', { name: en['pager.degrees'] }) });
/** Every replay chip of the Piano page, whatever the domain. */
const chips = () => {
  const prefix = en['piano.replayLast'].split('{name}')[0]!;
  return pianoPage().queryAllByRole('button').filter((button) => (button.getAttribute('aria-label') ?? '').startsWith(prefix));
};

// happy-dom has no layout: give the pager's scroller a width and scroll it, as a swipe does.
function swipeTo(index: number): void {
  const scroller = screen.getByRole('tabpanel', { name: en['pager.train'], hidden: true }).parentElement as HTMLElement;
  Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 100 });
  act(() => {
    scroller.scrollLeft = index * 100;
    fireEvent.scroll(scroller);
  });
}

type User = ReturnType<typeof renderApp>['user'];
const home = (user: User) => user.click(screen.getByRole('button', { name: en['exercise.home'] }));
const openPiano = (user: User) => user.click(screen.getByRole('tab', { name: en['pager.piano'] }));

describe('Piano chip replaying the last Degrees question', () => {
  let settings: Settings;
  beforeEach(() => {
    settings = seedSettings({ timbre: 'sine', noteDuration: 1.4, volume: 0.6 });
  });

  it('is absent before any Degrees exercise', () => {
    renderApp();
    expect(chips()).toHaveLength(0);
  });

  it('after a Degrees exercise replays its cadence and note, in the settings, from the Piano page', async () => {
    const asked = fq('5', { tonic: 62 });
    functionalQuestions.push(asked);
    const { user } = renderApp();
    swipeTo(1);
    await user.click(degreesStart());
    await home(user);
    engine.playSchedule.mockClear();
    await openPiano(user);
    swipeTo(2);
    const chip = degreesChip();
    expect(chip).not.toBeNull();
    // The label gives away nothing of the question.
    expect(chip).toHaveTextContent(en['pager.degrees']);
    await user.click(chip!);
    expect(engine.playSchedule).toHaveBeenCalledTimes(1);
    expect(engine.playSchedule.mock.calls[0]![0]).toEqual(scheduledNotes.round(asked, settings));
  });

  it('shows only the chip of the most recent exercise', async () => {
    questions.push(question('M3', 60, 'ascending'));
    functionalQuestions.push(fq('3'));
    const { user } = renderApp();
    await user.click(trainingStart());
    await home(user);
    await openPiano(user);
    expect(degreesChip()).toBeNull();
    expect(chips()).toHaveLength(1);
    swipeTo(1);
    await user.click(degreesStart());
    await home(user);
    await openPiano(user);
    expect(degreesChip()).not.toBeNull();
    expect(chips()).toHaveLength(1);
    // And the other way round: an interval exercise after a Degrees one takes the chip back.
    questions.push(question('M3', 60, 'ascending'));
    swipeTo(0);
    await user.click(trainingStart());
    await home(user);
    await openPiano(user);
    expect(degreesChip()).toBeNull();
    expect(chips()).toHaveLength(1);
  });

  it('stops when the Piano page leaves the view', async () => {
    functionalQuestions.push(fq('5'));
    const { user } = renderApp();
    swipeTo(1);
    await user.click(degreesStart());
    await home(user);
    await openPiano(user);
    swipeTo(2);
    await user.click(degreesChip()!);
    engine.stopAll.mockClear();
    swipeTo(0);
    expect(engine.stopAll).toHaveBeenCalled();
  });

  /** A Degrees exercise left, the Piano page in view, its chip tapped. */
  async function replayFromPiano(asked = fq('5')): Promise<User> {
    functionalQuestions.push(asked);
    const { user } = renderApp();
    swipeTo(1);
    await user.click(degreesStart());
    await home(user);
    await openPiano(user);
    swipeTo(2);
    return user;
  }

  it('stops when the page is left in the silence between the cadence and the note', async () => {
    const asked = fq('5');
    const user = await replayFromPiano(asked);
    engine.playSchedule.mockResolvedValueOnce({ total: 5, startsInMs: startsInCadenceGapMs(asked, settings) });
    await user.click(degreesChip()!);
    // The cadence's end timer fires at once: nothing sounds, the note is still to come.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    engine.stopAll.mockClear();
    swipeTo(0);
    expect(engine.stopAll).toHaveBeenCalled();
  });

  it('stops when the pager goes away under the Piano page (the first setup run again)', async () => {
    const user = await replayFromPiano();
    await user.click(degreesChip()!);
    engine.stopAll.mockClear();
    await user.click(headerButton(en['app.settings']));
    await user.click(within(dialog(en['settings.title'])).getByRole('button', { name: en['settings.setup'] }));
    expect(engine.stopAll).toHaveBeenCalled();
  });

  it('stops when the app goes to the background', async () => {
    const user = await replayFromPiano();
    await user.click(degreesChip()!);
    engine.stopAll.mockClear();
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(engine.stopAll).toHaveBeenCalled();
  });

  it('shares one playback with the resolution: neither cuts nor overlaps the other', async () => {
    const user = await replayFromPiano();
    await user.click(degreesChip()!);
    // Leaving the Piano page stops the replay; the next exercise's resolution then plays untouched.
    const asked = fq('3');
    functionalQuestions.push(asked);
    swipeTo(1);
    await user.click(degreesStart());
    await user.click(degreeKey('3'));
    expect(engine.playSchedule.mock.calls.at(-1)?.[0]).toEqual(scheduledNotes.resolution(asked));
    const degreeRow = () => within(degreeGroup());
    await waitFor(() => expect(degreeRow().queryAllByRole('button', { current: true })).toEqual([degreeKey('3')]));
    // Home stops the resolution; the chip then replays the question alone.
    engine.stopAll.mockClear();
    await home(user);
    expect(engine.stopAll).toHaveBeenCalled();
    await openPiano(user);
    swipeTo(2);
    await user.click(degreesChip()!);
    expect(engine.playSchedule.mock.calls.at(-1)?.[0]).toEqual(scheduledNotes.round(asked, settings));
  });

  it('a failed replay does not open the next Degrees exercise with the audio error', async () => {
    const user = await replayFromPiano();
    engine.playSchedule.mockRejectedValueOnce(new Error('no audio'));
    await user.click(degreesChip()!);
    swipeTo(1);
    await user.click(degreesStart());
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('Piano chip replaying the last Interval', () => {
  async function visit(): Promise<User> {
    seedSettings({ practice: 'choose' });
    questions.push(question('M3', 60, 'ascending'));
    const { user } = renderApp();
    await user.click(trainingStart());
    await home(user);
    await openPiano(user);
    swipeTo(2);
    return user;
  }

  it('stops an interval replay once on page exit, even while audio is starting', async () => {
    const user = await visit();
    let finish!: (value: { total: number; startsInMs: number }) => void;
    engine.playInterval.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    engine.stopAll.mockClear();
    await user.click(chips()[0]!);
    expect(engine.playInterval).toHaveBeenLastCalledWith(60, 64, 'ascending', expect.anything());
    swipeTo(0);
    swipeTo(2);
    swipeTo(0);
    expect(engine.stopAll).toHaveBeenCalledTimes(1);
    await act(async () => finish({ total: 1, startsInMs: 0 }));
    swipeTo(2);
    expect(pianoPage().getByRole('status').textContent).toBe('');
  });

  it('leaves autoplay alone when an idle Piano page was visited', async () => {
    const user = await visit();
    engine.stopAll.mockClear();
    engine.playInterval.mockClear();
    swipeTo(0);
    expect(engine.stopAll).not.toHaveBeenCalled();
    await user.click(trainingStart());
    expect(engine.playInterval).toHaveBeenCalledTimes(1);
    expect(engine.stopAll.mock.invocationCallOrder.every(call => call < engine.playInterval.mock.invocationCallOrder[0]!)).toBe(true);
  });
});
