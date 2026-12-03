import { describe, expect, it } from 'vitest';
import { midiToFrequency } from '../audio/midi';
import {
  centsFromTarget,
  foldCents,
  frequencyToMidi,
  HOLD_MS,
  inTuneDuration,
  MAX_GAP_MS,
  noteName,
  pruneFrames,
  recentMedian,
  type Frame,
} from './singing';

const frames = (...items: [number, number | null][]): Frame[] => items.map(([time, cents]) => ({ time, cents }));

describe('cent e ottave', () => {
  it('converte frequenza e MIDI', () => {
    expect(frequencyToMidi(440)).toBeCloseTo(69, 6);
    expect(frequencyToMidi(midiToFrequency(52))).toBeCloseTo(52, 6);
  });

  it('foldCents riporta in (−600, 600]', () => {
    expect(foldCents(0)).toBe(0);
    expect(foldCents(1200)).toBe(0);
    expect(foldCents(-1200)).toBe(0);
    expect(foldCents(1250)).toBeCloseTo(50, 6);
    expect(foldCents(-1250)).toBeCloseTo(-50, 6);
    expect(foldCents(600)).toBe(600);
    expect(foldCents(-600)).toBe(600);
  });

  it('centsFromTarget ignora le ottave e mantiene il segno', () => {
    const target = 67;
    expect(centsFromTarget(midiToFrequency(67), target)).toBeCloseTo(0, 6);
    expect(centsFromTarget(midiToFrequency(55), target)).toBeCloseTo(0, 6); // un'ottava sotto
    expect(centsFromTarget(midiToFrequency(79), target)).toBeCloseTo(0, 6); // un'ottava sopra
    expect(centsFromTarget(midiToFrequency(67) * 2 ** (30 / 1200), target)).toBeCloseTo(30, 6);
    expect(centsFromTarget(midiToFrequency(55) * 2 ** (-30 / 1200), target)).toBeCloseTo(-30, 6);
    expect(centsFromTarget(midiToFrequency(68), target)).toBeCloseTo(100, 6);
  });
});

describe('inTuneDuration', () => {
  const tol = 25;

  it('è 0 senza frame o senza voce', () => {
    expect(inTuneDuration([], tol)).toBe(0);
    expect(inTuneDuration(frames([0, null], [50, null]), tol)).toBe(0);
  });

  it('conta una serie ininterrotta di frame intonati', () => {
    const f = frames([0, 5], [50, -10], [100, 3], [150, 0], [200, 2]);
    expect(inTuneDuration(f, tol)).toBe(200);
  });

  it('si azzera con un frame stonato recente', () => {
    expect(inTuneDuration(frames([0, 0], [50, 0], [100, 80]), tol)).toBe(0);
  });

  it('riparte dopo un frame stonato', () => {
    const f = frames([0, 0], [50, 90], [100, 0], [150, 0], [200, 0]);
    expect(inTuneDuration(f, tol)).toBe(100);
  });

  it('tollera buchi brevi ma non lunghi', () => {
    const short = frames([0, 0], [50, 0], [100, null], [150, 0], [200, 0]);
    expect(inTuneDuration(short, tol)).toBe(200);
    const long = frames([0, 0], [50, 0], [50 + MAX_GAP_MS + 60, 0], [50 + MAX_GAP_MS + 110, 0]);
    expect(inTuneDuration(long, tol)).toBe(50);
  });

  it('finisce se la voce manca da troppo', () => {
    const f = frames([0, 0], [100, 0], [200, null], [300, null], [400, null]);
    expect(inTuneDuration(f, tol)).toBe(0);
  });

  it('raggiunge HOLD_MS con una nota tenuta', () => {
    const items: [number, number][] = [];
    for (let t = 0; t <= HOLD_MS; t += 50) items.push([t, 8]);
    expect(inTuneDuration(frames(...items), tol)).toBeGreaterThanOrEqual(HOLD_MS);
  });

  it('rispetta la tolleranza richiesta', () => {
    const f = frames([0, 20], [50, 20], [100, 20]);
    expect(inTuneDuration(f, 25)).toBe(100);
    expect(inTuneDuration(f, 15)).toBe(0);
  });
});

describe('utilità', () => {
  it('pruneFrames scarta i frame vecchi', () => {
    const f = frames([0, 1], [1500, 2], [2500, 3]);
    expect(pruneFrames(f, 2500).map((x) => x.time)).toEqual([1500, 2500]);
  });

  it('recentMedian usa solo i frame con voce', () => {
    expect(recentMedian([])).toBeNull();
    expect(recentMedian(frames([0, null]))).toBeNull();
    expect(recentMedian(frames([0, 10], [1, null], [2, 30], [3, 20]), 3)).toBe(20);
    expect(recentMedian(frames([0, 10], [1, 30]), 5)).toBe(20);
  });

  it('noteName in italiano e inglese', () => {
    expect(noteName(60, 'it')).toBe('Do4');
    expect(noteName(60, 'en')).toBe('C4');
    expect(noteName(61, 'it')).toBe('Do♯4');
    expect(noteName(40, 'en')).toBe('E2');
    expect(noteName(69, 'it')).toBe('La4');
  });
});
