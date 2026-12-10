import { describe, expect, it } from 'vitest';
import {
  attackSchedule,
  cadenceTimbre,
  ENVELOPES,
  GAP_BETWEEN_NOTES,
  intervalTiming,
  noteRelease,
  noteSchedule,
  noteTotal,
  overlapBudget,
  partialBudget,
  scheduleTotal,
  sequenceTiming,
  type TimedNote,
} from './envelope';
import { MAX_PIANO_PARTIALS, releaseTime } from './piano';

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
    expect(noteTotal('sine', 60, 1.44)).toBeCloseTo(1.56, 9);
    expect(noteTotal('piano', 60, 0.9)).toBeCloseTo(0.9 + releaseTime(60), 9);
  });

  it('a melodic interval: the second note after the first and a gap', () => {
    expect(GAP_BETWEEN_NOTES).toBe(0.12);
    expectClose(intervalTiming('sine', 60, 67, false, 0.9), { offsets: [0, 1.02], length: 0.9, total: 2.04 });
  });

  it('a harmonic interval: both notes together, longer', () => {
    expectClose(intervalTiming('sine', 60, 67, true, 0.9), { offsets: [0, 0], length: 1.44, total: 1.56 });
  });

  it('an interval rings out with the longer release of its two notes', () => {
    const release = releaseTime(48);
    expectClose(intervalTiming('piano', 72, 48, false, 1), { offsets: [0, 1.12], length: 1, total: 2.12 + release });
  });

  it('a sequence: one note after the other, ringing out with the last note', () => {
    expectClose(sequenceTiming('sine', [60, 62, 64], 0.5), { offsets: [0, 0.62, 1.24], total: 1.86 });
    expectClose(sequenceTiming('piano', [72, 48], 0.5), { offsets: [0, 0.62], total: 1.12 + releaseTime(48) });
    expect(sequenceTiming('sine', [], 0.5)).toEqual({ offsets: [], total: 0 });
  });
});

describe('partial budget', () => {
  it('fewer piano partials as more other notes sound', () => {
    expect([0, 3].map(partialBudget)).toEqual([MAX_PIANO_PARTIALS, MAX_PIANO_PARTIALS]);
    expect([4, 7].map(partialBudget)).toEqual([7, 7]);
    expect([8, 20].map(partialBudget)).toEqual([4, 4]);
  });

  /** Four-voice chords at the given onsets, each held as `held(i)`. */
  function chords(onsets: number[], held: (i: number) => number): TimedNote[] {
    return onsets.flatMap((at, i) => Array.from({ length: 4 }, () => ({ at, duration: held(i) })));
  }
  const release = 0.25;
  const releaseOf = (): number => release;

  it('a cadence scheduled up front does not starve its last chords', () => {
    // each chord released so that its tails end at the next onset, the last one longer
    const steps = [0, 0.75, 1.5, 2.25];
    const budgets = overlapBudget(chords(steps, (i) => (i === steps.length - 1 ? 1.2 : 0.75) - release), releaseOf);
    expect(budgets).toEqual(Array(16).fill(MAX_PIANO_PARTIALS));
  });

  it('release tails still sounding at an onset count; a note that ends exactly then does not', () => {
    // held for the whole step: the previous chord's tails overlap the next chord (3 + 4 other notes)
    expect(overlapBudget(chords([0, 1], () => 1), releaseOf)).toEqual([10, 10, 10, 10, 7, 7, 7, 7]);
    const ending = { at: 0, duration: 0.75 };
    const crowd = Array.from({ length: 4 }, () => ({ at: 1, duration: 1 }));
    expect(overlapBudget([ending, ...crowd], releaseOf)).toEqual(Array(5).fill(MAX_PIANO_PARTIALS));
  });

  it('notes starting together count each other, whatever their order; later notes do not count', () => {
    const nine = Array.from({ length: 9 }, () => ({ at: 0.5, duration: 1 }));
    expect(overlapBudget(nine, releaseOf)).toEqual(Array(9).fill(4));
    const first = { at: 0, duration: 2 };
    expect(overlapBudget([...nine, first], releaseOf)).toEqual([...Array(9).fill(4), MAX_PIANO_PARTIALS]);
    expect(overlapBudget([first, ...nine], releaseOf)).toEqual([MAX_PIANO_PARTIALS, ...Array(9).fill(4)]);
  });

  it('each note rings out with its own release', () => {
    const notes = [{ midi: 40, at: 0, duration: 1 }, ...Array.from({ length: 4 }, () => ({ midi: 80, at: 1.1, duration: 1 }))];
    expect(releaseTime(40)).toBeGreaterThan(0.1);
    expect(overlapBudget(notes, (note) => noteRelease('piano', note.midi))).toEqual([10, 7, 7, 7, 7]);
    expect(overlapBudget(notes, () => 0.05)).toEqual(Array(5).fill(MAX_PIANO_PARTIALS));
  });
});

describe('schedule total', () => {
  it('ends with the last release to end, not with the last note listed', () => {
    const notes = [
      { midi: 48, at: 0, duration: 3 },
      { midi: 72, at: 1, duration: 0.5 },
    ];
    expect(scheduleTotal(notes, () => 0.1)).toBeCloseTo(3.1, 9);
    expect(scheduleTotal(notes, (note) => noteRelease('piano', note.midi))).toBeCloseTo(3 + releaseTime(48), 9);
    expect(scheduleTotal([], () => 0.1)).toBe(0);
  });
});

describe('cadence', () => {
  it('a sine cadence plays as triangle; triangle and piano stay', () => {
    expect(cadenceTimbre('sine')).toBe('triangle');
    expect(cadenceTimbre('triangle')).toBe('triangle');
    expect(cadenceTimbre('piano')).toBe('piano');
  });
});
