import { describe, expect, it } from 'vitest';
import { VOICE_RANGES } from '../../../core/music/logic/voices';
import type { Sample } from '../../../core/singing/logic/attempt';
import { seededRng } from '../../../test/rng';
import { sing, type Singer } from '../../../test/singer';
import type { Scale } from './display';
import { initialFlow } from './flow';
import { guide, patternLines, patternNotes, patternRoot, patternRules, type PatternVerdict } from './pattern';
import { SCALE } from './scale';
import { QUICK_SCALE, SCALE_NOTE_MS } from './warmUp';

const NOTES = [52, 54, 56, 57, 59, 57, 56, 54, 52];
const FRAME = 50;
const VIEW = { top: 62, semitones: 10 };

/** The scale as sung: each note for `ms`, with a glide of one frame to the next, read every 50 ms. */
function singing(notes: readonly number[], ms: number, shift = 0): Sample[] {
  const samples: Sample[] = [];
  for (let time = 0; time < notes.length * ms; time += FRAME) {
    const i = Math.floor(time / ms);
    const next = notes[i + 1];
    const gliding = next !== undefined && (i + 1) * ms - time < FRAME;
    samples.push({ time, midi: shift + (gliding ? (notes[i]! + next) / 2 : notes[i]!) });
  }
  return samples;
}
const scaleLines = (samples: readonly Sample[], notes: readonly number[], view: Scale) => patternLines(samples, notes, QUICK_SCALE, view, true);
const drawn = (samples: readonly Sample[]) => scaleLines(samples, NOTES, VIEW).lines.map(({ path }) => path !== '');

describe('the voice over the scale of the warm-up', () => {
  // At this pace a note is too short for the segmentation of the other exercises.
  it.each([['at the pace of the guide', SCALE_NOTE_MS], ['hurried', 200], ['twice as slow', 2 * SCALE_NOTE_MS]])('is drawn over each note, %s', (_, ms) => {
    const { lines, current } = scaleLines(singing(NOTES, ms), NOTES, VIEW);
    expect(lines.every(({ path }) => path !== '')).toBe(true);
    expect(current).toBe(NOTES.length - 1);
    expect(lines.filter(({ dot }) => dot !== null)).toHaveLength(1);
  });

  it('follows the voice up and down', () => {
    for (let i = 0; i < NOTES.length; i++) {
      const now = scaleLines(singing(NOTES.slice(0, i + 1), SCALE_NOTE_MS), NOTES, VIEW);
      expect(now.current).toBe(i);
      expect(now.lines[i]!.dot).not.toBeNull();
    }
  });

  it('draws a voice an octave lower at the height of the notes', () => {
    expect(scaleLines(singing(NOTES, SCALE_NOTE_MS, -12), NOTES, VIEW).lines[0]!.path).toMatch(/^M0 100L/);
  });

  it('leaves out the way from a note to the next one', () => {
    for (const line of scaleLines(singing(NOTES, SCALE_NOTE_MS), NOTES, VIEW).lines) {
      const heights = [...line.path.matchAll(/[ML][\d.]+ ([\d.]+)/g)].map(([, y]) => Number(y));
      expect(Math.max(...heights) - Math.min(...heights)).toBe(0);
    }
  });

  it('leaves out a slow way too, and keeps the dot with the voice', () => {
    const slow = [0.05, 0.15, 0.5, 0.85, 0.95].map((way) => 52 + 2 * way);
    const up = [...Array(8).fill(52), ...slow, ...Array(8).fill(54)].map((midi: number, i): Sample => ({ time: i * FRAME, midi }));
    const [first, second] = scaleLines(up, NOTES, VIEW).lines.map(({ path }) => [...path.matchAll(/[ML][\d.]+ ([\d.]+)/g)].map(([, y]) => Number(y)));
    // One is a tenth of a semitone.
    expect(Math.min(...first!)).toBeGreaterThanOrEqual(97.5);
    expect(Math.max(...second!)).toBeLessThanOrEqual(82.5);
    const sharp = [...Array(8).fill(52), 52.5].map((midi: number, i): Sample => ({ time: i * FRAME, midi }));
    expect(scaleLines(sharp, NOTES, VIEW).lines[0]!.dot!.y).toBe(95);
  });

  it('stays on a note through a slip, and draws nothing in silence', () => {
    const held = singing([52, 52, 52], SCALE_NOTE_MS).map((s, i) => (i === 5 ? { ...s, midi: 53.4 } : s));
    expect(scaleLines(held, NOTES, VIEW).current).toBe(0);
    expect(drawn([{ time: 0, midi: null }])).toEqual(NOTES.map(() => false));
  });
});

/** A voice with a little of everything: what a player who sings well sounds like. */
const REAL: Partial<Singer> = { vibrato: 40, scoop: 50, slideMs: 100, wobble: 10, breathy: 0.05, dropped: 0.05 };
const SEEDS = Array.from({ length: 25 }, (_, i) => i + 1);

/** What is said of the scale sung `how`, once for each seed. */
function judged(how: Partial<Singer>, sung: readonly number[] = NOTES, pattern = SCALE): PatternVerdict[] {
  const rules = patternRules(pattern, () => NOTES);
  return SEEDS.map((seed) => rules.judge(sing(sung, how, seededRng(seed)), initialFlow()).verdict);
}
const landed = (verdicts: readonly PatternVerdict[]) => verdicts.filter(({ kind }) => kind === 'landed').length / verdicts.length;
const said = (verdicts: readonly PatternVerdict[]) => [...new Set(verdicts.map(({ kind, worst }) => (worst === null ? kind : `${kind} ${worst + 1}`)))];

