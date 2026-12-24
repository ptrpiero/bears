import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { noteName, spokenNoteName } from '../../../core/i18n/format';
import { midiToFrequency } from '../../../shared/audio/midi';
import { CLOSE_FACTOR, END_SILENCE_MS, MAX_ATTEMPT_MS, MIN_NOTE_MS, NOTE_HOLD_MS, NO_VOICE_HINT_MS, QUIET_AFTER_START_MS } from '../../../core/singing/logic/attempt';
import { intervalsForSingLevel, singPool } from '../../../core/intervals/logic/levels';
import type { IntervalId } from '../../../core/intervals/logic/intervals';
import { SING_DIRECTIONS } from '../../../core/intervals/logic/modes';
import { effectiveTolerance, TOLERANCE_DEFAULT } from '../../../core/singing/logic/singing';
import { ANNOUNCE_MS } from '../../../shared/logic/announce';
import { rangeForVoices } from '../../../core/music/logic/voices';
import { masteryWindow, levelDownWindow } from '../../../core/intervals/logic/mastery';
import { dayKey, type Attempt } from '../../../core/intervals/logic/stats';
import { NOTE_DURATION_MAX, NOTE_DURATION_MIN, type Settings } from '../../../core/settings/logic/settings';
import { HOLD_RING_LENGTH } from '../../../core/singing/components/holdRing';
import { loadSettings, loadStats } from '../../../core/storage/storage';
import { dialog, headerButton, renderApp, trainingStart } from '../../../test/app';
import { engine } from '../../../test/audio';
import { en, t } from '../../../test/i18n';
import { FRAME_MS, mic } from '../../../test/mic';
import { question, questions } from '../../../test/questions';
import { seedSettings, seedStats, TEST_NOW } from '../../../test/seed';

const downWindow = levelDownWindow(intervalsForSingLevel(2).length);
/** A sung note comfortably longer than MIN_NOTE_MS. */
const NOTE_MS = MIN_NOTE_MS + 350;

const recordButton = () => screen.getByRole('button', { name: en['sing.record'] });
/** In the place of Record while the microphone cannot be used. */
const retryButton = () => screen.getByRole('button', { name: en['sing.retry'] });
/** The round's stars: still available, or earned once the round is over. */
const stars = (n: number, earned = false) => {
  const key = earned ? 'sing.starsEarned' : 'sing.stars';
  return screen.getByRole('img', { name: t.plural(key, n) });
};
const nextButton = () => screen.getByRole('button', { name: new RegExp(en['exercise.next']) });
/** The visible result title (the same text is also in the polite live region). */
const result = (text: string) => screen.getByText(text, { selector: ':not([aria-live])' });
const singStats = () => loadStats().days[dayKey(TEST_NOW)]?.sing;

/** Taps record, sings `midi` (fractional allowed) and lets the silence close the attempt. */
async function attempt(user: UserEvent, midi: number): Promise<void> {
  await user.click(screen.getByRole('button', { name: en['sing.record'] }));
  mic.advance(QUIET_AFTER_START_MS);
  mic.hold(midiToFrequency(midi), NOTE_MS);
  mic.hold(null, END_SILENCE_MS + FRAME_MS);
}

/** Starts a singing session on a queued question (D4 → E4, a major second up, by default). */
async function startSinging(patch: Partial<Settings> = {}, q = question('M2', 62)) {
  seedSettings({ practice: 'sing', singLevel: 1, ...patch });
  questions.push(q);
  const view = renderApp();
  await view.user.click(trainingStart());
  return { ...view, q };
}

