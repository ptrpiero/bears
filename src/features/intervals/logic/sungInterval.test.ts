import { describe, expect, it } from 'vitest';
import { sungInterval } from './sungInterval';

describe('sung interval feedback', () => {
  it('identifies direction, unison, octave and a folded compound', () => {
    expect(sungInterval(57, 60, 30)).toEqual({ intervalId: 'm3', direction: 'descending' });
    expect(sungInterval(60.1, 60, 30)).toEqual({ intervalId: 'P1', direction: null });
    expect(sungInterval(72, 60, 30)).toEqual({ intervalId: 'P8', direction: 'ascending' });
    expect(sungInterval(75, 60, 30)).toEqual({ intervalId: 'm3', direction: 'ascending' });
  });

  it('leaves an unrecognizable pitch unnamed', () => {
    expect(sungInterval(63.45, 60, 30)).toBeNull();
  });
});
