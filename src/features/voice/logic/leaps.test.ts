import { describe, expect, it } from 'vitest';
import { VOICE_RANGES } from '../../../core/music/logic/voices';
import { seededRng } from '../../../test/rng';
import { sing, type Singer } from '../../../test/singer';
import { initialFlow } from './flow';
import { LEAPS } from './leaps';
import { comparison, guide, patternNotes, patternRoot, patternRules, spanOf, type Pattern } from './pattern';

/** From C: what each pattern sings, as a musician writes it. */
const FROM_C = { fourths: [60, 65, 62, 67, 60], fifths: [60, 67, 62, 69, 67, 60] } as const;
const OTHER = { fourths: 'fifths', fifths: 'fourths' } as const;
type Interval = keyof typeof LEAPS;
const INTERVALS = Object.keys(LEAPS) as Interval[];
/** The places of the leaps up, counted from 0: each lands on the note after it. */
const LANDINGS = [1, 3];

const REAL: Partial<Singer> = { noteMs: 900, vibrato: 40, scoop: 50, slideMs: 100, wobble: 10, breathy: 0.05, dropped: 0.05 };
const LEGATO: Partial<Singer> = { noteMs: 900, vibrato: 30, scoop: 40, slideMs: 100 };
const SEEDS = Array.from({ length: 25 }, (_, i) => i + 1);

/** What is said of these notes, sung `how`, over those of a pattern from C, once for each of 25 voices. */
function verdicts(interval: Interval, how: Partial<Singer>, notes: readonly number[] = FROM_C[interval], pattern: Pattern = LEAPS[interval]): string[] {
  const rules = patternRules(pattern, () => FROM_C[interval]);
  return SEEDS.map((seed) => {
    const { landed, verdict: { kind, worst, octave, miss } } = rules.judge(sing(notes, how, seededRng(seed)), initialFlow());
    expect(landed).toBe(kind === 'landed');
    return [kind, worst !== null && worst + 1, octave !== 0 && `octave ${octave}`, miss === 'octave' && 'by an octave'].filter(Boolean).join(' ');
  });
}
const judged = (...args: Parameters<typeof verdicts>): string[] => [...new Set(verdicts(...args))];
const landedShare = (all: readonly string[]): number => all.filter((said) => said === 'landed').length / all.length;

describe('the patterns of Leaps', () => {
  it('leap up by a perfect fourth and by a perfect fifth, and come back to the 1', () => {
    for (const interval of INTERVALS) {
      const notes = patternNotes(60, LEAPS[interval]);
      expect(notes, interval).toEqual(FROM_C[interval]);
      expect(LANDINGS.map((i) => notes[i]! - notes[i - 1]!), interval).toEqual(interval === 'fourths' ? [5, 5] : [7, 7]);
    }
    expect(INTERVALS.map((interval) => spanOf(LEAPS[interval]))).toEqual([7, 9]);
  });

  it('come down from the 6 through the 5: no leap down is wider than a fifth', () => {
    for (const interval of INTERVALS) {
      const notes = patternNotes(60, LEAPS[interval]);
      expect(Math.max(...notes.slice(1).map((midi, i) => notes[i]! - midi)), interval).toBe(7);
    }
  });

  it('start from the same easy note as the other patterns, a second a note, in one breath', () => {
    for (const interval of INTERVALS) {
      const notes = patternNotes(patternRoot(VOICE_RANGES.T, LEAPS[interval], 0), LEAPS[interval]);
      expect(Math.min(...notes), interval).toBe(52);
      const heard = guide(notes, LEAPS[interval]);
      expect(heard.map(({ at }) => at)).toEqual(notes.map((_, i) => i));
      expect(heard.at(-1)!.at + heard.at(-1)!.duration).toBeLessThan(7);
    }
  });

  it('are compared leap by leap: the missed note between its neighbours, at the pace of the guide', () => {
    const sung = FROM_C.fifths.map((midi) => midi - 0.6);
    const heard = comparison(sung, FROM_C.fifths, LEAPS.fifths, 3);
    expect(heard.map(({ midi }) => midi)).toEqual([...sung.slice(2, 5), ...FROM_C.fifths.slice(2, 5)]);
    expect(heard.map(({ at }) => at)).toEqual([0, 1, 2, 4, 5, 6]);
  });
});

