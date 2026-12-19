import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { en } from '../../../test/i18n';
import Modal from './Modal';

it('dismisses only a click that starts and ends in the backdrop', () => {
  const onClose = vi.fn();
  render(<Modal open variant="dialog" title={en['stats.resetConfirm']} onClose={onClose}><span /></Modal>);
  const dialog = screen.getByRole('dialog', { name: en['stats.resetConfirm'] });
  vi.spyOn(dialog, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 30, 200, 150));
  const inside = { clientX: 22, clientY: 33 };
  const outside = { clientX: 5, clientY: 5 };

  fireEvent.pointerDown(dialog, inside);
  fireEvent.click(dialog, inside);
  fireEvent.pointerDown(dialog, inside);
  fireEvent.click(dialog, outside);
  fireEvent.pointerDown(dialog, outside);
  fireEvent.click(dialog, { detail: 0, clientX: 0, clientY: 0 });
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.pointerDown(dialog, outside);
  fireEvent.click(dialog, outside);
  expect(onClose).toHaveBeenCalledTimes(1);
});
