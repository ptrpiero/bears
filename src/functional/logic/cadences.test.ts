import { describe, expect, it } from 'vitest';
import { seededRng } from '../../test/rng';
import { CADENCE_IDS, CADENCE_POSITIONS, cadencesOf, pickCadence, voiceCadence, type CadenceId } from './cadences';
import { degreeOfMidi, TONICS } from './keys';

const variants = CADENCE_IDS.flatMap((id) => CADENCE_POSITIONS.map((position) => ({ id, position })));

/** The degrees heard in a voiced cadence, in scale order. */
const degreesHeard = (id: CadenceId, tonic: number) =>
  [...new Set(CADENCE_POSITIONS.flatMap((p) => voiceCadence(id, p, tonic).flat()).map((m) => degreeOfMidi(m, tonic)))].sort();

describe('cadences', () => {
  it('voices the major cadences as in the musicologist table (C major)', () => {
    expect(voiceCadence('M-IVVI', 'A', 60)).toEqual([[48, 64, 67, 72], [53, 65, 69, 72], [55, 62, 67, 71], [48, 64, 67, 72]]);
    expect(voiceCadence('M-IVVI', 'B', 60)).toEqual([[48, 60, 64, 67], [53, 60, 65, 69], [55, 59, 62, 67], [48, 60, 64, 67]]);
    expect(voiceCadence('M-iiVI', 'A', 60)).toEqual([[48, 64, 67, 72], [53, 65, 69, 74], [55, 62, 67, 71], [48, 64, 67, 72]]);
    expect(voiceCadence('M-iiVI', 'B', 60)).toEqual([[48, 60, 64, 67], [53, 62, 65, 69], [55, 59, 62, 67], [48, 60, 64, 67]]);
    expect(voiceCadence('M-V7I', 'A', 60)).toEqual([[48, 64, 67, 72], [55, 65, 67, 71], [48, 64, 67, 72]]);
    expect(voiceCadence('M-V7I', 'B', 60)).toEqual([[48, 60, 64, 67], [55, 59, 65, 67], [48, 60, 64, 67]]);
  });

  it('starts and ends every cadence on the tonic triad with the tonic in the bass', () => {
    for (const tonic of TONICS) {
      for (const { id, position } of variants) {
        const chords = voiceCadence(id, position, tonic);
        for (const chord of [chords[0], chords.at(-1)]) {
          expect(chord?.[0]).toBe(tonic - 12);
          expect(new Set(chord?.map((m) => degreeOfMidi(m, tonic)))).toEqual(new Set(['1', '3', '5']));
        }
      }
    }
  });

  it('ends position A with 1 and position B with 5 in the soprano', () => {
    for (const tonic of TONICS) {
      for (const id of CADENCE_IDS) {
        expect(voiceCadence(id, 'A', tonic).at(-1)?.at(-1)).toBe(tonic + 12);
        expect(voiceCadence(id, 'B', tonic).at(-1)?.at(-1)).toBe(tonic + 7);
      }
    }
  });

  it('contains degrees 4 and 7 in every cadence and position', () => {
    for (const { id, position } of variants) {
      const degrees = voiceCadence(id, position, 60).flat().map((m) => degreeOfMidi(m, 60));
      expect(degrees).toContain('4');
      expect(degrees).toContain('7');
    }
  });

  it('uses all seven degrees except in I-V7-I, which omits 2 and 6', () => {
    expect(degreesHeard('M-IVVI', 62)).toEqual(['1', '2', '3', '4', '5', '6', '7']);
    expect(degreesHeard('M-iiVI', 62)).toEqual(['1', '2', '3', '4', '5', '6', '7']);
    expect(degreesHeard('M-V7I', 62)).toEqual(['1', '3', '4', '5', '7']);
  });

  it('keeps the bass in T-12…T-5 and the upper voices in T-1…T+14, four voices low to high', () => {
    for (const tonic of TONICS) {
      for (const { id, position } of variants) {
        for (const [bass, ...upper] of voiceCadence(id, position, tonic)) {
          expect(upper).toHaveLength(3);
          expect(bass! - tonic).toBeGreaterThanOrEqual(-12);
          expect(bass! - tonic).toBeLessThanOrEqual(-5);
          for (const m of upper) {
            expect(m - tonic).toBeGreaterThanOrEqual(-1);
            expect(m - tonic).toBeLessThanOrEqual(14);
            expect(m).toBeGreaterThan(bass!);
          }
          expect([...upper].sort((a, b) => a - b)).toEqual(upper);
        }
      }
    }
  });

  it('picks each cadence at least 20% and both positions over 300 seeded rounds', () => {
    const rng = seededRng(7);
    const cadences = new Map<string, number>();
    const positions = new Map<string, number>();
    for (let i = 0; i < 300; i++) {
      const { cadenceId, position } = pickCadence('major', rng);
      cadences.set(cadenceId, (cadences.get(cadenceId) ?? 0) + 1);
      positions.set(position, (positions.get(position) ?? 0) + 1);
    }
    expect([...cadences.keys()].sort()).toEqual([...CADENCE_IDS].sort());
    for (const count of cadences.values()) expect(count / 300).toBeGreaterThanOrEqual(0.2);
    for (const position of CADENCE_POSITIONS) expect(positions.get(position)! / 300).toBeGreaterThanOrEqual(0.35);
  });

  it('has only major cadences in phase 1', () => {
    expect(cadencesOf('major').map((c) => c.id)).toEqual([...CADENCE_IDS]);
    expect(cadencesOf('minor')).toEqual([]);
  });
});