describe.each(INTERVALS)('judging %s', (interval) => {
  const notes = FROM_C[interval];
  /** The notes with some of them moved by `semitones`. */
  const moved = (places: readonly number[], semitones: number) => notes.map((midi, i) => (places.includes(i) ? midi + semitones : midi));

  it.each([
    ['at the pace of the guide', { noteMs: 1000 }],
    ['with everything a real voice does', REAL],
    ['with a wide vibrato', { ...REAL, vibrato: 60 }],
    ['with a wider vibrato', { ...LEGATO, vibrato: 80 }],
    ['scooping into every note', { noteMs: 900, scoop: 200, scoopMs: 200 }],
    ['sliding from note to note', { noteMs: 1000, slideMs: 400 }],
    ['sliding slowly', { noteMs: 1000, slideMs: 600 }],
    ['staccato', { noteMs: 900, restMs: 200 }],
    ['fast', { ...REAL, noteMs: 500 }],
    ['slowly', { ...REAL, noteMs: 1500 }],
    ['a little flat', { noteMs: 900, vibrato: 20, slideMs: 100, cents: -25 }],
    ['a little sharp', { noteMs: 900, vibrato: 20, slideMs: 100, cents: 25 }],
    ['breathy', { ...REAL, breathy: 0.25 }],
    ['on a busy phone', { ...REAL, dropped: 0.25 }],
    ['with readings an octave off', { ...REAL, slips: 0.03 }],
    ['with the tone between the two highest narrow', { ...LEGATO, cents: [0, 25, 0, -25, 25, 0] }],
  ] as [string, Partial<Singer>][])('lands in tune, sung %s', (_, how) => {
    expect(judged(interval, how)).toEqual(['landed']);
  });

  it('lands when the breath ends early: the last note leads nowhere, so a short one was sung all the same', () => {
    const noteMs = notes.map((_, i) => (i === notes.length - 1 ? 400 : 1000));
    expect(judged(interval, { ...LEGATO, noteMs })).toEqual(['landed']);
  });

  it('lands an octave lower or higher, with a wide vibrato too', () => {
    for (const vibrato of [40, 60]) {
      expect(judged(interval, { ...REAL, vibrato, cents: -1200 })).toEqual(['landed octave -1']);
      expect(judged(interval, { ...REAL, vibrato, cents: 1200 })).toEqual(['landed octave 1']);
    }
  });

  /** Why both are heard reading by reading (`stepwise`), though most of their notes are far apart. */
  it.each([
    ['a wide, slow vibrato', { ...REAL, vibrato: 70, rate: 4.5 }, 0.75, 0.95],
    ['a vibrato of 80 cents', { ...LEGATO, vibrato: 80 }, 0.4, 1],
    ['a hurried voice', { noteMs: 300, vibrato: 30, scoop: 40, slideMs: 80 }, 0.1, 0.95],
  ] as [string, Partial<Singer>, number, number][])('hears %s that its stable notes alone would lose', (_, how, most, least) => {
    expect(landedShare(verdicts(interval, how, notes, { ...LEAPS[interval], stepwise: false }))).toBeLessThan(most);
    expect(landedShare(verdicts(interval, how))).toBeGreaterThanOrEqual(least);
  });

  it('names each note a little off', () => {
    for (const off of notes.keys()) {
      const by = (cents: number) => ({ noteMs: 900, vibrato: 30, slideMs: 100, cents: notes.map((_, i) => (i === off ? cents : 0)) });
      expect(judged(interval, by(-60))).toEqual([`low ${off + 1}`]);
      expect(judged(interval, by(60))).toEqual([`high ${off + 1}`]);
    }
  });

  it('names a first leap that falls short by a tone or a semitone', () => {
    for (const short of [-1, -2]) expect(judged(interval, LEGATO, moved([1], short))).toEqual(['low 2']);
  });

  it('never lands a second leap that falls short, and names it when it is a note of its own', () => {
    expect(judged(interval, LEGATO, moved([3], -1))).toEqual(['low 4']);
    // A 6 a tone short is the 5 that follows it: one long note, and nothing can be said of two.
    expect(judged(interval, LEGATO, moved([3], -2))).toEqual([interval === 'fourths' ? 'low 4' : 'most']);
    for (const how of [REAL, { ...REAL, vibrato: 60 }]) expect(landedShare(verdicts(interval, how, moved([3], -2)))).toBe(0);
  });

  it('never lands with both leaps short by a tone', () => {
    for (const how of [LEGATO, REAL]) expect(landedShare(verdicts(interval, how, moved(LANDINGS, -2)))).toBe(0);
  });

  it('never lands on the notes of the other interval', () => {
    for (const vibrato of [40, 60]) expect(landedShare(verdicts(interval, { ...REAL, vibrato }, FROM_C[OTHER[interval]]))).toBe(0);
  });

  it('names a leap to the right note in the wrong octave', () => {
    for (const place of LANDINGS) {
      expect(judged(interval, LEGATO, moved([place], -12))).toEqual([`low ${place + 1} by an octave`]);
      expect(judged(interval, LEGATO, moved([place], 12))).toEqual([`high ${place + 1} by an octave`]);
    }
  });

  it('is heard again when a voice that starts right sings the rest an octave too low, however short the last', () => {
    const rest = [...notes.keys()].slice(1);
    for (const under of [rest, rest.slice(1)]) {
      for (const lastMs of [1800, 1200, 900]) {
        const noteMs = notes.map((_, i) => (i === notes.length - 1 ? lastMs : 900));
        for (const said of judged(interval, { ...REAL, noteMs }, moved(under, -12))) expect(said, `from ${under[0]! + 1}, ${lastMs}`).toMatch(/^most/);
      }
    }
  });

  it('is heard again when a note is left out, also with a slide in its place', () => {
    for (const out of notes.keys()) {
      const without = notes.filter((_, i) => i !== out);
      expect(judged(interval, LEGATO, without), `without ${out + 1}`).toEqual(['most']);
      for (const [noteMs, slideMs] of [[1000, 600], [1500, 1000]] as const) {
        expect(landedShare(verdicts(interval, { ...LEGATO, noteMs, slideMs }, without)), `sliding over ${out + 1}`).toBe(0);
      }
    }
  });

  it('is heard again when it is broken off, sung on one note or all of it too low', () => {
    expect(judged(interval, REAL, notes.slice(0, 3))).toEqual(['most']);
    expect(judged(interval, REAL, notes.map(() => notes[0]))).toEqual(['most']);
    for (const shift of [-1, -2]) expect(judged(interval, REAL, notes.map((midi) => midi + shift))).toEqual(['most']);
  });
});
