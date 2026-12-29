import { describe, expect, it } from 'vitest';
import { MIN_MEASURED_SPAN, VOICE_RANGES, VOICES, type NoteRange } from '../../../core/music/logic/voices';
import { ARPEGGIOS } from './arpeggio';
import { ARPEGGIO_LEVELS, firstGrowth, LEAP_LEVELS, type Growth } from './data';
import { afterRun, offered } from './growth';
import { LEAPS } from './leaps';
import { climbable, fitting, levelInUse, type LevelPatterns } from './levels';
import { safeRange } from './notes';
import { fits, patternNotes, patternRoot, spanOf, type Pattern } from './pattern';

/** Not only those of Arpeggios: the rules know no exercise. */
const LADDER = ['fifth', 'ninth', 'octave'] as const;
type Level = (typeof LADDER)[number];
const PATTERNS: LevelPatterns<Level> = {
  fifth: { tempo: 60, degrees: ['1', '5', '1'] },
  ninth: { tempo: 60, degrees: ['1', '2', '1'], octaves: [0, 1, 0] },
  octave: { tempo: 60, degrees: ['1', '1', '1'], octaves: [0, 1, 0] },
};
const wide = (semitones: number): NoteRange => ({ low: 50, high: 50 + semitones });

describe('the levels that fit a range', () => {
  it('are those no wider than it, each on its own', () => {
    expect(fitting(LADDER, PATTERNS, wide(6))).toEqual([]);
    expect(fitting(LADDER, PATTERNS, wide(7))).toEqual(['fifth']);
    expect(fitting(LADDER, PATTERNS, wide(12))).toEqual(['fifth', 'octave']);
    expect(fitting(LADDER, PATTERNS, wide(14))).toEqual(LADDER);
  });

  it('gives the saved level, or the highest lower one that fits, never a higher one', () => {
    expect(levelInUse(LADDER, PATTERNS, wide(14), 'ninth')).toBe('ninth');
    expect(levelInUse(LADDER, PATTERNS, wide(12), 'ninth')).toBe('fifth');
    expect(levelInUse(LADDER, PATTERNS, wide(12), 'octave')).toBe('octave');
    expect(levelInUse(LADDER, PATTERNS, wide(7), 'octave')).toBe('fifth');
  });

  it('gives the first level in a range narrower than all, and the saved one while the range is not known', () => {
    expect(levelInUse(LADDER, PATTERNS, wide(5), 'octave')).toBe('fifth');
    expect(levelInUse(LADDER, PATTERNS, null, 'octave')).toBe('octave');
  });

  it('are offered only with room above and below them, unless they are no wider than the narrowest range', () => {
    expect(climbable(LADDER, PATTERNS, wide(7), 'fifth')).toEqual(['fifth']);
    expect(climbable(LADDER, PATTERNS, wide(13), 'fifth')).toEqual(['fifth']);
    expect(climbable(LADDER, PATTERNS, wide(14), 'fifth')).toEqual(['fifth', 'octave']);
    expect(climbable(LADDER, PATTERNS, wide(16), 'fifth')).toEqual(LADDER);
    // Chosen by hand without that room, it still leads on; not when it does not fit at all.
    expect(climbable(LADDER, PATTERNS, wide(14), 'ninth')).toEqual(LADDER);
    expect(climbable(LADDER, PATTERNS, wide(13), 'ninth')).toEqual(['fifth']);
  });

  it('are what growth climbs: a level without room is passed over, and nothing is offered after the last that has it', () => {
    const at = (current: Level): Growth<Level> => ({ current, successDays: ['2026-06-14', '2026-06-15'], stayedOn: null });
    expect(offered(at('fifth'), climbable(LADDER, PATTERNS, wide(16), 'fifth'))).toBe('ninth');
    expect(offered(at('fifth'), climbable(LADDER, PATTERNS, wide(14), 'fifth'))).toBe('octave');
    expect(offered(at('fifth'), climbable(LADDER, PATTERNS, wide(12), 'fifth'))).toBeNull();
    const last = { ...firstGrowth(LADDER), current: 'fifth' as const };
    expect(afterRun(last, climbable(LADDER, PATTERNS, wide(12), 'fifth'), [true, true, true], '2026-06-15')).toBe(last);
  });

  it('neither offers nor counts anything while the saved level does not fit: what is sung is another one', () => {
    const saved: Growth<Level> = { current: 'ninth', successDays: ['2026-06-14', '2026-06-15'], stayedOn: null };
    const ladder = climbable(LADDER, PATTERNS, wide(13), 'ninth');
    expect(offered(saved, ladder)).toBeNull();
    expect(afterRun(saved, ladder, [true, true, true], '2026-06-16')).toBe(saved);
  });
});

describe('the levels of Arpeggios', () => {
  it('all fit every voice type, and the first two the narrowest range that can be measured', () => {
    for (const voice of VOICES) expect(fitting(ARPEGGIO_LEVELS, ARPEGGIOS, VOICE_RANGES[voice])).toEqual(ARPEGGIO_LEVELS);
    expect(fitting(ARPEGGIO_LEVELS, ARPEGGIOS, wide(MIN_MEASURED_SPAN))).toEqual(['major', 'minor']);
    expect(fitting(ARPEGGIO_LEVELS, ARPEGGIOS, wide(8))).toEqual(['major', 'minor', 'majorFirst', 'minorSecond']);
    expect(fitting(ARPEGGIO_LEVELS, ARPEGGIOS, wide(9))).toEqual(ARPEGGIO_LEVELS);
  });
});

describe('the levels of Leaps', () => {
  it('both fit every voice type, and fourths the narrowest range that can be measured', () => {
    for (const voice of VOICES) expect(fitting(LEAP_LEVELS, LEAPS, VOICE_RANGES[voice])).toEqual(LEAP_LEVELS);
    for (const [width, levels] of [[MIN_MEASURED_SPAN, ['fourths']], [8, ['fourths']], [9, LEAP_LEVELS]] as const) expect(fitting(LEAP_LEVELS, LEAPS, wide(width))).toEqual(levels);
  });

  it('fifths are offered with two semitones to spare', () => {
    expect(climbable(LEAP_LEVELS, LEAPS, wide(10), 'fourths')).toEqual(['fourths']);
    expect(climbable(LEAP_LEVELS, LEAPS, wide(11), 'fourths')).toEqual(LEAP_LEVELS);
  });
});

describe('every level of every exercise', () => {
  const PATTERNS_OF: Readonly<Record<string, Pattern>> = { ...ARPEGGIOS, ...LEAPS };

  it('stays inside the safe range in every range it fits, from the first turn to the highest', () => {
    for (let width = MIN_MEASURED_SPAN; width <= 40; width++) {
      const range = wide(width);
      for (const [level, pattern] of Object.entries(PATTERNS_OF).filter(([, one]) => fits(range, one))) {
        const safe = safeRange(range, spanOf(pattern));
        for (let up = 0; up <= 40; up++) {
          const notes = patternNotes(patternRoot(range, pattern, up), pattern);
          expect(Math.min(...notes), `${level} in ${width}`).toBeGreaterThanOrEqual(safe.low);
          expect(Math.max(...notes), `${level} in ${width}`).toBeLessThanOrEqual(safe.high);
        }
      }
    }
  });
});
