import { describe, expect, it } from 'vitest';
import {
  attackSchedule,
  cadenceTimbre,
  ENVELOPES,
  GAP_BETWEEN_NOTES,
  intervalNotes,
  noteRelease,
  noteSchedule,
  overlapBudget,
  partialBudget,
  playableNotes,
  scheduleTotal,
  sequenceNotes,
  type PlacedNote,
} from './envelope';
import type { Timbre } from '../settings/logic/settings';
import { MAX_PIANO_PARTIALS, releaseTime } from '../../shared/audio/piano';

/** Compares every number of a schedule or timing to 9 decimals (sums of seconds are not exact). */
function expectClose(actual: object, expected: object): void {
  expect(Object.keys(actual).sort()).toEqual(Object.keys(expected).sort());
  for (const [key, value] of Object.entries(expected)) {
    const got = (actual as Record<string, unknown>)[key];
    if (Array.isArray(value)) value.forEach((v: number, i) => expect((got as number[])[i]).toBeCloseTo(v, 9));
    else expect(got).toBeCloseTo(value as number, 9);
  }
}

describe('note schedule', () => {
  it('sine and triangle: attack, decay to the sustain level, hold, release', () => {
    expectClose(noteSchedule('sine', 1, 0.9, 0.12), { start: 1, attackEnd: 1.015, decayEnd: 1.135, releaseStart: 1.9, end: 2.02 });
    expectClose(noteSchedule('triangle', 2, 0.5, 0.12), { start: 2, attackEnd: 2.012, decayEnd: 2.132, releaseStart: 2.5, end: 2.62 });
  });

  it('a note released before its decay ends skips the decay; it always lasts at least its attack', () => {
    expectClose(noteSchedule('sine', 1, 0.1, 0.12), { start: 1, attackEnd: 1.015, releaseStart: 1.1, end: 1.22 });
    expectClose(noteSchedule('sine', 1, 0, 0.12), { start: 1, attackEnd: 1.015, releaseStart: 1.015, end: 1.135 });
  });

  it('piano: only the attack, the decay is in the partials', () => {
    expectClose(noteSchedule('piano', 0, 0.9, 0.3), { start: 0, attackEnd: 0.004, releaseStart: 0.9, end: 1.2 });
  });

  it('a held note decays to the sustain level, except the piano', () => {
    expectClose(attackSchedule('sine', 3), { start: 3, attackEnd: 3.015, decayEnd: 3.135 });
    expectClose(attackSchedule('piano', 3), { start: 3, attackEnd: 3.004 });
  });
});

describe('durations', () => {
  it('the release is by register for the piano, fixed for the other timbres', () => {
    expect(noteRelease('sine', 40)).toBe(ENVELOPES.sine.release);
    expect(noteRelease('triangle', 80)).toBe(ENVELOPES.triangle.release);
    expect(noteRelease('piano', 40)).toBe(releaseTime(40));
    expect(noteRelease('piano', 40)).toBeGreaterThan(noteRelease('piano', 80));
    expect(scheduleTotal(sequenceNotes([60], 1.44), () => 'sine')).toBeCloseTo(1.56, 9);
    expect(scheduleTotal(sequenceNotes([60], 0.9), () => 'piano')).toBeCloseTo(0.9 + releaseTime(60), 9);
  });

  function timing(notes: PlacedNote[], timbre: Timbre) {
    return {
      offsets: notes.map((n) => n.at),
      lengths: notes.map((n) => n.duration),
      total: scheduleTotal(notes, () => timbre),
    };
  }

  it('a melodic interval: the second note after the first and a gap', () => {
    expect(GAP_BETWEEN_NOTES).toBe(0.12);
    expectClose(timing(intervalNotes(60, 67, false, 0.9), 'sine'), { offsets: [0, 1.02], lengths: [0.9, 0.9], total: 2.04 });
  });

  it('a harmonic interval: both notes together, longer', () => {
    expectClose(timing(intervalNotes(60, 67, true, 0.9), 'sine'), { offsets: [0, 0], lengths: [1.44, 1.44], total: 1.56 });
  });

  it('an interval rings out until the last release ends', () => {
    expectClose(timing(intervalNotes(72, 48, false, 1), 'piano'), { offsets: [0, 1.12], lengths: [1, 1], total: 2.12 + releaseTime(48) });
  });

  it('a sequence: one note after the other, ringing out with the last note', () => {
    expectClose(timing(sequenceNotes([60, 62, 64], 0.5), 'sine'), { offsets: [0, 0.62, 1.24], lengths: [0.5, 0.5, 0.5], total: 1.86 });
    expectClose(timing(sequenceNotes([72, 48], 0.5), 'piano'), { offsets: [0, 0.62], lengths: [0.5, 0.5], total: 1.12 + releaseTime(48) });
    expect(sequenceNotes([], 0.5)).toEqual([]);
  });
});

