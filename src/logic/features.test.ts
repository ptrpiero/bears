import { describe, expect, it } from 'vitest';
import {
  degreesDefault,
  degreesFromSearch,
  NO_CHOICES,
  parseSwitch,
  resolveFeatures,
  sanitizeFeatures,
  withoutDegreesParam,
} from './features';

describe('features', () => {
  it('parses on / off and ignores anything else', () => {
    expect(parseSwitch('on')).toBe(true);
    expect(parseSwitch(' OFF ')).toBe(false);
    for (const v of ['', 'yes', '1', 'true', null, undefined]) expect(parseSwitch(v)).toBeNull();
  });

  it('reads the choice from a query string', () => {
    expect(degreesFromSearch('?degrees=on')).toBe(true);
    expect(degreesFromSearch('?x=1&degrees=off')).toBe(false);
    expect(degreesFromSearch('?degrees=maybe')).toBeNull();
    expect(degreesFromSearch('')).toBeNull();
  });

  it('defaults to off unless the env variable says on', () => {
    expect(degreesDefault('on')).toBe(true);
    for (const v of ['off', '', 'true', undefined]) expect(degreesDefault(v)).toBe(false);
  });

  it('lets the stored choice win over the build default', () => {
    expect(resolveFeatures(NO_CHOICES, { degrees: true })).toEqual({ degrees: true });
    expect(resolveFeatures({ degrees: false }, { degrees: true })).toEqual({ degrees: false });
    expect(resolveFeatures({ degrees: true }, { degrees: false })).toEqual({ degrees: true });
  });

  it('sanitizes stored data to no choice', () => {
    expect(sanitizeFeatures({ degrees: true })).toEqual({ degrees: true });
    for (const bad of [null, 'on', 3, [], { degrees: 'on' }, {}]) expect(sanitizeFeatures(bad)).toEqual(NO_CHOICES);
  });

  it('removes only the degrees parameter', () => {
    expect(withoutDegreesParam('?degrees=on')).toBe('');
    expect(withoutDegreesParam('?a=1&degrees=on&b=2')).toBe('?a=1&b=2');
    expect(withoutDegreesParam('?a=1')).toBe('?a=1');
  });
});
