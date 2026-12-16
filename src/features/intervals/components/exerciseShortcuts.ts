import type { KeyboardEvent } from 'react';
import { shortcutFor } from '../../../core/intervals/logic/shortcuts';

/** Section-local only. Screen readers can consume keys in browse mode, so every action keeps its button. */
export function exerciseShortcuts(actions: {
  replay?: () => void;
  next: () => void;
  answers?: readonly (() => void)[];
}) {
  return (event: KeyboardEvent<HTMLElement>) => {
    const shortcut = shortcutFor(event);
    const target = event.target;
    if (!shortcut || !(target instanceof Element) || !event.currentTarget.contains(target)) return;
    if (target.closest('input, textarea, select, dialog, [contenteditable]') || document.querySelector('dialog[open]')) return;

    const action = shortcut.kind === 'answer' ? actions.answers?.[shortcut.index] : actions[shortcut.kind];
    if (!action) return;
    event.preventDefault();
    action();
  };
}
