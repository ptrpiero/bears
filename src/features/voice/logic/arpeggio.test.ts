import { describe, expect, it } from 'vitest';
import { VOICE_RANGES } from '../../../core/music/logic/voices';
import type { Sample } from '../../../core/singing/logic/attempt';
import { seededRng } from '../../../test/rng';
import { sing, type Singer } from '../../../test/singer';
import { ARPEGGIOS } from './arpeggio';
import { ARPEGGIO_LEVELS } from './data';
import { initialFlow, type Flow } from './flow';
import { safeRange, type TimedNote } from './notes';
import { byEar, climbed, comparison, guide, inTime, patternLines, patternNotes, patternRoot, patternRules, spanOf, type Pattern, type PatternVerdict } from './pattern';

const ROOT = 52;
const MAJOR = ARPEGGIOS.major;
const NOTES = patternNotes(ROOT, MAJOR);
const FRAME = 50;

/** A voice, one frame every 50 ms: each part lasts `ms` on a pitch (a pair glides, null is silence). */
type Part = [midi: number | null | [number, number], ms: number];
function voice(...parts: Part[]): Sample[] {
  const samples: Sample[] = [];
  let time = 10_000;
  for (const [midi, ms] of parts) {
    for (let at = 0; at < ms; at += FRAME, time += FRAME) {
      samples.push({ time, midi: Array.isArray(midi) ? midi[0] + ((midi[1] - midi[0]) * at) / ms : midi });
    }
  }
  return samples;
}
/** The five notes, each `cents` away from where it should be and `ms` long, legato. */
const sung = (cents: readonly number[], ms: readonly number[] = [1000, 1000, 1000, 1000, 2000]): Part[] =>
  NOTES.map((midi, i): Part => [midi + (cents[i] ?? 0) / 100, ms[i]!]);
const judgeOn = (notes: readonly number[], parts: Part[]): { landed: boolean; verdict: PatternVerdict } =>
  patternRules(MAJOR, () => notes).judge(voice(...parts), initialFlow());
const judge = (parts: Part[]) => judgeOn(NOTES, parts);