describe('the scale as an exercise', () => {
  it('is 1-2-3-4-5-4-3-2-1 in major from the same start note as Arpeggios, one note a beat in one breath', () => {
    expect(patternNotes(patternRoot(VOICE_RANGES.T, SCALE, 0), SCALE)).toEqual(NOTES);
    const { at, duration } = guide(NOTES, SCALE).at(-1)!;
    expect(guide(NOTES, SCALE)[1]!.at).toBeCloseTo(0.68, 2);
    expect(at + duration).toBeLessThan(7);
  });
});

describe('judging a scale', () => {
  it.each([
    ['in time', {}],
    ['with everything a real voice does', REAL],
    ['with a wide vibrato', { vibrato: 70 }],
    ['with a wide, slow vibrato', { vibrato: 70, rate: 4.5 }],
    ['scooping into every note', { scoop: 200, scoopMs: 200 }],
    ['sliding from note to note', { slideMs: 300 }],
    ['staccato', { restMs: 150 }],
    ['breathy', { breathy: 0.25 }],
    ['on a busy phone', { dropped: 0.25 }],
    ['with readings an octave off', { slips: 0.03 }],
    ['a little flat', { cents: -30 }],
    ['a little sharp', { cents: 30 }],
    // Only 55 cents between the 3 and the 4.
    ['with the semitone narrow', { cents: [0, 20, 25, -20, 20, -20, 25, 0, 0] }],
    ['twice as fast as the guide', { noteMs: 300, vibrato: 30, scoop: 40, slideMs: 80 }],
    ['twice as slow', { ...REAL, noteMs: 1300 }],
    ['unevenly', { noteMs: [900, 500, 450, 800, 1000, 500, 400, 600, 900] }],
    ['an octave lower', { ...REAL, cents: -1200 }],
  ] as [string, Partial<Singer>][])('lands in tune, sung %s', (_, how) => {
    expect(landed(judged(how))).toBe(1);
  });

  /** Why the scale is not judged as Arpeggios are: cut into stable notes, these voices are often short of one. */
  it.each([
    ['a wide vibrato', { vibrato: 70 }, 0.75],
    ['a narrow semitone', { cents: [0, 20, 25, -20, 20, -20, 25, 0, 0] }, 0.1],
    ['a fast singer', { noteMs: 300, vibrato: 30, scoop: 40, slideMs: 80 }, 0.1],
  ] as [string, Partial<Singer>, number][])('needs each reading matched by itself: %s', (_, how, most) => {
    expect(landed(judged(how, NOTES, { ...SCALE, stepwise: false }))).toBeLessThan(most);
  });

  const LEGATO: Partial<Singer> = { vibrato: 30, scoop: 40, slideMs: 100 };
  const without = (i: number) => NOTES.filter((_, at) => at !== i);
  it.each([
    ['without the 2', without(1), LEGATO],
    ['without the 3', without(2), LEGATO],
    ['without the 4', without(3), LEGATO],
    ['without the 4 on the way down', without(5), LEGATO],
    ['without the last 1', without(8), LEGATO],
    ['sliding slowly over the 3', without(2), { slideMs: 600 }],
    ['sliding more slowly still', without(2), { noteMs: 1200, slideMs: 800 }],
    ['only up', NOTES.slice(0, 5), LEGATO],
    ['a fourth too low', NOTES.map((midi) => midi - 5), LEGATO],
    ['a fourth too high', NOTES.map((midi) => midi + 5), LEGATO],
    ['a semitone too low', NOTES.map((midi) => midi - 1), LEGATO],
    ['a tone too low', NOTES.map((midi) => midi - 2), LEGATO],
    ['on one note', NOTES.map(() => NOTES[0]!), LEGATO],
    ['as an arpeggio', [52, 56, 59, 56, 52], LEGATO],
    ['as one long glide', [52, 59, 59, 52], { noteMs: [100, 3000, 3000, 100], slideMs: 3000 }],
  ] as [string, number[], Partial<Singer>][])('is not landed %s, and is heard again', (_, sung, how) => {
    expect(said(judged(how, sung))).toEqual(['most']);
  });

  it('names the low 3 of a minor scale', () => {
    const minor = [52, 54, 55, 57, 59, 57, 55, 54, 52];
    for (const verdict of said(judged(LEGATO, minor))) expect(['low 3', 'low 7']).toContain(verdict);
    expect(said(judged(LEGATO, [...minor.slice(0, 6), ...NOTES.slice(6)]))).toEqual(['low 3']);
  });

  it.each([
    [2, -60, 'low 3'], [3, 60, 'high 4'], [4, -60, 'low 5'], [4, 60, 'high 5'],
    // Towards the neighbour a semitone away.
    [2, 48, 'high 3'], [3, -48, 'low 4'],
  ] as const)('names the note off: %i by %i cents', (off, cents, sentence) => {
    expect(said(judged(LEGATO, NOTES.map((midi, i) => (i === off ? midi + cents / 100 : midi))))).toEqual([sentence]);
  });

  it('shows what it heard: the voice over all nine, and a low 3 at its height', () => {
    const low = NOTES.map((midi, i) => (i === 2 ? 55 : midi));
    const { lines } = patternLines(sing(low, { slideMs: 100 }, seededRng(1)), NOTES, SCALE, VIEW, false);
    expect(lines.every(({ path, dot }) => path !== '' && dot === null)).toBe(true);
    // Seven semitones under the top, of ten.
    expect(lines[2]!.path).toContain('L50 70L');
  });
});
