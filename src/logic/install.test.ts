import { describe, expect, it } from 'vitest';
import { canOfferInstall } from './install';

describe('canOfferInstall', () => {
  it('mostra il pulsante solo con prompt disponibile e app non installata', () => {
    expect(canOfferInstall(true, false)).toBe(true);
    expect(canOfferInstall(false, false)).toBe(false);
    expect(canOfferInstall(true, true)).toBe(false);
    expect(canOfferInstall(false, true)).toBe(false);
  });
});