describe('judging an arpeggio', () => {
  it('is 1-3-5-3-1 in major', () => {
    expect(NOTES).toEqual([52, 56, 59, 56, 52]);
  });

  it('lands with all five in tune, up to exactly 35 cents either way', () => {
    expect(judge(sung([0, 0, 0, 0, 0]))).toMatchObject({ landed: true, verdict: { kind: 'landed', octave: 0 } });
    expect(judge(sung([35, -35, 35, -35, 35])).landed).toBe(true);
  });

  it.each([
    [[0, -36, 0, 0, 0], 'low', 1],
    [[36, 0, 0, 0, 0], 'high', 0],
    [[0, 0, 0, 0, -36], 'low', 4],
    [[0, 0, 60, -80, 0], 'low', 3],
    [[0, 0, 90, -80, 0], 'high', 2],
    // As low as the 1: still the first 3.
    [[0, -250, 0, 0, 0], 'low', 1],
  ] as const)('names the note furthest off with one or two off: %j', (cents, kind, worst) => {
    expect(judge(sung(cents))).toMatchObject({ landed: false, verdict: { kind, worst } });
  });

  it('asks to hear it again with three off, or with fewer than five notes', () => {
    expect(judge(sung([40, 0, -40, 0, 40])).verdict.kind).toBe('most');
    expect(judge(sung([0, 0, 0, 0, 0]).slice(0, 4)).verdict.kind).toBe('most');
    // A voice too broken for a single note.
    expect(judge([[52, 200], [56, 200], [59, 200]]).verdict).toMatchObject({ kind: 'most', sung: [] });
  });

  it.each([-24, -12, 12, 24])('counts in another octave, the same for all five (%i semitones)', (shift) => {
    const moved = sung([0, 20, 0, -20, 0]).map(([midi, ms]): Part => [(midi as number) + shift, ms]);
    expect(judge(moved)).toMatchObject({ landed: true, verdict: { octave: shift / 12 } });
  });

  it('does not forgive an octave to one note alone, and tells it from a note only far off', () => {
    const verdictOf = (cents: number) => judge(sung([0, 0, cents, 0, 0]));
    expect(verdictOf(-1200)).toMatchObject({ landed: false, verdict: { kind: 'low', worst: 2, octave: 0, miss: 'octave' } });
    expect(verdictOf(-1120).verdict.miss).toBe('octave');
    expect(verdictOf(1200)).toMatchObject({ verdict: { kind: 'high', miss: 'octave' } });
    expect([0, -60, -75, 100, -700].map((cents) => verdictOf(cents).verdict.miss)).toEqual([null, 'little', 'another', 'another', 'another']);
  });

  it.each([
    ['slow', [1900, 1900, 1900, 1900, 3000]],
    ['rushed', [300, 300, 300, 300, 300]],
    ['uneven', [300, 2500, 350, 1400, 300]],
  ])('does not judge the time: %s', (_, ms) => {
    expect(judge(sung([0, 0, 0, 0, 0], ms)).landed).toBe(true);
    expect(judge(sung([0, 0, -50, 0, 0], ms)).verdict).toMatchObject({ kind: 'low', worst: 2 });
  });

  it('takes the middle pitch of each note: consonants, glides, scoops and a vibrato do not move it', () => {
    const gaps = sung([0, 0, 0, 0, 0]).flatMap((part): Part[] => [part, [null, 300]]);
    expect(judge(gaps).landed).toBe(true);
    expect(judge([[52, 900], [[52, 56], 200], [56, 900], [[56, 59], 200], [59, 900], [56, 900], [52, 900]]).landed).toBe(true);
    expect(judge([[52, 900], [54, 300], [56, 900], [59, 900], [57.5, 300], [56, 900], [52, 900]]).landed).toBe(true);
    // Broken in two halfway: still one note.
    expect(judge([[52, 900], [56, 500], [null, 300], [56, 500], [59, 900], [56, 900], [52, 900]]).landed).toBe(true);
    const wave = NOTES.flatMap((midi) => Array.from({ length: 20 }, (_, i): Part => [midi + 0.6 * Math.sin((2 * Math.PI * 5.5 * i * FRAME) / 1000), FRAME]));
    expect(judge(wave).landed).toBe(true);
  });

  it('gives Compare the five pitches, in the octave of the notes', () => {
    const low = sung([0, -50, 0, 0, 0]).map(([midi, ms]): Part => [(midi as number) - 12, ms]);
    const { verdict } = judge(low);
    expect(verdict.sung.map((midi) => Math.round(midi * 100) / 100)).toEqual([52, 55.5, 59, 56, 52]);
  });

  it('judges minor on its flat 3', () => {
    const minor = patternNotes(ROOT, ARPEGGIOS.minor);
    expect(minor).toEqual([52, 55, 59, 55, 52]);
    expect(judgeOn(minor, minor.map((midi): Part => [midi, 600])).landed).toBe(true);
    expect(judgeOn(minor, sung([0, 0, 0, 0, 0])).verdict).toMatchObject({ kind: 'high' });
  });
});

