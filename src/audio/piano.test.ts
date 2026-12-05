import { describe, expect, it } from 'vitest';
import { midiToFrequency } from './midi';
import {
  MAX_PIANO_PARTIALS,
  fundamentalDecay,
  inharmonicity,
  oscillatorCount,
  partialFrequency,
  pianoVoice,
  releaseTime,
} from './piano';

const SR = 48000;
const voice = (midi: number, extra: { velocity?: number; maxPartials?: number } = {}) =>
  pianoVoice(midi, midiToFrequency(midi), { sampleRate: SR, ...extra });

describe('pianoVoice', () => {
  it('stretches partials above exact harmonics (inharmonicity)', () => {
    const f0 = midiToFrequency(60);
    const { partials } = voice(60);
    const ratios = partials.map((p, i) => p.frequency / ((i + 1) * f0));
    expect(ratios[0]).toBeCloseTo(1, 9);
    ratios.slice(1).forEach((r, i) => {
      expect(r).toBeGreaterThan(1);
      // la deviazione cresce con l'ordine della parziale
      expect(r).toBeGreaterThan(ratios[i]!);
    });
  });

  it('keeps the fundamental exactly in tune and the octave partial only slightly sharp', () => {
    for (const midi of [21, 48, 60, 72, 96, 108]) {
      const f0 = midiToFrequency(midi);
      const b = inharmonicity(midi);
      expect(partialFrequency(f0, 1, b)).toBeCloseTo(f0, 9);
      const octaveCents = 1200 * Math.log2(partialFrequency(f0, 2, b) / (2 * f0));
      expect(octaveCents).toBeGreaterThan(0);
      // al Do centrale pochi cent; nell'ultima ottava (B ≈ 0.01) fino a ~25 cent, come su un pianoforte vero
      expect(octaveCents).toBeLessThan(midi <= 72 ? 5 : 30);
    }
  });

  it('normalizes partial gains to sum 1', () => {
    for (const midi of [21, 45, 60, 84, 108]) {
      const sum = voice(midi).partials.reduce((s, p) => s + p.gain, 0);
      expect(sum).toBeCloseTo(1, 6);
    }
  });

  it('never exceeds the partial cap or the Nyquist limit', () => {
    for (let midi = 21; midi <= 108; midi++) {
      const { partials } = voice(midi);
      expect(partials.length).toBeGreaterThanOrEqual(1);
      expect(partials.length).toBeLessThanOrEqual(MAX_PIANO_PARTIALS);
      for (const p of partials) expect(p.frequency).toBeLessThan(SR * 0.45);
    }
    expect(voice(40, { maxPartials: 4 }).partials).toHaveLength(4);
  });

  it('is richer in the bass than in the treble', () => {
    expect(voice(36).partials.length).toBeGreaterThan(voice(100).partials.length);
    expect(oscillatorCount(voice(60))).toBeLessThanOrEqual(MAX_PIANO_PARTIALS + 3);
  });

  it('weakens the fundamental of very low notes relative to the second partial', () => {
    const [low1, low2] = voice(24).partials;
    expect(low1!.gain).toBeLessThan(low2!.gain);
    const [mid1, mid2] = voice(60).partials;
    expect(mid1!.gain).toBeGreaterThan(mid2!.gain);
  });

  it('decays longer in the bass and faster for higher partials', () => {
    expect(fundamentalDecay(36)).toBeGreaterThan(fundamentalDecay(60));
    expect(fundamentalDecay(60)).toBeGreaterThan(fundamentalDecay(96));
    const { partials } = voice(48);
    partials.slice(1).forEach((p, i) => {
      const prev = partials[i]!;
      expect(p.sustainDecay).toBeLessThan(prev.sustainDecay);
      expect(p.promptDecay).toBeLessThan(prev.promptDecay);
    });
    for (const p of partials) expect(p.promptDecay).toBeLessThan(p.sustainDecay);
  });

  it('is brighter with a stronger touch', () => {
    const soft = voice(60, { velocity: 0.2 }).partials;
    const hard = voice(60, { velocity: 1 }).partials;
    const upper = (ps: typeof soft) => ps.slice(2).reduce((s, p) => s + p.gain, 0);
    expect(upper(hard)).toBeGreaterThan(upper(soft));
  });

  it('detunes unison strings only on low partials and not on single bass strings', () => {
    const mid = voice(60).partials;
    expect(mid[0]!.unisonDetuneCents).toBeGreaterThan(0);
    expect(mid.at(-1)!.unisonDetuneCents).toBe(0);
    expect(voice(24).partials.every((p) => p.unisonDetuneCents === 0)).toBe(true);
  });

  it('keeps the treble soft: little energy in upper partials and a lower overall level', () => {
    for (const midi of [84, 96, 108]) {
      const [fundamental, ...upper] = voice(midi).partials;
      expect(fundamental!.gain).toBeGreaterThan(0.75);
      expect(upper.every((p) => p.frequency < 6000)).toBe(true);
    }
    expect(voice(96).level).toBeLessThan(voice(60).level);
  });

  it('limits inharmonicity so upper partials do not sound bell-like', () => {
    for (let midi = 21; midi <= 108; midi++) expect(inharmonicity(midi)).toBeLessThanOrEqual(2.5e-3);
    // al Do centrale la decima parziale resta entro ~35 cent dall'armonica esatta
    const f0 = midiToFrequency(60);
    const cents = 1200 * Math.log2(partialFrequency(f0, 10, inharmonicity(60)) / (10 * f0));
    expect(cents).toBeLessThan(35);
  });

  it('releases faster in the treble', () => {
    expect(releaseTime(30)).toBeGreaterThan(releaseTime(100));
  });
});