describe('singing flow', () => {
  it('lights only the start key during the reference and clears it on record', async () => {
    engine.playNote.mockResolvedValueOnce({ total: 1, startsInMs: 80 });
    const { user, container } = await startSinging({ autoPlay: true, singGuide: false });
    const keys = () => container.querySelectorAll('section .ring-4');
    await waitFor(() => expect(keys()).toHaveLength(1));
    await user.click(recordButton());
    expect(keys()).toHaveLength(0);
  });

  it.each([true, false])('R records, stops and retries, N returns focus to the reference (autoPlay %s)', async (autoPlay) => {
    const { user, q } = await startSinging({ autoPlay });
    const reference = () => screen.getByRole('button', { name: new RegExp(en['sing.listen']) });
    expect(reference()).toHaveFocus();
    expect(recordButton()).toHaveAttribute('aria-keyshortcuts', 'R');
    await user.keyboard('1r');
    expect(screen.getByRole('button', { name: en['sing.stop'] })).toHaveFocus();
    await user.keyboard('r');
    expect(recordButton()).toBeEnabled();
    await attempt(user, q.endMidi);
    expect(nextButton()).toHaveFocus();
    expect(nextButton()).toHaveAttribute('aria-keyshortcuts', 'N');
    await user.keyboard('R');
    expect(screen.getByRole('button', { name: en['sing.stop'] })).toHaveFocus();
    await user.keyboard('r');
    expect(nextButton()).toHaveFocus();
    await user.keyboard('n');
    expect(reference()).toHaveFocus();
    expect(questions.calls).toHaveLength(2);
  });

  it.each(['requesting', 'unsupported'] as const)('leaves R alone when the microphone is %s', async (status) => {
    mic.blocked = status;
    await startSinging();
    if (status === 'requesting') expect(recordButton()).toBeDisabled();
    else expect(recordButton).toThrow();
    expect(fireEvent.keyDown(screen.getByRole('button', { name: new RegExp(en['sing.listen']) }), { key: 'r' })).toBe(true);
    expect(mic.starts).toBe(1);
  });

  it.each([NOTE_DURATION_MIN, NOTE_DURATION_MAX])('on Start asks for the mic and plays the reference with noteDuration %s', async (noteDuration) => {
    await startSinging({ noteDuration });
    expect(mic.starts).toBe(1);
    expect(engine.playNote).toHaveBeenCalledTimes(1);
    expect(engine.playNote).toHaveBeenCalledWith(62, expect.objectContaining({ duration: noteDuration * 1.6 }));
    expect(screen.queryByRole('progressbar', { name: en['sing.noteHeld'] })).not.toBeInTheDocument();
    expect(engine.playInterval).not.toHaveBeenCalled();
    expect(stars(3)).toBeInTheDocument();
  });

  it('a hit at the first attempt without hints is worth 3 stars and focuses "Next"', async () => {
    const { user, q } = await startSinging();
    await attempt(user, q.endMidi);
    expect(result(en['sing.hit'])).toBeInTheDocument();
    expect(stars(3, true)).toBeInTheDocument();
    expect(singStats()).toEqual({ M2: { ascending: [1, 1, 0, 0] } });
    expect(nextButton()).toHaveFocus();
    expect(retryButton()).toBeInTheDocument();
    expect(mic.starts).toBe(1);
  });

  it('saves signed, folded pitch on retries without extra scored rounds', async () => {
    const { user, q } = await startSinging();
    await attempt(user, q.endMidi + 0.8);
    await attempt(user, q.endMidi - 12.14);
    expect(loadStats().drift?.M2).toEqual([expect.closeTo(80), expect.closeTo(-14)]);
    expect(loadStats().recent).toMatchObject([{ level: 1, score: 2, practice: 'sing' }]);
  });

  it('a miss then a hit is worth 2 stars', async () => {
    const { user, q } = await startSinging();
    await attempt(user, q.endMidi + 4);
    expect(result(en['sing.miss'])).toBeInTheDocument();
    expect(stars(2)).toBeInTheDocument();
    expect(singStats()).toBeUndefined();

    await attempt(user, q.endMidi);
    expect(result(en['sing.hit'])).toBeInTheDocument();
    expect(stars(2, true)).toBeInTheDocument();
    expect(singStats()).toEqual({ M2: { ascending: [1, 0, 1, 0] } });
  });

  it('three misses leave 0 stars, recorded when the round is left', async () => {
    const { user, q } = await startSinging();
    for (let i = 0; i < 3; i++) await attempt(user, q.endMidi + 4);
    expect(stars(0)).toBeInTheDocument();
    // A hit now no longer scores.
    await attempt(user, q.endMidi);
    expect(stars(0, true)).toBeInTheDocument();
    expect(singStats()).toEqual({ M2: { ascending: [1, 0, 0, 0] } });
  });

  it.each([
    ['passing scale', en['sing.aidScale']],
    ['target note', en['sing.aidTarget']],
  ])('the %s hint caps the round at 1 star', async (_, label) => {
    const { user, q } = await startSinging({}, question('M3', 62));
    await user.click(screen.getByRole('button', { name: label }));
    expect(stars(1)).toBeInTheDocument();
    await attempt(user, q.endMidi);
    expect(singStats()).toEqual({ M3: { ascending: [1, 0, 0, 1] } });
  });

  it('tells what to sing and what a hint costs until one is used, and a second hint costs nothing more', async () => {
    const { user, q } = await startSinging({}, question('M3', 62));
    expect(screen.getByText(en['sing.task'])).toBeInTheDocument();
    expect(screen.getByText(en['sing.aidCost'])).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: en['sing.aidTarget'] }));
    expect(screen.queryByText(en['sing.aidCost'])).toBeNull();
    expect(stars(1)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: en['sing.aidScale'] }));
    expect(stars(1)).toBeInTheDocument();
    await attempt(user, q.endMidi);
    expect(singStats()).toEqual({ M3: { ascending: [1, 0, 0, 1] } });
  });

  it('the hints play the passing scale and the target note', async () => {
    const { user, q } = await startSinging({}, question('M3', 62));
    await user.click(screen.getByRole('button', { name: en['sing.aidScale'] }));
    expect(engine.playSequence).toHaveBeenLastCalledWith([62, 64, 66], expect.anything());
    await user.click(screen.getByRole('button', { name: en['sing.aidTarget'] }));
    expect(engine.playNote).toHaveBeenLastCalledWith(q.endMidi, expect.anything());
  });

  it('Guide and Target stay on until turned off, and Target names the note on the lane', async () => {
    const { user, q } = await startSinging({ singGuide: false }, question('M3', 62));
    const guide = screen.getByRole('button', { name: en['sing.aidGuide'] });
    const target = screen.getByRole('button', { name: en['sing.aidTarget'] });
    const named = () => screen.queryByText(new RegExp(`^${en['keys.target']} ${noteName(q.endMidi, 'en')}$`));
    expect(guide).toHaveAttribute('aria-pressed', 'false');
    expect(target).toHaveAttribute('aria-pressed', 'false');
    expect(named()).toBeNull();
    await user.click(target);
    expect(target).toHaveAttribute('aria-pressed', 'true');
    expect(named()).toBeInTheDocument();
    await user.click(guide);
    expect(guide).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('img', { name: en['sing.guide'] })).toBeInTheDocument();
    await user.click(target);
    expect(target).toHaveAttribute('aria-pressed', 'false');
    expect(named()).toBeNull();
    // The help was given: turning it off does not win the stars back.
    expect(stars(1)).toBeInTheDocument();
  });

  it('the live guide is a hint when singing unguided', async () => {
    const { user, q } = await startSinging({ singGuide: false });
    await user.click(screen.getByRole('button', { name: en['sing.aidGuide'] }));
    expect(stars(1)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: en['sing.guide'] })).toBeInTheDocument();
    await attempt(user, q.endMidi);
    expect(singStats()).toEqual({ M2: { ascending: [1, 0, 0, 1] } });
  });

  it('"compare" reveals the answer, so it counts as a hint', async () => {
    const { user, q } = await startSinging();
    await attempt(user, q.endMidi + 4);
    await user.click(screen.getByRole('button', { name: en['sing.compareLabel'] }));
    expect(engine.playSequence).toHaveBeenLastCalledWith([q.endMidi + 4, q.endMidi], expect.anything());
    expect(stars(1)).toBeInTheDocument();
    await attempt(user, q.endMidi);
    expect(singStats()).toEqual({ M2: { ascending: [1, 0, 0, 1] } });
  });

  it('replaying the start note is free', async () => {
    const { user, q } = await startSinging();
    await user.click(screen.getByRole('button', { name: new RegExp(`^${en['sing.listen']}`) }));
    expect(engine.playNote).toHaveBeenCalledTimes(2);
    expect(engine.playNote).toHaveBeenLastCalledWith(q.startMidi, expect.anything());
    expect(stars(3)).toBeInTheDocument();
    await attempt(user, q.endMidi);
    expect(singStats()).toEqual({ M2: { ascending: [1, 1, 0, 0] } });
  });

  it('a note within CLOSE_FACTOR × tolerance is "close" and counts as a miss', async () => {
    const { user, q } = await startSinging();
    // Halfway between the tolerance and its CLOSE_FACTOR multiple, in semitones.
    const cents = (effectiveTolerance('auto', 1) * (1 + CLOSE_FACTOR)) / 2;
    await attempt(user, q.endMidi + cents / 100);
    expect(result(en['sing.close'])).toBeInTheDocument();
    expect(stars(2)).toBeInTheDocument();
  });

  it('the tolerance set in Settings decides the grade', async () => {
    seedSettings({ practice: 'sing', singLevel: 1 });
    questions.push(question('M2', 62));
    const { user } = renderApp();
    await user.click(headerButton(en['app.settings']));
    await user.click(screen.getByRole('radio', { name: en['settings.toleranceManual'] }));
    const tolerance = TOLERANCE_DEFAULT + 15;
    fireEvent.change(within(dialog(en['settings.title'])).getByRole('slider', { name: en['settings.tolerance'] }), {
      target: { value: String(tolerance) },
    });
    expect(loadSettings().tolerance).toBe(tolerance);
    await user.click(screen.getByRole('button', { name: en['settings.close'] }));
    await user.click(trainingStart());

    // "Close" with the default tolerance (see above), within the wider one.
    const cents = (TOLERANCE_DEFAULT * (1 + CLOSE_FACTOR)) / 2;
    expect(cents).toBeLessThanOrEqual(tolerance);
    await attempt(user, 62 + 2 + cents / 100);
    expect(result(en['sing.hit'])).toBeInTheDocument();
    const n = Math.round(cents);
    expect(screen.getByText(t.plural('sing.centsAbove', n, { n, note: noteName(64, 'en') }))).toBeInTheDocument();
  });

  it('offers the next singing level only once the round is won', async () => {
    const minAttempts = masteryWindow('sing', intervalsForSingLevel(1).length) / intervalsForSingLevel(1).length;
    seedStats(
      intervalsForSingLevel(1).flatMap((intervalId) =>
        Array.from({ length: minAttempts }, (): Attempt => ({
          practice: 'sing',
          intervalId,
          // Level 1 asks ascending intervals only.
          direction: 'ascending',
          points: 3,
          date: TEST_NOW, level: 1,
        })),
      ),
    );
    const { user, q } = await startSinging();
    const levelUp = t('exercise.levelUp', { n: 2 });
    expect(screen.queryByText(levelUp)).not.toBeInTheDocument();
    await attempt(user, q.endMidi + 4);
    expect(screen.queryByText(levelUp)).not.toBeInTheDocument();

    await attempt(user, q.endMidi);
    expect(screen.getByText(levelUp)).toBeInTheDocument();
    questions.push(question('m3', 60));
    await user.click(screen.getByRole('button', { name: t('exercise.suggestionAccept', { n: 2 }) }));
    expect(loadSettings().singLevel).toBe(2);
    expect(questions.lastCall().intervals).toEqual(intervalsForSingLevel(2));
    expect(engine.playNote).toHaveBeenLastCalledWith(60, expect.anything());
    expect(screen.queryByText(levelUp)).not.toBeInTheDocument();
  });

  it('singing the target an octave lower is a hit', async () => {
    const { user, q } = await startSinging();
    await attempt(user, q.endMidi - 12);
    expect(result(en['sing.hit'])).toBeInTheDocument();
    expect(singStats()).toEqual({ M2: { ascending: [1, 1, 0, 0] } });
  });

  it('silence alone is not an attempt', async () => {
    const { user } = await startSinging();
    await user.click(recordButton());
    mic.advance(QUIET_AFTER_START_MS);
    mic.hold(null, END_SILENCE_MS * 2);
    await user.click(screen.getByRole('button', { name: en['sing.stop'] }));
    expect(result(en['sing.noVoice'])).toBeInTheDocument();
    expect(stars(3)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: en['app.homeLabel'] }));
    expect(loadStats().days).toEqual({});
  });

  it('leaving a round after a miss records 0 points', async () => {
    const { user, q } = await startSinging();
    await attempt(user, q.endMidi + 4);
    await user.click(screen.getByRole('button', { name: en['app.homeLabel'] }));
    expect(singStats()).toEqual({ M2: { ascending: [1, 0, 0, 0] } });
  });

  it('leaving a round without attempts records nothing', async () => {
    const { user } = await startSinging();
    await user.click(screen.getByRole('button', { name: en['exercise.skip'] }));
    await user.click(screen.getByRole('button', { name: en['app.homeLabel'] }));
    expect(loadStats().days).toEqual({});
  });

  it('uses the numbered directions, independent of a saved mode or prior results', async () => {
    const { user, q } = await startSinging({ singLevel: 5, mode: 'ascending' }, question('P5', 72, 'descending'));
    expect(questions.lastCall()).toMatchObject({ intervals: intervalsForSingLevel(5), directions: ['descending'] });
    await attempt(user, q.endMidi);
    await user.click(nextButton());
    expect(questions.lastCall().mode).toBe('descending');
  });

  it('shows a neutral direction notice, compares the actual note and awards no points for the wrong direction', async () => {
    const { user, q } = await startSinging({ singLevel: 2 }, question('P5', 64));
    const sung = q.endMidi - 12;
    await attempt(user, sung);
    expect(result(en['sing.close'])).toBeInTheDocument();
    const detail = screen.getByText(en['sing.otherDirection'], { exact: true });
    expect(detail).not.toHaveClass('text-danger');
    expect(screen.getByRole('status')).toHaveTextContent(en['sing.otherDirection']);
    expect(screen.queryByText(t('sing.sung', { name: en['interval.P4.name'] }))).not.toBeInTheDocument();
    expect(singStats()).toBeUndefined();
    await user.click(screen.getByRole('button', { name: en['sing.compareLabel'] }));
    expect(engine.playSequence).toHaveBeenLastCalledWith([sung, q.endMidi], expect.anything());
  });

  it('speaks all three note names in the result using the selected spelling', async () => {
    const { user } = await startSinging({ accidentals: 'flat' }, question('M2', 61));
    await attempt(user, 66);
    const name = t('sing.keys', {
      start: spokenNoteName(61, 'en', 'flat'), target: spokenNoteName(63, 'en', 'flat'), sung: spokenNoteName(66, 'en', 'flat'),
    });
    expect(screen.getByRole('img', { name })).toBeInTheDocument();
    expect(name).not.toMatch(/[♯♭]/);
  });

  it('names an identifiable interval and direction after a miss', async () => {
    const { user } = await startSinging({ singLevel: 2 }, question('P5', 64));
    await attempt(user, 61);
    expect(screen.getByText(t('sing.sungDirection', { name: en['interval.m3.name'], direction: en['direction.descending'] }))).toBeInTheDocument();
  });

  it(`suggests the lower level when the last ${downWindow} rounds are misses`, async () => {
    const { user, q } = await startSinging({ singLevel: 2 }, question('M3', 60));
    const suggestion = t('exercise.suggestion', { n: 1 });
    let target = q.endMidi;
    for (let round = 1; round <= downWindow; round++) {
      expect(screen.queryByText(suggestion)).not.toBeInTheDocument();
      await attempt(user, target + 4);
      const nextQuestion = question('M3', 60);
      questions.push(nextQuestion);
      await user.click(screen.getByRole('button', { name: en['exercise.skip'] }));
      target = nextQuestion.endMidi;
    }
    expect(screen.getByText(suggestion)).toBeInTheDocument();
  });

  it('shows the denied message and does not record when the microphone is refused', async () => {
    mic.deny = true;
    const { user } = await startSinging();
    expect(screen.getByText(en['sing.micDenied'])).toBeInTheDocument();
    await user.click(retryButton());
    expect(screen.queryByRole('button', { name: en['sing.stop'] })).not.toBeInTheDocument();
    expect(retryButton()).toBeInTheDocument();
  });

  it('says it cannot hear after NO_VOICE_HINT_MS of silence, until the voice comes', async () => {
    const { user, q } = await startSinging();
    await user.click(recordButton());
    mic.advance(QUIET_AFTER_START_MS);
    mic.hold(null, NO_VOICE_HINT_MS - 2 * FRAME_MS);
    expect(screen.queryByText(en['sing.quiet'])).not.toBeInTheDocument();
    mic.hold(null, 3 * FRAME_MS);
    expect(screen.getByText(en['sing.quiet'], { selector: '[aria-hidden="true"]' })).toBeInTheDocument();
    expect(screen.getByText(en['sing.quiet'], { selector: '[aria-live="polite"]' })).toBeInTheDocument();

    mic.hold(midiToFrequency(q.endMidi), NOTE_MS);
    mic.hold(null, END_SILENCE_MS + FRAME_MS);
    expect(result(en['sing.hit'])).toBeInTheDocument();
    expect(screen.queryByText(en['sing.quiet'])).not.toBeInTheDocument();
  });

  it('the target note held for NOTE_HOLD_MS finishes the round without waiting for silence', async () => {
    const { user, q } = await startSinging();
    await user.click(recordButton());
    mic.advance(QUIET_AFTER_START_MS);
    mic.hold(midiToFrequency(q.endMidi), NOTE_HOLD_MS - FRAME_MS);
    expect(screen.getByRole('button', { name: en['sing.stop'] })).toBeInTheDocument();
    mic.hold(midiToFrequency(q.endMidi), 2 * FRAME_MS);
    expect(result(en['sing.hit'])).toBeInTheDocument();
    expect(stars(3, true)).toBeInTheDocument();
    expect(singStats()).toEqual({ M2: { ascending: [1, 1, 0, 0] } });
    expect(nextButton()).toHaveFocus();
  });

  it('closes a held miss on the same frame that fills the ring and resets it on retry', async () => {
    const { user, q } = await startSinging();
    await user.click(recordButton());
    const ring = screen.getByRole('progressbar', { name: en['sing.noteHeld'] });
    const frequency = midiToFrequency(q.endMidi + 4);
    mic.advance(QUIET_AFTER_START_MS);
    mic.hold(frequency, NOTE_HOLD_MS - FRAME_MS);
    mic.advance(-1);
    mic.emit(frequency);
    expect(ring).toHaveAttribute('aria-valuenow', String(HOLD_RING_LENGTH - 1));
    expect(screen.getByRole('button', { name: en['sing.stop'] })).toBeInTheDocument();

    mic.advance(1);
    mic.emit(frequency);
    expect(ring).toHaveAttribute('aria-valuenow', String(HOLD_RING_LENGTH));
    expect(ring).not.toBeInTheDocument();
    expect(result(en['sing.miss'])).toBeInTheDocument();
    expect(stars(2)).toBeInTheDocument();

    await user.click(recordButton());
    expect(screen.getByRole('progressbar', { name: en['sing.noteHeld'] })).toHaveAttribute('aria-valuenow', '0');
  });

  it('times out when notes keep changing without a hold or a pause', async () => {
    const { user, q } = await startSinging();
    await user.click(recordButton());
    mic.advance(QUIET_AFTER_START_MS);
    const segment = NOTE_HOLD_MS / 2;
    for (let elapsed = 0; elapsed < MAX_ATTEMPT_MS; elapsed += segment) {
      const midi = q.endMidi + 4 + 2 * ((elapsed / segment) % 2);
      mic.hold(midiToFrequency(midi), segment - FRAME_MS);
    }
    expect(screen.getByRole('button', { name: en['sing.stop'] })).toBeInTheDocument();
    mic.emit(midiToFrequency(q.endMidi + 4));
    expect(result(en['sing.miss'])).toBeInTheDocument();
    expect(stars(2)).toBeInTheDocument();
  });

  it('a silent attempt ends after MAX_ATTEMPT_MS without costing a star', async () => {
    const { user } = await startSinging();
    await user.click(recordButton());
    mic.advance(QUIET_AFTER_START_MS);
    mic.hold(null, MAX_ATTEMPT_MS + FRAME_MS);
    expect(result(en['sing.noVoice'])).toBeInTheDocument();
    expect(stars(3)).toBeInTheDocument();
  });

  it('keeps the notes in the range of the selected voices', async () => {
    await startSinging({ voices: ['A', 'T'] });
    const { low, high } = rangeForVoices(['A', 'T']);
    expect(questions.lastCall().range).toEqual({ low: low + 3, high: high - 3 });
  });

  it('with the custom sing level the chosen intervals and direction apply', async () => {
    const intervals: IntervalId[] = ['M3', 'P5'];
    const custom: Partial<Settings> = { singLevel: 'custom', singCustomIntervals: intervals, mode: 'descending' };
    const { user, q } = await startSinging(custom, question('P5', 67, 'descending'));
    expect(questions.lastCall()).toMatchObject(singPool('custom', intervals, 'descending'));
    expect(questions.lastCall().directions).toEqual(SING_DIRECTIONS);
    expect(screen.getByRole('img', { name: en['sing.down'] })).toBeInTheDocument();
    await attempt(user, q.endMidi);
    expect(result(en['sing.hit'])).toBeInTheDocument();
  });

  it('a unison asks to sing the same note again', async () => {
    const { user, q } = await startSinging({ singLevel: 'custom' }, question('P1', 62));
    const heading = screen.getByRole('heading', { name: new RegExp(t('interval.P1.name')) });
    expect(within(heading).getByRole('img', { name: en['sing.same'] })).toBeInTheDocument();
    await attempt(user, q.startMidi);
    expect(result(en['sing.hit'])).toBeInTheDocument();
    expect(singStats()).toEqual({ P1: { ascending: [1, 1, 0, 0] } });
  });

  it('"Stay here" hides the lower-level suggestion until reload', async () => {
    const { user, q } = await startSinging({ singLevel: 2 }, question('M3', 60));
    const suggestion = t('exercise.suggestion', { n: 1 });
    const missRound = async (target: number) => {
      await attempt(user, target + 4);
      const nextQuestion = question('M3', 60);
      questions.push(nextQuestion);
      await user.click(screen.getByRole('button', { name: en['exercise.skip'] }));
      return nextQuestion.endMidi;
    };
    let target = q.endMidi;
    for (let round = 0; round < downWindow; round++) target = await missRound(target);
    await user.click(screen.getByRole('button', { name: en['exercise.suggestionDismiss'] }));
    expect(screen.queryByText(suggestion)).not.toBeInTheDocument();
    expect(loadSettings().singLevel).toBe(2);

    for (let round = 1; round < downWindow; round++) target = await missRound(target);
    expect(screen.queryByText(suggestion)).not.toBeInTheDocument();
    await missRound(target);
    expect(screen.queryByText(suggestion)).not.toBeInTheDocument();
  });

  it('the microphone stopping mid-attempt drops the attempt without costing a star', async () => {
    const { user, q } = await startSinging();
    await user.click(recordButton());
    mic.advance(QUIET_AFTER_START_MS);
    // A wrong note that would be a miss if the attempt were evaluated.
    mic.hold(midiToFrequency(q.endMidi + 4), NOTE_MS);
    mic.interrupt();

    // Regression (#54): the round stayed in recording ("Done") and the partial attempt was scored.
    expect(screen.queryByRole('button', { name: en['sing.stop'] })).not.toBeInTheDocument();
    expect(recordButton()).toBeInTheDocument();
    expect(screen.queryByText(en['sing.miss'], { selector: ':not([aria-live])' })).not.toBeInTheDocument();
    expect(stars(3)).toBeInTheDocument();

    // Back in the foreground the record button asks for the microphone again and the round goes on.
    await attempt(user, q.endMidi);
    expect(mic.starts).toBe(2);
    expect(result(en['sing.hit'])).toBeInTheDocument();
    expect(stars(3, true)).toBeInTheDocument();
    expect(singStats()).toEqual({ M2: { ascending: [1, 1, 0, 0] } });
  });

  it.each(['grant', 'refuse'] as const)('ignores the old record request after Skip and permission %s', async (answer) => {
    const { user } = await startSinging({ autoPlay: true });
    const next = question('m2', 65);
    questions.push(next);
    mic.interrupt();
    mic.defer = true;
    await user.click(recordButton());
    expect(recordButton()).toBeDisabled();
    await user.click(screen.getByRole('button', { name: en['exercise.skip'] }));
    expect(engine.playNote).toHaveBeenLastCalledWith(next.startMidi, expect.anything());
    const stops = engine.stopAll.mock.calls.length;

    await mic[answer]();

    expect(engine.stopAll).toHaveBeenCalledTimes(stops);
    expect(screen.queryByRole('button', { name: en['sing.stop'] })).not.toBeInTheDocument();
    expect(answer === 'refuse' ? retryButton() : recordButton()).toBeEnabled();
    expect(singStats()).toBeUndefined();
    if (answer === 'refuse') expect(screen.getByRole('alert')).toHaveTextContent(en['sing.micDenied']);
    else expect(mic.listening.size).toBe(1);
  });

  it('discards a pending record request after Home', async () => {
    const { user } = await startSinging();
    mic.interrupt();
    mic.defer = true;
    await user.click(recordButton());
    expect(recordButton()).toBeDisabled();
    await user.click(screen.getByRole('button', { name: en['app.homeLabel'] }));
    const stops = engine.stopAll.mock.calls.length;

    await mic.grant();

    expect(engine.stopAll).toHaveBeenCalledTimes(stops);
    expect(trainingStart()).toBeEnabled();
    expect(mic.listening.size).toBe(0);
    expect(singStats()).toBeUndefined();
  });

  it.each([['missing', 'sing.micMissing'], ['busy', 'sing.micBusy']] as const)('a %s microphone says so and leaves every way on', async (status, key) => {
    mic.fail = status;
    const { user, q } = await startSinging();
    expect(screen.getByRole('status')).toHaveTextContent(en[key]);
    expect(recordButton).toThrow();
    await user.click(screen.getByRole('button', { name: en['sing.hearAnswer'] }));
    expect(engine.playNote).toHaveBeenLastCalledWith(q.endMidi, expect.anything());
    expect(singStats()).toBeUndefined();
    await user.click(screen.getByRole('button', { name: en['sing.listenInstead'] }));
    expect(screen.getByRole('group', { name: en['answers.group'] })).toBeInTheDocument();
    expect(loadSettings().practice).toBe('choose');
  });

  it('a microphone error is shown, and Try again asks again', async () => {
    mic.fail = true;
    const { user, q } = await startSinging();
    expect(screen.getByRole('status')).toHaveTextContent(en['sing.micError']);
    mic.fail = false;
    await user.click(retryButton());
    mic.advance(QUIET_AFTER_START_MS);
    mic.hold(midiToFrequency(q.endMidi), NOTE_MS);
    mic.hold(null, END_SILENCE_MS + FRAME_MS);
    expect(mic.starts).toBe(2);
    expect(result(en['sing.hit'])).toBeInTheDocument();
    expect(screen.queryByText(en['sing.micError'])).not.toBeInTheDocument();
  });
});

