import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { intervalBetween } from '../logic/piano';
import { noteName } from '../logic/singing';
import { homePage, renderApp } from '../test/app';
import { engine } from '../test/audio';
import { en, t } from '../test/i18n';
import { question, questions } from '../test/questions';
import { seedSettings } from '../test/seed';

const keyboard = () => within(within(homePage(en['pager.piano'])).getByRole('group', { name: en['piano.keyboard'] }));
const key = (midi: number) => keyboard().getByRole('button', { name: noteName(midi, 'en') });

/** Holds two keys at once, as two fingers would. */
function pressTogether(a: number, b: number): void {
  fireEvent.pointerDown(key(a), { pointerType: 'touch' });
  fireEvent.pointerDown(key(b), { pointerType: 'touch' });
}

function readout(a: number, b: number): string {
  const held = intervalBetween(a, b);
  if (!held) throw new Error('same key');
  const name = t(`interval.${held.intervalId}.name`);
  return held.octaves > 0 ? `${name} ${t('piano.plusOctaves', { n: held.octaves })}` : name;
}

describe('piano', () => {
  it('names the two keys pressed and their interval', async () => {
    seedSettings();
    const { user } = renderApp();
    await user.click(screen.getByRole('tab', { name: en['pager.piano'] }));
    pressTogether(60, 64);
    expect(engine.startHeldNote).toHaveBeenCalledTimes(2);
    const page = within(homePage(en['pager.piano']));
    expect(page.getByText(`${noteName(60, 'en')} – ${noteName(64, 'en')}`)).toBeInTheDocument();
    expect(page.getByText(readout(60, 64))).toBeInTheDocument();
    expect(key(60)).toHaveAttribute('aria-pressed', 'true');
  });

  it('names compound intervals as interval plus octaves', () => {
    seedSettings();
    renderApp();
    pressTogether(60, 76);
    const page = within(homePage(en['pager.piano']));
    expect(readout(60, 76)).toBe(`${t('interval.M3.name')} ${t('piano.plusOctaves', { n: 1 })}`);
    expect(page.getByText(readout(60, 76))).toBeInTheDocument();
  });

  it('replays the last question of the latest exercise from its chip', async () => {
    seedSettings({ practice: 'choose' });
    questions.push(question('M3', 57, 'descending'));
    const { user } = renderApp();
    const chipName = t('piano.replayLast', { name: t('interval.M3.name') });
    expect(screen.queryByRole('button', { name: chipName })).not.toBeInTheDocument();

    await user.click(within(homePage(en['pager.train'])).getByRole('button', { name: en['start.begin'] }));
    await user.click(screen.getByRole('button', { name: t('interval.M3.name') }));
    await user.click(screen.getByRole('button', { name: en['exercise.home'] }));
    await user.click(screen.getByRole('tab', { name: en['pager.piano'] }));

    const plays = engine.playInterval.mock.calls.length;
    await user.click(within(homePage(en['pager.piano'])).getByRole('button', { name: chipName }));
    expect(engine.playInterval).toHaveBeenCalledTimes(plays + 1);
    expect(engine.playInterval).toHaveBeenLastCalledWith(57, 53, 'descending', expect.anything());
    expect(
      within(homePage(en['pager.piano'])).getByText(`${noteName(53, 'en')} – ${noteName(57, 'en')}`),
    ).toBeInTheDocument();
  });

  it('releases the held keys when the window loses focus, keeping the readout', () => {
    seedSettings();
    renderApp();
    pressTogether(60, 67);
    const notes = engine.startHeldNote.mock.results.map((r) => r.value as ReturnType<typeof engine.startHeldNote>);
    expect(notes).toHaveLength(2);
    for (const note of notes) expect(note?.release).not.toHaveBeenCalled();

    fireEvent.blur(window);
    for (const note of notes) expect(note?.release).toHaveBeenCalledTimes(1);
    expect(key(60)).toHaveAttribute('aria-pressed', 'false');
    expect(key(67)).toHaveAttribute('aria-pressed', 'false');
    expect(within(homePage(en['pager.piano'])).getByText(readout(60, 67))).toBeInTheDocument();
  });

  it('releasing a key stops only that note', () => {
    seedSettings();
    renderApp();
    pressTogether(60, 64);
    const [first, second] = engine.startHeldNote.mock.results.map((r) => r.value as ReturnType<typeof engine.startHeldNote>);
    fireEvent.pointerUp(key(60), { pointerType: 'touch' });
    expect(first?.release).toHaveBeenCalledTimes(1);
    expect(second?.release).not.toHaveBeenCalled();
    expect(key(64)).toHaveAttribute('aria-pressed', 'true');
  });
});
