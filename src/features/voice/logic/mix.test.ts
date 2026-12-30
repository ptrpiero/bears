import { describe, expect, it } from 'vitest';
import { MIN_MEASURED_SPAN, VOICE_RANGES, VOICES, type NoteRange } from '../../../core/music/logic/voices';
import { seededRng } from '../../../test/rng';
import { ARPEGGIOS } from './arpeggio';
import { LEAPS } from './leaps';
import { shuffled, suited } from './mix';
import { safeRange, startNote } from './notes';
import { patternNotes, patternRoot, spanOf, type Pattern } from './pattern';

const arpeggios = Object.values(ARPEGGIOS);
const leaps = Object.values(LEAPS);
const wide = (semitones: number): NoteRange => ({ low: 50, high: 50 + semitones });
const { major, minor, majorFirst, minorFirst, majorSecond, minorSecond } = ARPEGGIOS;

describe('the patterns that suit a range', () => {
  it('are all of them for every voice type', () => {
    for (const voice of VOICES) {
      expect(suited(arpeggios, VOICE_RANGES[voice])).toEqual(arpeggios);
      expect(suited(leaps, VOICE_RANGES[voice])).toEqual(leaps);
    }
  });

  it('are those no wider than a fifth in the narrowest range that can be measured', () => {
    expect(suited(arpeggios, wide(MIN_MEASURED_SPAN))).toEqual([major, minor]);
    expect(suited(leaps, wide(MIN_MEASURED_SPAN))).toEqual([LEAPS.fourths]);
  });

  it('take a wider one only with two semitones of room around it', () => {
    expect(suited(arpeggios, wide(9))).toEqual([major, minor]);
    expect(suited(arpeggios, wide(10))).toEqual([major, minor, majorFirst, minorSecond]);
    expect(suited(arpeggios, wide(11))).toEqual([major, minor, majorFirst, minorFirst, majorSecond, minorSecond]);
    expect(suited(leaps, wide(10))).toEqual([LEAPS.fourths]);
    expect(suited(leaps, wide(11))).toEqual([LEAPS.fourths, LEAPS.fifths]);
  });

  it('are the first one in a range narrower than all', () => {
    expect(suited(arpeggios, wide(5))).toEqual([major]);
  });
});

describe('the notes of a run', () => {
  it('stay inside the safe range in every range, each pattern from the first turn to the highest', () => {
    for (const patterns of [arpeggios, leaps] as readonly (readonly Pattern[])[]) {
      for (let width = MIN_MEASURED_SPAN; width <= 30; width++) {
        const range = wide(width);
        const some = suited(patterns, range);
        const widest = Math.max(...some.map(spanOf));
        const safe = safeRange(range, widest);
        for (let up = 0; up <= width; up++) {
          for (const pattern of some) {
            const notes = patternNotes(patternRoot(range, pattern, up, widest), pattern);
            expect(Math.min(...notes), `${width}, ${up}`).toBe(startNote(range, up, widest));
            expect(Math.min(...notes)).toBeGreaterThanOrEqual(safe.low);
            expect(Math.max(...notes)).toBeLessThanOrEqual(safe.high);
          }
        }
      }
    }
  });
});

describe('the order of a run', () => {
  it('holds each pattern once, and depends on the draws', () => {
    const orders = new Set<string>();
    for (let seed = 0; seed < 20; seed++) {
      const order = shuffled([1, 2, 3, 4, 5, 6], seededRng(seed));
      expect([...order].sort()).toEqual([1, 2, 3, 4, 5, 6]);
      orders.add(order.join());
    }
    expect(orders.size).toBeGreaterThan(10);
  });

  it('can start with any of them', () => {
    const first = new Set(Array.from({ length: 40 }, (_, seed) => shuffled(['a', 'b'], seededRng(seed))[0]));
    expect([...first].sort()).toEqual(['a', 'b']);
  });

  it('leaves the list it was given as it was', () => {
    const list = [1, 2, 3];
    shuffled(list, () => 0);
    expect(list).toEqual([1, 2, 3]);
  });
});