describe('the voice over the notes', () => {
  const scale = { top: 60, semitones: 10 };
  const lines = (samples: Sample[], live: boolean) => patternLines(samples, NOTES, MAJOR, scale, live);
  const drawn = (samples: Sample[], live: boolean) => lines(samples, live).lines.map(({ path }) => path !== '');

  it('draws each note over its own, whatever its length', () => {
    const result = lines(voice(...sung([0, 0, 0, 0, 0], [300, 2000, 400, 900, 500])), false);
    for (const [i, { path }] of result.lines.entries()) {
      expect(path, `note ${i}`).toMatch(/^M0 /);
      expect(path, `note ${i}`).toMatch(/L100 [\d.]+$/);
    }
    expect(result.lines[0]!.path).toMatch(/^M0 80L/);
    expect(result.lines[2]!.path).toMatch(/^M0 10L/);
  });

  /** A voice slides from note to note: the slide is not in the picture of either. */
  it.each([['quick', [0.15, 0.85]], ['slow', [0.02, 0.08, 0.3, 0.7, 0.92, 0.98]]])('leaves out a %s slide to the next note', (_, slide) => {
    // It leaves a note gently and reaches the next one gently.
    const slides = NOTES.flatMap((midi, i): Part[] => [
      ...(i === 0 ? [] : slide.map((way): Part => [NOTES[i - 1]! + way * (midi - NOTES[i - 1]!), FRAME])),
      [midi, 800],
    ]);
    const heights = (path: string) => [...path.matchAll(/[ML][\d.]+ ([\d.]+)/g)].map(([, y]) => Number(y));
    for (const live of [false, true]) {
      for (const [i, { path }] of lines(voice(...slides), live).lines.entries()) {
        const middle = ((scale.top - NOTES[i]!) / scale.semitones) * 100;
        const furthest = Math.max(...heights(path).map((y) => Math.abs(y - middle)));
        // One is a tenth of a semitone.
        expect(furthest, `note ${i}`).toBeLessThanOrEqual(2.5);
        expect(path, `note ${i}`).toMatch(/^M0 /);
      }
    }
  });

  it('still shows a note that starts low and is then put right', () => {
    const [first] = lines(voice([51, 400], [52, 1000], [56, 1000], [59, 1000], [56, 1000], [52, 1000]), false).lines;
    expect(first!.path).toMatch(/^M0 90L/);
    expect(first!.path).toMatch(/L100 80$/);
  });

  it('still shows a note that drifts, and the dot where the voice is now', () => {
    const drift = Array.from({ length: 20 }, (_, i): Part => [51.5 + i / 20, FRAME]);
    const heights = [...lines(voice(...drift), true).lines[0]!.path.matchAll(/ ([\d.]+)/g)].map(([, y]) => Number(y));
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(6);
    expect(lines(voice([52, 1000], [52.5, 200]), true).lines[0]!.dot!.y).toBe(75);
  });

  it('moves the whole voice by one octave', () => {
    const low = lines(voice(...sung([0, 0, 0, 0, 0]).map(([midi, ms]): Part => [(midi as number) - 12, ms])), false);
    expect(low.lines[0]!.path).toMatch(/^M0 80L/);
  });

  it('follows the voice note by note, with one dot where it is now', () => {
    const now = lines(voice([52, 1000], [56, 500]), true);
    expect(drawn(voice([52, 1000], [56, 500]), true)).toEqual([true, true, false, false, false]);
    expect(now.current).toBe(1);
    // Half of the beat has gone by; the note before fills its place.
    expect(now.lines[1]!.dot!.x).toBeCloseTo(45, 0);
    expect(now.lines[0]!.dot).toBeNull();
    expect(now.lines[0]!.path).toMatch(/L100 80$/);
  });

  it('knows the next note soon, even far too low, and stays on the same one through a slip', () => {
    expect(lines(voice([52, 1000], [55, 150]), true).current).toBe(1);
    expect(lines(voice([52, 1000], [54, 400]), true).current).toBe(1);
    expect(lines(voice([52, 1000], [56, 1000], [59, 1000], [56, 150]), true).current).toBe(3);
    expect(lines(voice([52, 1000], [56, 50]), true).current).toBe(0);
    expect(lines(voice([52, 600], [52.8, 400]), true).current).toBe(0);
  });

  it('keeps a slow note inside its place, and has no dot once the voice stops', () => {
    expect(lines(voice([52, 3000]), true).lines[0]!.dot!.x).toBe(100);
    expect(lines(voice([52, 1000], [null, 300]), true).lines.every(({ dot }) => dot === null)).toBe(true);
    expect(lines([], true)).toMatchObject({ current: null });
    expect(drawn([], true)).toEqual([false, false, false, false, false]);
  });
});

describe('the notes of a pattern', () => {
  it('are placed by the lowest and the span of each, not by its 1', () => {
    const { low } = VOICE_RANGES.T;
    const over: Pattern = { degrees: ['3', '5', '6', '5', '3'], tempo: 60 };
    expect(spanOf(over)).toBe(5);
    expect(patternNotes(patternRoot(VOICE_RANGES.T, over, 0), over)[0]).toBe(low + 4);
    const wide: Pattern = { degrees: ['1', '5', '2', '6', '1'], tempo: 60 };
    expect(spanOf(wide)).toBe(9);
    const { high } = safeRange(VOICE_RANGES.T, 9);
    expect(Math.max(...patternNotes(patternRoot(VOICE_RANGES.T, wide, 40), wide))).toBe(high);
  });
});

