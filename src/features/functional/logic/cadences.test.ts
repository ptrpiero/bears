import { describe, expect, it } from 'vitest';
import { seededRng } from '../../../test/rng';
import { CADENCE_IDS, CADENCE_POSITIONS, cadencesOf, fittingCadences, getCadence, pickCadence, voiceCadence, type CadenceId } from './cadences';
import { degreeOfMidi, TONIC_MAX, TONIC_MIN, TONICS } from './keys';

const variants = CADENCE_IDS.flatMap((id) => CADENCE_POSITIONS.map((position) => ({ id, position })));

/** The degrees heard in a voiced cadence, in scale order. */
const degreesHeard = (id: CadenceId, tonic: number) =>
  [...new Set(CADENCE_POSITIONS.flatMap((p) => voiceCadence(id, p, tonic).flat()).map((m) => degreeOfMidi(m, tonic)))].sort();

describe('cadences', () => {
  it('voices the major cadences as in the musicologist table', () => {
    const T = TONICS[5]!;
    const at = (...chords: number[][]) => chords.map((chord) => chord.map((offset) => T + offset));
    expect(voiceCadence('M-IVVI', 'A', T)).toEqual(at([-12, 4, 7, 12], [-7, 5, 9, 12], [-5, 2, 7, 11], [-12, 4, 7, 12]));
    expect(voiceCadence('M-IVVI', 'B', T)).toEqual(at([-12, 0, 4, 7], [-7, 0, 5, 9], [-5, -1, 2, 7], [-12, 0, 4, 7]));
    expect(voiceCadence('M-iiVI', 'A', T)).toEqual(at([-12, 4, 7, 12], [-7, 5, 9, 14], [-5, 2, 7, 11], [-12, 4, 7, 12]));
    expect(voiceCadence('M-iiVI', 'B', T)).toEqual(at([-12, 0, 4, 7], [-7, 2, 5, 9], [-5, -1, 2, 7], [-12, 0, 4, 7]));
    expect(voiceCadence('M-V7I', 'A', T)).toEqual(at([-12, 4, 7, 12], [-5, 5, 7, 11], [-12, 4, 7, 12]));
    expect(voiceCadence('M-V7I', 'B', T)).toEqual(at([-12, 0, 4, 7], [-5, -1, 5, 7], [-12, 0, 4, 7]));
  });

  it('starts and ends every cadence on the tonic triad with the tonic in the bass', () => {
    for (const tonic of TONICS) {
      for (const { id, position } of variants) {
        const chords = voiceCadence(id, position, tonic);
        for (const chord of [chords[0], chords.at(-1)]) {
          expect(chord?.[0]).toBe(tonic - 12);
          // The minor tonic chord: ♭3, never the Picardy third.
          const third = getCadence(id).mode === 'minor' ? 'b3' : '3';
          expect(new Set(chord?.map((m) => degreeOfMidi(m, tonic)))).toEqual(new Set(['1', third, '5']));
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
      const degrees = voiceCadence(id, position, TONIC_MIN).flat().map((m) => degreeOfMidi(m, TONIC_MIN));
      expect(degrees).toContain('4');
      expect(degrees).toContain('7');
    }
  });

  it('uses all seven degrees except in I-V7-I, which omits 2 and 6', () => {
    expect(degreesHeard('M-IVVI', TONIC_MAX)).toEqual(['1', '2', '3', '4', '5', '6', '7']);
    expect(degreesHeard('M-iiVI', TONIC_MAX)).toEqual(['1', '2', '3', '4', '5', '6', '7']);
    expect(degreesHeard('M-V7I', TONIC_MAX)).toEqual(['1', '3', '4', '5', '7']);
  });

  it('voices the minor cadences as in the musicologist table', () => {
    const T = TONICS[5]!;
    const at = (...chords: number[][]) => chords.map((chord) => chord.map((offset) => T + offset));
    expect(voiceCadence('m-ivVi', 'A', T)).toEqual(at([-12, 3, 7, 12], [-7, 5, 8, 12], [-5, 2, 7, 11], [-12, 3, 7, 12]));
    expect(voiceCadence('m-ivVi', 'B', T)).toEqual(at([-12, 0, 3, 7], [-7, 0, 5, 8], [-5, -1, 2, 7], [-12, 0, 3, 7]));
    expect(voiceCadence('m-iiVi', 'A', T)).toEqual(at([-12, 3, 7, 12], [-7, 5, 8, 14], [-5, 2, 7, 11], [-12, 3, 7, 12]));
    expect(voiceCadence('m-iiVi', 'B', T)).toEqual(at([-12, 0, 3, 7], [-7, 2, 5, 8], [-5, -1, 2, 7], [-12, 0, 3, 7]));
    expect(voiceCadence('m-V7i', 'A', T)).toEqual(at([-12, 3, 7, 12], [-5, 5, 7, 11], [-12, 3, 7, 12]));
    expect(voiceCadence('m-V7i', 'B', T)).toEqual(at([-12, 0, 3, 7], [-5, -1, 5, 7], [-12, 0, 3, 7]));
  });

  it('puts the harmonic-minor dominant (raised 7, never b7) in every minor cadence and no major third on the tonic', () => {
    for (const { id } of cadencesOf('minor')) {
      for (const position of CADENCE_POSITIONS) {
        const heard = voiceCadence(id, position, TONIC_MIN).flat().map((m) => degreeOfMidi(m, TONIC_MIN));
        expect(heard).toContain('7');
        expect(heard).not.toContain('b7');
        // No Picardy third, and no major-key colour: the only thirds are minor.
        expect(heard).not.toContain('3');
        expect(heard).toContain('b3');
      }
    }
  });

  it('hears 1 2 b3 4 5 b6 7 in the full minor cadences and 1 b3 4 5 7 in i-V7-i', () => {
    expect(degreesHeard('m-ivVi', TONIC_MAX)).toEqual(['1', '2', '4', '5', '7', 'b3', 'b6']);
    expect(degreesHeard('m-iiVi', TONIC_MAX)).toEqual(['1', '2', '4', '5', '7', 'b3', 'b6']);
    expect(degreesHeard('m-V7i', TONIC_MAX)).toEqual(['1', '4', '5', '7', 'b3']);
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

  it.each(['major', 'minor'] as const)('picks each %s cadence at least 20% and both positions over 300 seeded rounds', (mode) => {
    const rng = seededRng(7);
    const cadences = new Map<string, number>();
    const positions = new Map<string, number>();
    for (let i = 0; i < 300; i++) {
      const { cadenceId, position } = pickCadence(mode, rng);
      cadences.set(cadenceId, (cadences.get(cadenceId) ?? 0) + 1);
      positions.set(position, (positions.get(position) ?? 0) + 1);
    }
    expect([...cadences.keys()].sort()).toEqual(cadencesOf(mode).map((c) => c.id).sort());
    for (const count of cadences.values()) expect(count / 300).toBeGreaterThanOrEqual(0.2);
    for (const position of CADENCE_POSITIONS) expect(positions.get(position)! / 300).toBeGreaterThanOrEqual(0.35);
  });

  it('has three cadences per mode, all of them listed', () => {
    expect(cadencesOf('major').map((c) => c.id)).toEqual(['M-IVVI', 'M-iiVI', 'M-V7I']);
    expect(cadencesOf('minor').map((c) => c.id)).toEqual(['m-ivVi', 'm-iiVi', 'm-V7i']);
    expect([...CADENCE_IDS]).toEqual([...cadencesOf('major'), ...cadencesOf('minor')].map((c) => c.id));
  });

  it('fits a cadence position to a voice range by its upper voices only', () => {
    const fits = (range: { low: number; high: number }, tonic: number) => fittingCadences('major', tonic, range);
    // Position B spans T-1 … T+9: it fits a range of exactly that span; position A (up to T+14) does not.
    expect(fits({ low: 59, high: 69 }, 60)).toEqual(cadencesOf('major').map((c) => ({ cadenceId: c.id, position: 'B' })));
    // One semitone less and nothing fits.
    expect(fits({ low: 60, high: 69 }, 60)).toEqual([]);
    expect(fits({ low: 40, high: 79 }, 60)).toHaveLength(cadencesOf('major').length * CADENCE_POSITIONS.length);
    expect(fittingCadences('minor', 60, { low: 59, high: 69 }).map((c) => c.cadenceId)).toEqual(cadencesOf('minor').map((c) => c.id));
  });
});
