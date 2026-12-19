import { expect, it } from 'vitest';
import { shortcutFor } from './shortcuts';

const key = { key: 'r', code: 'KeyR', ctrlKey: false, altKey: false, metaKey: false, repeat: false, defaultPrevented: false };

it.each([...'1234567890'].map((digit, index) => [digit, index] as const))('maps %s by position', (digit, index) => {
  for (const code of ['Digit', 'Numpad']) {
    expect(shortcutFor({ ...key, key: '&', code: code + digit })).toEqual({ kind: 'answer', index });
  }
  expect(shortcutFor({ ...key, key: digit, code: '' })).toEqual({ kind: 'answer', index });
});

it.each(['ctrlKey', 'metaKey', 'altKey', 'repeat', 'defaultPrevented'])('ignores %s', (flag) => {
  expect(shortcutFor({ ...key, [flag]: true })).toBeNull();
});

it('supports physical letter keys and leaves native activation alone', () => {
  expect(shortcutFor({ ...key, key: 'к' })).toEqual({ kind: 'replay' });
  expect(shortcutFor({ ...key, key: 'т', code: 'KeyN' })).toEqual({ kind: 'next' });
  for (const name of ['Enter', ' ', 'Tab']) expect(shortcutFor({ ...key, key: name, code: name })).toBeNull();
});