describe('the turns of an arpeggio', () => {
  const at = (turn: number, landed: boolean[], tries = 0): Flow<PatternVerdict> => ({ ...initialFlow(), phase: 'sing', turn, landed, tries });

  it('climbs a semitone after each landed turn, and only from the next one', () => {
    expect(climbed(at(0, [false, false, false]))).toBe(0);
    expect(climbed(at(0, [true, false, false]))).toBe(0);
    expect(climbed(at(1, [true, false, false]))).toBe(1);
    expect(climbed(at(2, [true, false, false]))).toBe(1);
    expect(climbed(at(3, [true, false, true, false, false, false]))).toBe(2);
  });

  it('leaves the third one to the ear, on its first try only', () => {
    expect([0, 1, 2, 3, 4, 5].map((turn) => byEar(at(turn, [])))).toEqual([false, false, true, false, false, true]);
    expect(byEar(at(2, [], 1))).toBe(false);
    expect(byEar({ ...at(2, []), phase: 'result' })).toBe(false);
  });

  it('is a beat a note and two for the last', () => {
    expect(inTime(NOTES)).toEqual([
      { midi: 52, at: 0, beats: 1 }, { midi: 56, at: 1, beats: 1 }, { midi: 59, at: 2, beats: 1 }, { midi: 56, at: 3, beats: 1 }, { midi: 52, at: 4, beats: 2 },
    ]);
  });

  it('is heard at ♩ = 60 with a little silence between two notes, and compared twice as fast after a rest of one beat', () => {
    const pace = (notes: readonly TimedNote[]) => notes.map(({ at }) => at);
    expect(guide(NOTES, MAJOR).map(({ midi }) => midi)).toEqual(NOTES);
    expect(pace(guide(NOTES, MAJOR))).toEqual([0, 1, 2, 3, 4]);
    expect(guide(NOTES, MAJOR).map(({ duration }) => duration.toFixed(2))).toEqual(['0.92', '0.92', '0.92', '0.92', '1.92']);
    const sung = NOTES.map((midi) => midi + 0.4);
    expect(comparison(sung, NOTES, MAJOR, 1).map(({ midi }) => midi)).toEqual([...sung, ...NOTES]);
    expect(pace(comparison(sung, NOTES, MAJOR, 1))).toEqual([0, 0.5, 1, 1.5, 2, 3.5, 4, 4.5, 5, 5.5]);
  });
});

