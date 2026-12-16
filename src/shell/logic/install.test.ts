import { describe, expect, it } from 'vitest';
import { canOfferInstall } from './install';

describe('canOfferInstall', () => {
  it('shows the button only with a prompt available and the app not installed', () => {
    expect(canOfferInstall(true, false)).toBe(true);
    expect(canOfferInstall(false, false)).toBe(false);
    expect(canOfferInstall(true, true)).toBe(false);
    expect(canOfferInstall(false, true)).toBe(false);
  });
});