describe('hold ring', () => {
  const holdRing = () => screen.getByRole('progressbar', { name: en['sing.noteHeld'] });
  const percent = (ms: number) => String(Math.round(ms / NOTE_HOLD_MS * HOLD_RING_LENGTH));

  it('fills while a note is held, starts again on a new note, and leaves with the attempt', async () => {
    const { user, q } = await startSinging();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    await user.click(recordButton());
    mic.advance(QUIET_AFTER_START_MS);
    expect(holdRing()).toHaveAttribute('aria-valuenow', '0');

    // Frames at 0, 50, 100 ms: held for 2 × FRAME_MS.
    mic.hold(midiToFrequency(q.endMidi), 2 * FRAME_MS);
    expect(holdRing()).toHaveAttribute('aria-valuenow', percent(2 * FRAME_MS));

    // A semitone away is a new note: the ring starts again.
    mic.emit(midiToFrequency(q.endMidi + 1));
    expect(holdRing()).toHaveAttribute('aria-valuenow', '0');
    mic.advance(FRAME_MS);
    mic.hold(midiToFrequency(q.endMidi + 1), MIN_NOTE_MS - FRAME_MS);
    expect(holdRing()).toHaveAttribute('aria-valuenow', percent(MIN_NOTE_MS));

    // Silence keeps the captured fraction until it ends the attempt.
    mic.hold(null, END_SILENCE_MS - 2 * FRAME_MS);
    expect(holdRing()).toHaveAttribute('aria-valuenow', percent(MIN_NOTE_MS));
    mic.hold(null, 2 * FRAME_MS);
    expect(result(en['sing.miss'])).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it.each([
    ['unguided', false],
    ['with the guide', true],
  ])('%s, it fills the same in tune and off pitch: it gives nothing away', async (_, singGuide) => {
    const { user, q } = await startSinging({ singGuide });
    const values: string[][] = [];
    // Off pitch first: a hit ends the round, and the record button becomes "Try again".
    for (const midi of [q.endMidi + 0.5, q.endMidi]) {
      await user.click(screen.getByRole('button', { name: en['sing.record'] }));
      mic.advance(QUIET_AFTER_START_MS);
      const ring = holdRing();
      const seen: string[] = [];
      for (let elapsed = 0; elapsed <= NOTE_HOLD_MS; elapsed += FRAME_MS) {
        mic.emit(midiToFrequency(midi));
        mic.advance(FRAME_MS);
        seen.push(ring.getAttribute('aria-valuenow') ?? '');
      }
      values.push(seen);
      expect(ring).not.toBeInTheDocument();
    }
    expect(values[0]).toEqual(values[1]);
    expect(values[0]?.at(-1)).toBe(String(HOLD_RING_LENGTH));
  });

  it('a short blip after a captured note does not empty it once the voice stops', async () => {
    const { user, q } = await startSinging();
    await user.click(recordButton());
    mic.advance(QUIET_AFTER_START_MS);
    mic.hold(midiToFrequency(q.endMidi + 4), NOTE_MS);
    mic.hold(midiToFrequency(q.endMidi), FRAME_MS);
    expect(holdRing()).toHaveAttribute('aria-valuenow', percent(FRAME_MS));
    mic.hold(null, 4 * FRAME_MS);
    // The attempt will evaluate the earlier note, so the ring restores its hold fraction.
    expect(holdRing()).toHaveAttribute('aria-valuenow', percent(NOTE_MS));
  });
});

describe('singing without sight', () => {
  /** Text of the polite live region that follows the voice (not the visible UI). */
  const voiceCue = (text: string) => screen.queryByText(text, { selector: '[aria-live] > span' });

  function fakeVibrate() {
    const vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate });
    onTestFinished(() => void Reflect.deleteProperty(navigator, 'vibrate'));
    return vibrate;
  }

  it('with the guide, says higher / lower / in tune on a change, at most once per ANNOUNCE_MS', async () => {
    const { user, q } = await startSinging();
    await user.click(recordButton());
    mic.advance(QUIET_AFTER_START_MS);

    // A semitone low: well outside the band.
    mic.hold(midiToFrequency(q.endMidi - 1), 4 * FRAME_MS);
    expect(voiceCue(en['sing.higher'])).toBeInTheDocument();

    // In tune now, but the last announcement is too recent: nothing new yet.
    mic.hold(midiToFrequency(q.endMidi), ANNOUNCE_MS / 2);
    expect(voiceCue(en['sing.higher'])).toBeInTheDocument();
    mic.hold(midiToFrequency(q.endMidi), ANNOUNCE_MS / 2);
    expect(voiceCue(en['sing.inTune'])).toBeInTheDocument();

    mic.hold(midiToFrequency(q.endMidi + 1), ANNOUNCE_MS);
    expect(voiceCue(en['sing.lower'])).toBeInTheDocument();

    // The result replaces the cue.
    mic.hold(null, END_SILENCE_MS + FRAME_MS);
    expect(screen.queryByText(en['sing.lower'])).not.toBeInTheDocument();
  });

  it('with the guide, vibrates briefly when the voice enters the band', async () => {
    const vibrate = fakeVibrate();
    const { user, q } = await startSinging();
    await user.click(recordButton());
    vibrate.mockClear(); // the record tap vibrates too
    mic.advance(QUIET_AFTER_START_MS);

    mic.hold(midiToFrequency(q.endMidi - 1), 4 * FRAME_MS);
    expect(vibrate).not.toHaveBeenCalled();
    mic.hold(midiToFrequency(q.endMidi), ANNOUNCE_MS);
    expect(vibrate).toHaveBeenCalledTimes(1);
    // Staying in the band does not vibrate again (short of NOTE_HOLD_MS, which ends the attempt).
    mic.hold(midiToFrequency(q.endMidi), NOTE_HOLD_MS - ANNOUNCE_MS - 2 * FRAME_MS);
    expect(screen.getByRole('button', { name: en['sing.stop'] })).toBeInTheDocument();
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it('unguided, nothing is announced and nothing vibrates: the live guide is a hint', async () => {
    const vibrate = fakeVibrate();
    const { user, q } = await startSinging({ singGuide: false });
    await user.click(recordButton());
    vibrate.mockClear();
    mic.advance(QUIET_AFTER_START_MS);
    mic.hold(midiToFrequency(q.endMidi - 1), ANNOUNCE_MS);
    mic.hold(midiToFrequency(q.endMidi), ANNOUNCE_MS);
    for (const key of ['sing.higher', 'sing.lower', 'sing.inTune'] as const) {
      expect(screen.queryByText(en[key])).not.toBeInTheDocument();
    }
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('the hint buttons show a short visible label inside a longer name', async () => {
    await startSinging({ singGuide: false }, question('M3', 62));
    for (const key of ['Scale', 'Guide', 'Target'] as const) {
      const button = screen.getByRole('button', { name: en[`sing.aid${key}`] });
      expect(button).toHaveTextContent(en[`sing.aid${key}Short`]);
      // WCAG 2.5.3: the accessible name contains the visible label.
      expect(en[`sing.aid${key}`].toLowerCase()).toContain(en[`sing.aid${key}Short`].toLowerCase());
    }
  });
});