describe('partial budget', () => {
  const MAX = MAX_PIANO_PARTIALS;
  const sine = (): Timbre => 'sine';
  const piano = (): Timbre => 'piano';
  const { release: SINE_RELEASE, attack: SINE_ATTACK } = ENVELOPES.sine;

  it('fewer piano partials as more other notes sound', () => {
    expect([0, 3].map(partialBudget)).toEqual([MAX, MAX]);
    expect([4, 7].map(partialBudget)).toEqual([7, 7]);
    expect([8, 20].map(partialBudget)).toEqual([4, 4]);
  });

  /** `count` notes at `at`, held `duration`. */
  function together(count: number, at: number, duration: number, midi = 60): PlacedNote[] {
    return Array.from({ length: count }, () => ({ midi, at, duration }));
  }

  // Musicologist §2.2: every major cadence in both positions, offsets from the tonic.
  const CADENCES = [
    [[-12, 4, 7, 12], [-7, 5, 9, 12], [-5, 2, 7, 11], [-12, 4, 7, 12]],
    [[-12, 0, 4, 7], [-7, 0, 5, 9], [-5, -1, 2, 7], [-12, 0, 4, 7]],
    [[-12, 4, 7, 12], [-7, 5, 9, 14], [-5, 2, 7, 11], [-12, 4, 7, 12]],
    [[-12, 0, 4, 7], [-7, 2, 5, 9], [-5, -1, 2, 7], [-12, 0, 4, 7]],
    [[-12, 4, 7, 12], [-5, 5, 7, 11], [-12, 4, 7, 12]],
    [[-12, 0, 4, 7], [-5, -1, 5, 7], [-12, 0, 4, 7]],
  ];
  const CHORD_S = 0.65;
  const FINAL_CHORD_S = 1.2;

  it('a piano cadence scheduled up front keeps every partial, on every tonic (sums of seconds are not exact)', () => {
    for (let tonic = 55; tonic <= 66; tonic++) {
      for (const cadence of CADENCES) {
        // each chord held 0.65 s minus its release, so its tails end as the next chord starts
        const notes = cadence.flatMap((chord, i) =>
          chord.map((offset) => {
            const midi = tonic + offset;
            const duration = i === cadence.length - 1 ? FINAL_CHORD_S : CHORD_S - releaseTime(midi);
            return { midi, at: i * CHORD_S, duration };
          }),
        );
        expect(overlapBudget(notes, piano)).toEqual(Array(notes.length).fill(MAX));
      }
    }
  });

  it('release tails still sounding at an onset count; a note that ends then does not', () => {
    // held for the whole step: the previous chord's tails overlap the next chord (3 + 4 other notes)
    const legato = [...together(4, 0, 1), ...together(4, 1, 1)];
    expect(overlapBudget(legato, sine)).toEqual([...Array(4).fill(MAX), ...Array(4).fill(partialBudget(7))]);
    const crowd = together(4, 1, 1);
    expect(overlapBudget([...together(1, 0, 1 - SINE_RELEASE), ...crowd], sine)).toEqual(Array(5).fill(MAX));
    expect(overlapBudget([...together(1, 0, 1.001 - SINE_RELEASE), ...crowd], sine)).toEqual([
      MAX,
      ...Array(4).fill(partialBudget(4)),
    ]);
  });

  it('a note lasts at least its attack, as the engine plays it', () => {
    const blip = together(1, 0, 0);
    const crowd = together(4, SINE_ATTACK + SINE_RELEASE - 0.005, 1);
    expect(overlapBudget([...blip, ...crowd], sine)).toEqual([MAX, ...Array(4).fill(partialBudget(4))]);
  });

  it('notes starting together count each other, whatever their order; later notes do not count', () => {
    const nine = together(9, 0.5, 1);
    expect(overlapBudget(nine, sine)).toEqual(Array(9).fill(partialBudget(8)));
    const first = together(1, 0, 2);
    expect(overlapBudget([...nine, ...first], sine)).toEqual([...Array(9).fill(partialBudget(9)), MAX]);
    expect(overlapBudget([...first, ...nine], sine)).toEqual([MAX, ...Array(9).fill(partialBudget(9))]);
  });

  it('each note rings out with its own timbre and register', () => {
    const notes = [...together(1, 0, 1, 40), ...together(4, 1.15, 1, 80)];
    expect(releaseTime(40)).toBeGreaterThan(0.15);
    expect(overlapBudget(notes, piano)).toEqual([MAX, ...Array(4).fill(partialBudget(4))]);
    expect(overlapBudget(notes, sine)).toEqual(Array(5).fill(MAX));
  });
});

describe('schedules', () => {
  it('the total ends with the last release to end, not with the last note listed', () => {
    const notes = [
      { midi: 48, at: 0, duration: 3 },
      { midi: 72, at: 1, duration: 0.5 },
    ];
    expect(scheduleTotal(notes, () => 'sine')).toBeCloseTo(3 + ENVELOPES.sine.release, 9);
    expect(scheduleTotal(notes, () => 'piano')).toBeCloseTo(3 + releaseTime(48), 9);
    const blip = [{ midi: 60, at: 1, duration: 0 }];
    expect(scheduleTotal(blip, () => 'sine')).toBeCloseTo(1 + ENVELOPES.sine.attack + ENVELOPES.sine.release, 9);
    expect(scheduleTotal([], () => 'sine')).toBe(0);
  });

  it('only notes with finite values and no negative time are played', () => {
    const good = [
      { midi: 60, at: 0, duration: 0 },
      { midi: 61, at: 1, duration: 0.5, gain: 0.5 },
    ];
    const bad = [
      { midi: Number.NaN, at: 0, duration: 1 },
      { midi: 60, at: Number.NaN, duration: 1 },
      { midi: 60, at: -0.1, duration: 1 },
      { midi: 60, at: 0, duration: Number.POSITIVE_INFINITY },
      { midi: 60, at: 0, duration: -1 },
      { midi: 60, at: 0, duration: 1, gain: Number.NaN },
    ];
    expect(playableNotes([...bad, ...good])).toEqual(good);
  });
});

describe('cadence', () => {
  it('a sine cadence plays as triangle; triangle and piano stay', () => {
    expect(cadenceTimbre('sine')).toBe('triangle');
    expect(cadenceTimbre('triangle')).toBe('triangle');
    expect(cadenceTimbre('piano')).toBe('piano');
  });
});
