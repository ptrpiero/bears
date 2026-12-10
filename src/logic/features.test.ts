import { describe, expect, it } from 'vitest';
import {
  degreesDefault,
  degreesFromSearch,
  NO_CHOICES,
  parseSwitch,
  resolveFeatures,
  sanitizeFeatures,
  urlWithoutDegrees,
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

  it('leaves a search without the parameter byte for byte as it was', () => {
    for (const search of ['', '?ref=a/b', '?flag', '?q=a%20b', '?x=1;y=2', '?degreesx=on', '?a=1&&b']) {
      expect(withoutDegreesParam(search)).toBe(search);
    }
  });

  it('removes every degrees pair and nothing else', () => {
    expect(withoutDegreesParam('?degrees=on')).toBe('');
    expect(withoutDegreesParam('?a=1&degrees=on&b=2')).toBe('?a=1&b=2');
    expect(withoutDegreesParam('?degrees=x&q=a%20b&degrees=on&flag')).toBe('?q=a%20b&flag');
  });

  it('builds an absolute same-origin URL, or null when there is nothing to remove', () => {
    expect(urlWithoutDegrees('https://getbears.app/?degrees=on#top')).toBe('https://getbears.app/#top');
    expect(urlWithoutDegrees('https://getbears.app/en/?a=1&degrees=off')).toBe('https://getbears.app/en/?a=1');
    expect(urlWithoutDegrees('https://getbears.app//evil.com/?degrees=on')).toBe('https://getbears.app//evil.com/');
    expect(urlWithoutDegrees('https://getbears.app/?a=1')).toBeNull();
  });

  it('uses the last valid value of a repeated parameter', () => {
    expect(degreesFromSearch('?degrees=x&degrees=on')).toBe(true);
    expect(degreesFromSearch('?degrees=on&degrees=off')).toBe(false);
    expect(degreesFromSearch('?degrees=on&degrees=x')).toBe(true);
  });
});
