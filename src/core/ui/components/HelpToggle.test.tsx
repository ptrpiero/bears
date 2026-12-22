import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { I18nProvider } from '../../i18n';
import { en } from '../../../test/i18n';
import HelpToggle from './HelpToggle';

const text = en['start.goal.choose'];
const other = en['start.goal.sing'];

function setup() {
  render(
    <I18nProvider preference="en">
      <HelpToggle text={text} />
      <HelpToggle text={other} />
      <button type="button">{en['start.begin']}</button>
    </I18nProvider>,
  );
  const [first, second] = screen.getAllByRole('button', { name: en['help.open'] }) as [HTMLElement, HTMLElement];
  return { user: userEvent.setup(), first, second };
}

const statuses = () => screen.getAllByRole('status').map((el) => el.textContent);

describe('help bubble', () => {
  it('opens on a tap as a status message and closes on a second tap', async () => {
    const { user, first } = setup();
    expect(first).toHaveAttribute('aria-expanded', 'false');
    // The live region is there before its text, so opening it is announced.
    expect(statuses()).toEqual(['', '']);

    await user.click(first);
    expect(first).toHaveAttribute('aria-expanded', 'true');
    expect(statuses()).toEqual([text, '']);

    await user.click(first);
    expect(statuses()).toEqual(['', '']);
    expect(first).toHaveFocus();
  });

  it('does not open on hover or focus', async () => {
    const { user, first } = setup();
    await user.hover(first);
    await user.tab();
    expect(first).toHaveFocus();
    expect(statuses()).toEqual(['', '']);
  });

  it('closes on Escape and gives the focus back', async () => {
    const { user, first } = setup();
    await user.click(first);
    await user.tab();
    await user.keyboard('{Escape}');
    expect(statuses()).toEqual(['', '']);
    expect(first).toHaveFocus();
  });

  it('closes on a tap outside: on nothing the focus comes back, on a control it goes there', async () => {
    const { user, first } = setup();
    await user.click(first);
    await user.click(document.body);
    expect(statuses()).toEqual(['', '']);
    expect(first).toHaveFocus();

    await user.click(first);
    const start = screen.getByRole('button', { name: en['start.begin'] });
    await user.click(start);
    expect(statuses()).toEqual(['', '']);
    expect(start).toHaveFocus();
  });

  it('stays open on a tap on its own text, and only one is open at a time', async () => {
    const { user, first, second } = setup();
    await user.click(first);
    await user.click(screen.getByText(text));
    expect(statuses()).toEqual([text, '']);

    second.focus();
    await user.keyboard('{Enter}');
    expect(statuses()).toEqual(['', other]);
  });
});
