import { effectiveTolerance } from '../../../core/singing/logic/singing';
import { screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { midiToFrequency } from '../../../shared/audio/midi';
import { HOLD_RING_LENGTH } from '../../../core/singing/components/holdRing';
import { MIN_NOTE_MS, NOTE_HOLD_MS, QUIET_AFTER_START_MS } from '../../../core/singing/logic/attempt';
import { MAX_POINTS } from '../../../core/singing/logic/points';
import type { Settings } from '../../../core/settings/logic/settings';
import { rangeForVoices } from '../../../core/music/logic/voices';
import { degreeKey, degreesStart, dialog, headerButton, homePage, renderApp, selectDegrees } from '../../../test/app';
import { engine } from '../../../test/audio';
import { degreeSymbol, loadFunctional } from '../../../test/functional';
import { fq, functionalQuestions, scheduledNotes } from '../../../test/functionalQuestions';
import { en, spokenDegree, t } from '../../../test/i18n';
import { FRAME_MS, mic, NOTE_MS, singAttempt } from '../../../test/mic';
import { seedFunctional, seedSettings, TEST_NOW } from '../../../test/seed';
import { dayKey } from '../../../shared/logic/days';

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const practiceButton = (key: 'practice.choose' | 'practice.sing') =>
  within(homePage(en['pager.train'])).getByRole('button', { name: en[key] });
const cadenceButton = () => button(new RegExp(`^${en['functional.cadence']}`));
const recordButton = () => button(en['sing.record']);
const nextButton = () => button(new RegExp(en['exercise.next']));
/** The heading of a sing round: "Sing degree 5", spoken with the flat in words. */
const singHeading = (degree: string) => screen.getByRole('heading', { name: t('functional.sing', { degree: spokenDegree(degree) }) });
/** The round's stars: still available, or earned once the round is hit. */
const stars = (n: number, earned = false) => screen.getByRole('img', { name: t.plural(earned ? 'sing.starsEarned' : 'sing.stars', n) });
/** A visible result text (the same text is also in a polite live region). */
const visible = (text: string) => screen.getByText(text, { selector: ':not([aria-live]):not(.sr-only)' });
/** The session's stars ("3/6"), in the session bar. */
const sessionStars = (points: number, max: number) => {
  const total = screen.getByText(`/${max}`);
  expect(total.parentElement).toHaveTextContent(`${points}/${max}`);
};
const resolutionButton = () => button(new RegExp(`^${t('functional.resolution', { path: '' }).trim()} `));
const lastSchedule = () => engine.playSchedule.mock.calls.at(-1)?.[0];
const droneButton = () => button(new RegExp(`^${en['functional.drone']}`));
const flame = (n: number) => screen.queryByRole('img', { name: t.plural('app.dayStreak', n) });

/** Renders the app with the Degrees page in view. */
function openDegrees(): UserEvent {
  const { user } = renderApp();
  selectDegrees();
  return user;
}

describe('Degrees: Sing', () => {
  let settings: Settings;

  beforeEach(() => {
    settings = seedSettings({ voices: ['A'] });
  });

  /** Starts a sing exercise on `question` (5 in C, sung as G3, by default). */
  async function startSinging(question = fq('5', { tonic: 60 })) {
    seedFunctional({ practice: 'sing' });
    functionalQuestions.push(question);
    const user = openDegrees();
    await user.click(degreesStart());
    return { user, q: question };
  }

  it('the toggle chooses Sing without the microphone; Start then asks for it once and plays the cadence only', async () => {
    const user = openDegrees();
    expect(practiceButton('practice.choose')).toHaveAttribute('aria-pressed', 'true');
    await user.click(practiceButton('practice.sing'));
    expect(practiceButton('practice.sing')).toHaveAttribute('aria-pressed', 'true');
    expect(loadFunctional().practice).toBe('sing');
    // The voice chips of Training follow the level chip.
    expect(within(homePage(en['pager.train'])).getByRole('group', { name: en['start.voice'] })).toBeInTheDocument();
    expect(mic.starts).toBe(0);

    const q = fq('b3', { tonic: 57, mode: 'minor' });
    functionalQuestions.push(q);
    await user.click(degreesStart());
    expect(mic.starts).toBe(1);
    expect(singHeading('b3')).toBeInTheDocument();
    expect(engine.playSchedule).toHaveBeenCalledTimes(1);
    expect(lastSchedule()).toEqual(scheduledNotes.cadence(q, settings));
    expect(cadenceButton()).toHaveFocus();
    expect(stars(MAX_POINTS)).toBeInTheDocument();
    // Singing asks in the voice's range, the cadence's upper voices included.
    expect(functionalQuestions.lastCall()).toMatchObject({ range: rangeForVoices(['A']), singing: true });
  });

  it('Listen never touches the microphone', async () => {
    const user = openDegrees();
    functionalQuestions.push(fq('3'));
    await user.click(degreesStart());
    await user.click(degreeKey('3'));
    expect(mic.starts).toBe(0);
    expect(mic.listening.size).toBe(0);
  });

  it('a hit, an octave up, earns every star, plays the resolution and focuses Next', async () => {
    const { user, q } = await startSinging();
    await singAttempt(user, q.midi + 12);
    expect(visible(en['sing.hit'])).toBeInTheDocument();
    expect(stars(MAX_POINTS, true)).toBeInTheDocument();
    expect(lastSchedule()).toEqual(scheduledNotes.resolution(q));
    expect(nextButton()).toHaveFocus();
    sessionStars(MAX_POINTS, MAX_POINTS);
    // Stored as a sung round, apart from the listening answers, and the day counts for the streak.
    expect(loadFunctional().sung?.recent).toEqual([{ mode: 'major', degree: '5', points: MAX_POINTS, day: dayKey(TEST_NOW), level: 1 }]);
    expect(loadFunctional().recent).toEqual([]);
    expect(flame(1)).toBeInTheDocument();
  });

  it('records a round left after a miss with no stars (Skip or Home), and nothing for a round left untried', async () => {
    const { user, q } = await startSinging();
    functionalQuestions.push(fq('3', { tonic: 64 }), fq('6', { tonic: 62 }));
    expect(flame(1)).not.toBeInTheDocument();
    await singAttempt(user, q.midi + 3);
    expect(loadFunctional().sung).toBeUndefined();
    await user.click(button(new RegExp(en['sing.skip'])));
    expect(loadFunctional().sung?.recent).toEqual([{ mode: 'major', degree: '5', points: 0, day: dayKey(TEST_NOW), level: 1 }]);
    expect(flame(1)).toBeInTheDocument();
    // Skipped without an attempt: not recorded.
    await user.click(button(new RegExp(en['sing.skip'])));
    expect(singHeading('6')).toBeInTheDocument();
    await singAttempt(user, fq('6', { tonic: 62 }).midi + 2);
    await user.click(button(en['exercise.home']));
    expect(loadFunctional().sung?.recent.map(({ degree, points }) => [degree, points])).toEqual([
      ['5', 0],
      ['6', 0],
    ]);
    expect(loadFunctional().sung?.history[dayKey(TEST_NOW)]).toEqual({ major: { '5': { rounds: 1, points: 0 }, '6': { rounds: 1, points: 0 } } });
  });

  it('a statistics reset during a round voids it: its hit is not stored, the next round is', async () => {
    seedFunctional({ practice: 'sing', sung: [{ degree: '1', points: 3 }] });
    const q = fq('5', { tonic: 60 });
    const after = fq('3', { tonic: 64 });
    functionalQuestions.push(q, after);
    const user = openDegrees();
    await user.click(degreesStart());
    await singAttempt(user, q.midi + 3);
    await user.click(headerButton(en['stats.open']));
    await user.click(within(dialog(en['stats.title'])).getByRole('button', { name: en['stats.reset'] }));
    await user.click(within(dialog(en['stats.resetConfirm'])).getByRole('button', { name: en['stats.resetAccept'] }));
    await user.click(within(dialog(en['stats.title'])).getByRole('button', { name: en['stats.close'] }));
    expect(loadFunctional().sung).toBeUndefined();

    await singAttempt(user, q.midi);
    expect(visible(en['sing.hit'])).toBeInTheDocument();
    expect(loadFunctional().sung).toBeUndefined();
    await user.click(nextButton());
    await singAttempt(user, after.midi);
    expect(loadFunctional().sung?.recent.map(({ degree }) => degree)).toEqual(['3']);
  });

  it('shows what the tonic drone costs until a hint is used', async () => {
    const { user } = await startSinging(fq('6', { tonic: 60 }));
    expect(screen.getByText(en['sing.aidCost'])).toBeInTheDocument();
    await user.click(droneButton());
    expect(screen.queryByText(en['sing.aidCost'])).toBeNull();
  });

  it('the tonic drone is a hint: the tonic nearest the note to sing, one star at most, disabled while recording', async () => {
    const { user, q } = await startSinging(fq('6', { tonic: 60 }));
    expect(droneButton()).toHaveClass('leading-4');
    await user.click(droneButton());
    expect(lastSchedule()).toEqual(scheduledNotes.drone(q));
    const tonic = lastSchedule()?.[0]?.midi ?? NaN;
    expect(tonic % 12).toBe(q.tonic % 12);
    expect(Math.abs(tonic - q.midi)).toBeLessThanOrEqual(6);
    expect(stars(1)).toBeInTheDocument();
    await user.click(recordButton());
    expect(droneButton()).toBeDisabled();
    await user.click(screen.getByRole('button', { name: en['sing.stop'] }));
    await singAttempt(user, q.midi);
    expect(stars(1, true)).toBeInTheDocument();
    expect(loadFunctional().sung?.recent.at(-1)?.points).toBe(1);
    // After the hit it changes nothing.
    await user.click(droneButton());
    expect(stars(1, true)).toBeInTheDocument();
  });


  it('sings a chromatic degree at level 8: the sharp in words in the heading, a miss on 4 named with its glyph, then a hit', async () => {
    seedFunctional({ practice: 'sing', level: 8 });
    const q = fq('#4', { tonic: 60 });
    functionalQuestions.push(q);
    const user = openDegrees();
    await user.click(degreesStart());
    expect(functionalQuestions.lastCall().level).toBe(8);
    expect(singHeading('#4')).toBeInTheDocument();
    await singAttempt(user, q.midi - 1);
    expect(visible(en['sing.miss'])).toBeInTheDocument();
    expect(visible(t('functional.sung', { degree: degreeSymbol('4') }))).toBeInTheDocument();
    await singAttempt(user, q.midi);
    expect(visible(en['sing.hit'])).toBeInTheDocument();
    expect(lastSchedule()).toEqual(scheduledNotes.resolution(q));
  });

  it('a miss names the degree sung; the next hit earns one star less', async () => {
    const { user, q } = await startSinging(fq('3', { tonic: 60 }));
    await singAttempt(user, q.midi + 1);
    expect(visible(en['sing.miss'])).toBeInTheDocument();
    expect(visible(t('functional.sung', { degree: degreeSymbol('4') }))).toBeInTheDocument();
    expect(stars(MAX_POINTS - 1)).toBeInTheDocument();
    expect(engine.playSchedule).toHaveBeenCalledTimes(1);

    await singAttempt(user, q.midi);
    expect(visible(en['sing.hit'])).toBeInTheDocument();
    expect(stars(MAX_POINTS - 1, true)).toBeInTheDocument();
  });

  it('a miss by less than a semitone does not name the degree asked as the one sung', async () => {
    const { user, q } = await startSinging();
    // Sharper than the tolerance, nearer to the target than to the next semitone: graded, but not another degree.
    await singAttempt(user, q.midi + (effectiveTolerance(settings.tolerance) + 10) / 100);
    expect(screen.queryByText(en['sing.hit'], { selector: ':not([aria-live])' })).not.toBeInTheDocument();
    const sung = t('functional.sung', { degree: degreeSymbol('5') });
    expect(screen.queryByText(sung, { selector: ':not([aria-live]):not(.sr-only)' })).not.toBeInTheDocument();
    expect(screen.queryByText(new RegExp(t('functional.sung', { degree: spokenDegree('5') })))).not.toBeInTheDocument();
    expect(stars(MAX_POINTS - 1)).toBeInTheDocument();
  });

  it('the resolution before the hit gives the answer away: it is a hint', async () => {
    const { user, q } = await startSinging(fq('2', { tonic: 62 }));
    await singAttempt(user, q.midi - 2);
    await user.click(resolutionButton());
    expect(lastSchedule()).toEqual(scheduledNotes.resolution(q));
    expect(stars(1)).toBeInTheDocument();
    await singAttempt(user, q.midi);
    expect(stars(1, true)).toBeInTheDocument();
  });

  it('Skip after attempts without a hit counts the round with no stars', async () => {
    const { user, q } = await startSinging();
    functionalQuestions.push(fq('3', { tonic: 64 }));
    await singAttempt(user, q.midi + 3);
    await user.click(button(new RegExp(en['sing.skip'])));
    expect(singHeading('3')).toBeInTheDocument();
    sessionStars(0, MAX_POINTS);
  });

  it('the microphone stopping mid-attempt drops the attempt for free', async () => {
    const { user, q } = await startSinging();
    await user.click(recordButton());
    mic.advance(QUIET_AFTER_START_MS);
    mic.hold(midiToFrequency(q.midi + 4), NOTE_MS);
    mic.interrupt();
    expect(recordButton()).toBeInTheDocument();
    expect(screen.queryByText(en['sing.miss'], { selector: ':not([aria-live])' })).not.toBeInTheDocument();
    expect(stars(MAX_POINTS)).toBeInTheDocument();

    // The record button asks for the microphone again and the round goes on.
    await singAttempt(user, q.midi);
    expect(mic.starts).toBe(2);
    expect(stars(MAX_POINTS, true)).toBeInTheDocument();
  });

  it('fills the ring and ends a held miss at NOTE_HOLD_MS', async () => {
    const { user, q } = await startSinging();
    await user.click(recordButton());
    mic.advance(QUIET_AFTER_START_MS);
    const ring = screen.getByRole('progressbar', { name: en['sing.noteHeld'] });
    expect(ring).toHaveAttribute('aria-valuenow', '0');

    const frequency = midiToFrequency(q.midi + 3);
    mic.hold(frequency, MIN_NOTE_MS);
    expect(ring).toHaveAttribute('aria-valuenow', String(Math.round(MIN_NOTE_MS / NOTE_HOLD_MS * HOLD_RING_LENGTH)));
    mic.hold(frequency, NOTE_HOLD_MS - MIN_NOTE_MS - 2 * FRAME_MS);
    expect(ring).toBeInTheDocument();
    expect(Number(ring.getAttribute('aria-valuenow'))).toBeLessThan(HOLD_RING_LENGTH);
    expect(screen.getByRole('button', { name: en['sing.stop'] })).toBeInTheDocument();

    mic.emit(frequency);
    expect(ring).toHaveAttribute('aria-valuenow', String(HOLD_RING_LENGTH));
    expect(ring).not.toBeInTheDocument();
    expect(visible(en['sing.miss'])).toBeInTheDocument();
    expect(stars(MAX_POINTS - 1)).toBeInTheDocument();
  });

  it('leaves the new cadence and round alone when permission arrives after Skip', async () => {
    const { user } = await startSinging();
    const next = fq('3', { tonic: 64 });
    functionalQuestions.push(next);
    mic.interrupt();
    mic.defer = true;
    await user.click(recordButton());
    expect(recordButton()).toBeDisabled();
    await user.click(button(new RegExp(en['sing.skip'])));
    expect(singHeading('3')).toBeInTheDocument();
    expect(lastSchedule()).toEqual(scheduledNotes.cadence(next, settings));
    const stops = engine.stopAll.mock.calls.length;

    await mic.grant();

    expect(engine.stopAll).toHaveBeenCalledTimes(stops);
    expect(screen.queryByRole('button', { name: en['sing.stop'] })).not.toBeInTheDocument();
    expect(recordButton()).toBeEnabled();
  });

  it('a denied microphone says so', async () => {
    mic.deny = true;
    await startSinging();
    expect(screen.getByRole('alert')).toHaveTextContent(en['sing.micDenied']);
  });

  it('Home stops the microphone and goes back to the Degrees page', async () => {
    const { user } = await startSinging();
    expect(mic.listening.size).toBe(1);
    await user.click(button(en['exercise.home']));
    expect(mic.listening.size).toBe(0);
    expect(screen.getByRole('radio', { name: en['pager.degrees'] })).toBeChecked();
    expect(practiceButton('practice.sing')).toHaveAttribute('aria-pressed', 'true');
  });

  it('without autoplay Start plays nothing; Cadence plays it, and recording stops it', async () => {
    settings = seedSettings({ voices: ['A'], autoPlay: false });
    const { user, q } = await startSinging();
    expect(engine.playSchedule).not.toHaveBeenCalled();
    expect(cadenceButton()).toHaveFocus();
    await user.click(cadenceButton());
    expect(lastSchedule()).toEqual(scheduledNotes.cadence(q, settings));
    const stops = engine.stopAll.mock.calls.length;
    await user.click(recordButton());
    expect(engine.stopAll.mock.calls.length).toBeGreaterThan(stops);
    expect(cadenceButton()).toBeDisabled();
  });
});
