/** The first ten buttons in display order. Later choices remain available by Tab. */
export const ANSWER_KEYS = '1234567890';

type Shortcut = { kind: 'answer'; index: number } | { kind: 'replay' } | { kind: 'next' };
type Key = Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'repeat' | 'defaultPrevented'>;

/** Prefer the typed character, falling back to physical keys for AZERTY and non-Latin layouts. */
export function shortcutFor(event: Key): Shortcut | null {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.defaultPrevented) return null;
  const key = event.key.toLowerCase();
  if (key === 'r') return { kind: 'replay' };
  if (key === 'n') return { kind: 'next' };
  const digit = /^\d$/.test(key) ? key : /^(?:Digit|Numpad)(\d)$/.exec(event.code)?.[1];
  if (digit) return { kind: 'answer', index: ANSWER_KEYS.indexOf(digit) };
  if (event.code === 'KeyR') return { kind: 'replay' };
  if (event.code === 'KeyN') return { kind: 'next' };
  return null;
}