describe('the inversions', () => {
  /** From C: what each level sings, as a musician writes it. */
  const FROM_C = {
    major: [60, 64, 67, 64, 60], minor: [60, 63, 67, 63, 60],
    majorFirst: [64, 67, 72, 67, 64], minorFirst: [63, 67, 72, 67, 63],
    majorSecond: [67, 72, 76, 72, 67], minorSecond: [67, 72, 75, 72, 67],
  } as const;

  it('put the 1 of the octave above over the others, and in the second the 3 too', () => {
    for (const level of ARPEGGIO_LEVELS) expect(patternNotes(60, ARPEGGIOS[level]), level).toEqual(FROM_C[level]);
    expect(ARPEGGIO_LEVELS.map((level) => spanOf(ARPEGGIOS[level]))).toEqual([7, 7, 8, 9, 9, 8]);
  });

  it('start from the same easy note as every pattern, whatever their lowest is, and take one breath', () => {
    for (const level of ARPEGGIO_LEVELS) {
      const pattern = ARPEGGIOS[level];
      const notes = patternNotes(patternRoot(VOICE_RANGES.T, pattern, 0), pattern);
      expect(notes[0], level).toBe(ROOT);
      expect(Math.min(...notes), level).toBe(ROOT);
      expect(guide(notes, pattern).map(({ at }) => at)).toEqual([0, 1, 2, 3, 4]);
    }
  });

  const NEW = ARPEGGIO_LEVELS.slice(2);
  const REAL: Partial<Singer> = { noteMs: 900, vibrato: 40, scoop: 50, slideMs: 100, wobble: 10, breathy: 0.05, dropped: 0.05 };
  const SEEDS = Array.from({ length: 25 }, (_, i) => i + 1);
  /** What is said of these notes, sung `how`, over those of a level from the same place, for 25 voices. */
  function judged(level: (typeof NEW)[number], how: Partial<Singer>, notes: readonly number[] = FROM_C[level]): string[] {
    const rules = patternRules(ARPEGGIOS[level], () => FROM_C[level]);
    return [...new Set(SEEDS.map((seed) => {
      const { landed, verdict: { kind, worst, octave, miss } } = rules.judge(sing(notes, how, seededRng(seed)), initialFlow());
      expect(landed).toBe(kind === 'landed');
      return [kind, worst !== null && worst + 1, octave !== 0 && `octave ${octave}`, miss === 'octave' && 'by an octave'].filter(Boolean).join(' ');
    }))];
  }

  describe.each(NEW)('%s', (level) => {
    const notes = FROM_C[level];

    it.each([
      ['at the pace of the guide', { noteMs: 1000 }],
      ['with everything a real voice does', REAL],
      ['with a wide vibrato', { ...REAL, vibrato: 60 }],
      ['scooping into every note', { noteMs: 900, scoop: 200, scoopMs: 200 }],
      ['sliding from note to note', { noteMs: 1000, slideMs: 400 }],
      ['staccato', { noteMs: 900, restMs: 200 }],
      ['fast', { ...REAL, noteMs: 500 }],
      ['slowly', { ...REAL, noteMs: 1500 }],
      ['a little flat', { noteMs: 900, vibrato: 20, slideMs: 100, cents: -25 }],
      ['a little sharp', { noteMs: 900, vibrato: 20, slideMs: 100, cents: 25 }],
    ] as [string, Partial<Singer>][])('lands in tune, sung %s', (_, how) => {
      expect(judged(level, how)).toEqual(['landed']);
    });

    it('lands an octave lower or higher', () => {
      expect(judged(level, { ...REAL, cents: -1200 })).toEqual(['landed octave -1']);
      expect(judged(level, { ...REAL, cents: 1200 })).toEqual(['landed octave 1']);
    });

    it('names each note a little off', () => {
      for (const off of notes.keys()) {
        const by = (cents: number) => ({ noteMs: 900, vibrato: 30, slideMs: 100, cents: notes.map((_, i) => (i === off ? cents : 0)) });
        expect(judged(level, by(-60))).toEqual([`low ${off + 1}`]);
        expect(judged(level, by(60))).toEqual([`high ${off + 1}`]);
      }
    });

    it('names the top note sung an octave too low, or too high', () => {
      const top = (shift: number) => notes.map((midi, i) => (i === 2 ? midi + shift : midi));
      expect(judged(level, REAL, top(-12))).toEqual(['low 3 by an octave']);
      expect(judged(level, REAL, top(12))).toEqual(['high 3 by an octave']);
    });

    it('never lands on the notes of another level, wherever they are sung', () => {
      for (const other of ARPEGGIO_LEVELS) {
        if (other === level) continue;
        // On the same 1, and on the same lowest note.
        for (const shift of [0, notes[0] - FROM_C[other][0]]) {
          for (const said of judged(level, REAL, FROM_C[other].map((midi) => midi + shift))) expect(said, `${other} moved by ${shift}`).not.toMatch(/^landed/);
        }
      }
    });

    it('is heard again when it is broken off, or sung on one note', () => {
      expect(judged(level, REAL, notes.slice(0, 3))).toEqual(['most']);
      expect(judged(level, REAL, notes.map(() => notes[0]))).toEqual(['most']);
      expect(judged(level, REAL, notes.map((midi) => midi - 2))).toEqual(['most']);
    });
  });

  it.each([
    ['only its inner notes', [1, 2, 3]],
    ['all but the first', [1, 2, 3, 4]],
    ['from the third on', [2, 3, 4]],
  ])('is heard again when a voice that starts right sings %s an octave too low, however short the last', (_, under) => {
    for (const level of NEW) {
      const slipped = FROM_C[level].map((midi, i) => (under.includes(i) ? midi - 12 : midi));
      for (const lastMs of [1800, 1500, 900]) {
        for (const said of judged(level, { ...REAL, noteMs: [900, 900, 900, 900, lastMs] }, slipped)) expect(said, `${level}, ${lastMs}`).toMatch(/^most/);
      }
    }
  });
});
