import { describe, expect, it } from 'vitest';
import { seededRng } from '../../../test/rng';
import { degreeOfMidi, MIN_KEY_DISTANCE, pickTonic, pickTonicAnyOctave, pitchClassDistance, TONIC_MAX, TONIC_MIN, TONICS } from './keys';

describe('keys', () => {
  it('has one tonic per pitch class, from G3 to F#4', () => {
    expect(TONICS).toHaveLength(12);
    expect(TONICS[0]).toBe(TONIC_MIN);
    expect(TONICS.at(-1)).toBe(TONIC_MAX);
    expect(new Set(TONICS.map((t) => t % 12)).size).toBe(12);
  });

  it('measures pitch-class distances around the circle', () => {
    expect(pitchClassDistance(60, 60)).toBe(0);
    expect(pitchClassDistance(60, 72)).toBe(0);
    expect(pitchClassDistance(55, 66)).toBe(1);
    expect(pitchClassDistance(60, 66)).toBe(6);
    expect(pitchClassDistance(61, 59)).toBe(2);
  });

  it('never repeats the previous key nor moves it by a semitone, over 600 seeded rounds', () => {
    const rng = seededRng(1);
    let previous: number | null = null;
    for (let i = 0; i < 600; i++) {
      const tonic = pickTonic(previous, rng);
      expect(tonic).toBeGreaterThanOrEqual(TONIC_MIN);
      expect(tonic).toBeLessThanOrEqual(TONIC_MAX);
      if (previous !== null) expect(pitchClassDistance(tonic, previous)).toBeGreaterThanOrEqual(MIN_KEY_DISTANCE);
      previous = tonic;
    }
  });

  it('treats the lowest and the highest tonic (a semitone apart in pitch class) as neighbours', () => {
    const rng = seededRng(2);
    for (let i = 0; i < 200; i++) {
      expect([TONIC_MIN, TONIC_MIN + 1, TONIC_MAX]).not.toContain(pickTonic(TONIC_MIN, rng));
      expect([TONIC_MAX - 1, TONIC_MAX, TONIC_MIN]).not.toContain(pickTonic(TONIC_MAX, rng));
    }
  });

  it('uses every pitch class as tonic at least 5% of the time over 600 seeded rounds', () => {
    const rng = seededRng(3);
    const counts = new Map<number, number>();
    let previous: number | null = null;
    for (let i = 0; i < 600; i++) {
      previous = pickTonic(previous, rng);
      counts.set(previous % 12, (counts.get(previous % 12) ?? 0) + 1);
    }
    expect(counts.size).toBe(12);
    for (const count of counts.values()) expect(count / 600).toBeGreaterThanOrEqual(0.05);
  });

  it('picks only among the given tonics, and gives way when none is far enough', () => {
    const rng = seededRng(4);
    for (let i = 0; i < 100; i++) expect([58, 62]).toContain(pickTonic(60, rng, [58, 59, 61, 62]));
    expect(pickTonic(60, rng, [60, 61])).toBeGreaterThanOrEqual(60);
  });

  it('folds notes onto their degree in a key', () => {
    expect(degreeOfMidi(60, 60)).toBe('1');
    expect(degreeOfMidi(72, 60)).toBe('1');
    expect(degreeOfMidi(55, 60)).toBe('5');
    expect(degreeOfMidi(71, 60)).toBe('7');
    expect(degreeOfMidi(62, 57)).toBe('4');
  });

  it('picks a tonic in any octave by pitch class first, with the same key rule', () => {
    // C in three octaves, D and E in one: each pitch class about a third of the time, C's octaves alike.
    const tonics = [48, 50, 52, 60, 72];
    const rng = seededRng(3);
    const counts = new Map<number, number>();
    for (let i = 0; i < 900; i++) {
      const tonic = pickTonicAnyOctave(null, rng, tonics);
      counts.set(tonic, (counts.get(tonic) ?? 0) + 1);
    }
    for (const pc of [50, 52]) expect(counts.get(pc)! / 900).toBeGreaterThan(0.28);
    for (const c of [48, 60, 72]) expect(counts.get(c)! / 900).toBeGreaterThan(0.08);
    for (let i = 0; i < 100; i++) expect(pitchClassDistance(pickTonicAnyOctave(60, rng, tonics), 60)).toBeGreaterThanOrEqual(MIN_KEY_DISTANCE);
  });
});

