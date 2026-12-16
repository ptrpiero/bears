import { describe, expect, it } from 'vitest';
import {
  END_SILENCE_MS,
  evaluateAttempt,
  GAUGE_TOLERANCES,
  gaugePosition,
  GUIDE_RANGE_CENTS,
  guideCents,
  guidePosition,
  isAttemptOver,
  MAX_ATTEMPT_MS,
  MAX_GAP_MS,
  MIN_NOTE_MS,
  NOTE_HOLD_MS,
  noteProgress,
  segmentNotes,
  SPLIT_CENTS,
  gradeForError,
  voiceLevel,
  type Sample,
} from './attempt';

const STEP = 50;

/** Samples every 50 ms: constant `midi` (or null = silence) for `ms` milliseconds from `from`. */
function hold(from: number, ms: number, midi: number | null, jitter = 0): Sample[] {
  const out: Sample[] = [];
  for (let t = from, i = 0; t < from + ms; t += STEP, i++) {
    out.push({ time: t, midi: midi === null ? null : midi + (i % 2 ? jitter : -jitter) / 100 });
  }
  return out;
}

const TARGET = 64; // major third up from C4: only the E is sung
const TOL = 25;

describe('segmentNotes', () => {
  it('splits two held notes', () => {
    const notes = segmentNotes([...hold(0, 700, 60), ...hold(700, 700, 64)]);
    expect(notes).toHaveLength(2);
    expect(notes[0]?.midi).toBeCloseTo(60, 6);
    expect(notes[1]?.midi).toBeCloseTo(64, 6);
  });

  it('discards notes that are too short and glides', () => {
    const glide: Sample[] = [];
    for (let i = 0; i <= 8; i++) glide.push({ time: 700 + i * STEP, midi: 60 + (i / 8) * 4 });
    const notes = segmentNotes([...hold(0, 700, 60), ...glide, ...hold(1150, 700, 64)]);
    expect(notes.map((n) => Math.round(n.midi))).toEqual([60, 64]);
    expect(segmentNotes(hold(0, 150, 60))).toHaveLength(0);
  });

  it('tolerates short gaps within a note but not long ones', () => {
    const short = [...hold(0, 300, 60), ...hold(300, 100, null), ...hold(400, 300, 60)];
    expect(segmentNotes(short)).toHaveLength(1);
    const long = [...hold(0, 300, 60), ...hold(300, 400, null), ...hold(700, 300, 60)];
    expect(segmentNotes(long)).toHaveLength(2);
  });

  it('is not fooled by small wobbles', () => {
    expect(segmentNotes(hold(0, 800, 60, 30))).toHaveLength(1);
  });
});

describe('noteProgress', () => {
  it('is 0 before any voice', () => {
    expect(noteProgress([], 0)).toBe(0);
    expect(noteProgress(hold(0, 500, null), 500)).toBe(0);
  });

  it('fills on the sample that reaches the hold threshold', () => {
    const half = NOTE_HOLD_MS / 2;
    expect(noteProgress(hold(0, MIN_NOTE_MS + STEP, TARGET), MIN_NOTE_MS)).toBe(MIN_NOTE_MS / NOTE_HOLD_MS);
    expect(noteProgress(hold(0, half + STEP, TARGET), half)).toBe(0.5);

    const beforeFull = [...hold(0, NOTE_HOLD_MS, TARGET), { time: NOTE_HOLD_MS - 1, midi: TARGET }];
    expect(noteProgress(beforeFull, NOTE_HOLD_MS - 1)).toBeLessThan(1);
    expect(isAttemptOver(beforeFull, NOTE_HOLD_MS - 1)).toBe(false);
    const full = [...beforeFull, { time: NOTE_HOLD_MS, midi: TARGET }];
    expect(noteProgress(full, NOTE_HOLD_MS)).toBe(1);
    expect(isAttemptOver(full, NOTE_HOLD_MS)).toBe(true);
  });

  it('is the same at different pitches, including small fluctuations', () => {
    for (const ms of [MIN_NOTE_MS, NOTE_HOLD_MS / 2, NOTE_HOLD_MS]) {
      expect(noteProgress(hold(0, ms + STEP, TARGET), ms)).toBe(
        noteProgress(hold(0, ms + STEP, TARGET + 4, 10), ms),
      );
    }
  });

  it('starts again on a pitch jump or a gap beyond MAX_GAP_MS', () => {
    const start = NOTE_HOLD_MS / 2;
    const first = hold(0, start + STEP, TARGET);
    const afterJump = [...first, ...hold(start + STEP, 2 * STEP, TARGET + (SPLIT_CENTS + 1) / 100)];
    expect(noteProgress(afterJump, start + 2 * STEP)).toBe(STEP / NOTE_HOLD_MS);
    const afterGap = [...first, { time: start + MAX_GAP_MS + 1, midi: TARGET }];
    expect(noteProgress(afterGap, start + MAX_GAP_MS + 1)).toBe(0);
  });

  it('preserves the last captured fraction during silence and discards brief sounds', () => {
    const lastVoice = NOTE_HOLD_MS / 2;
    const sung = hold(0, lastVoice + STEP, TARGET);
    const silence = { time: lastVoice + END_SILENCE_MS, midi: null };
    expect(noteProgress([...sung, silence], silence.time)).toBe(0.5);
    expect(noteProgress([...hold(0, MIN_NOTE_MS, TARGET), silence], silence.time)).toBe(0);

    // The short note after a captured one is discarded once the voice falls silent.
    const brief = [...sung, ...hold(lastVoice + STEP, MIN_NOTE_MS, TARGET + 4), silence];
    expect(noteProgress(brief, silence.time)).toBe(0.5);
    expect(segmentNotes(brief)).toHaveLength(1);
  });

  it('a gap up to MAX_GAP_MS keeps the current note going', () => {
    const lastVoice = NOTE_HOLD_MS / 2;
    const resumed = lastVoice + MAX_GAP_MS;
    const samples = [...hold(0, lastVoice + STEP, TARGET), { time: resumed, midi: TARGET }];
    expect(noteProgress(samples, resumed)).toBe(resumed / NOTE_HOLD_MS);
  });
});

describe('evaluateAttempt', () => {
  it('no note → null', () => {
    expect(evaluateAttempt([], TARGET, TOL)).toBeNull();
    expect(evaluateAttempt(hold(0, 1000, null), TARGET, TOL)).toBeNull();
  });

  it('compares the sung note with the target note', () => {
    const result = evaluateAttempt(hold(0, 800, 64.1), TARGET, TOL);
    expect(result?.errorCents).toBeCloseTo(10, 6);
    expect(result?.grade).toBe('hit');
    expect(result?.hit).toBe(true);
    expect(result?.foldedMidi).toBeCloseTo(64.1, 6);
  });

  it('the octave does not matter', () => {
    const low = evaluateAttempt(hold(0, 800, 52), TARGET, TOL);
    expect(low?.hit).toBe(true);
    expect(low?.note.midi).toBeCloseTo(52, 6);
    expect(low?.foldedMidi).toBeCloseTo(64, 6);
    expect(evaluateAttempt(hold(0, 800, 76.2), TARGET, TOL)?.hit).toBe(true);
  });

  it('wrong note → miss, with the sign of the error', () => {
    const high = evaluateAttempt(hold(0, 800, 65), TARGET, TOL);
    expect(high?.errorCents).toBeCloseTo(100, 6);
    expect(high?.hit).toBe(false);
    expect(high?.grade).toBe('miss');
    const flat = evaluateAttempt(hold(0, 800, 63.6), TARGET, TOL);
    expect(flat?.errorCents).toBeCloseTo(-40, 6);
    expect(flat?.grade).toBe('close');
  });

  it('the start note sung first is ignored', () => {
    const samples = [...hold(0, 800, 60), ...hold(900, 800, 64)];
    const result = evaluateAttempt(samples, TARGET, TOL);
    expect(result?.note.midi).toBeCloseTo(64, 6);
    expect(result?.hit).toBe(true);
  });

  it('a wrong target then corrected counts the correction', () => {
    const samples = [...hold(0, 600, 65), ...hold(700, 800, 64)];
    expect(evaluateAttempt(samples, TARGET, TOL)?.hit).toBe(true);
  });

  it('singing only the start note is not enough', () => {
    expect(evaluateAttempt(hold(0, 800, 60), TARGET, TOL)?.hit).toBe(false);
  });

  it('unison: the target note is the start note', () => {
    expect(evaluateAttempt(hold(0, 800, 48), 60, TOL)?.hit).toBe(true);
  });

  it('more tolerance, more leniency', () => {
    const samples = hold(0, 800, 64.3);
    expect(evaluateAttempt(samples, TARGET, 10)?.hit).toBe(false);
    expect(evaluateAttempt(samples, TARGET, 50)?.hit).toBe(true);
  });

  it('an error within the tolerance is a hit even with a wobbly voice and a short note', () => {
    expect(evaluateAttempt(hold(0, 300, 64.25, 30), TARGET, TOL)?.grade).toBe('hit');
  });
});

describe('guidePosition', () => {
  it('target note in the middle, in any octave', () => {
    expect(guidePosition(64, 64)).toBeCloseTo(0.5, 6);
    expect(guidePosition(52, 64)).toBeCloseTo(0.5, 6);
    expect(guidePosition(76, 64)).toBeCloseTo(0.5, 6);
  });

  it('above at the top, below at the bottom', () => {
    expect(guidePosition(65, 64)).toBeCloseTo(0.5 + 100 / (2 * GUIDE_RANGE_CENTS), 6);
    expect(guidePosition(51, 64)).toBeCloseTo(0.5 - 100 / (2 * GUIDE_RANGE_CENTS), 6);
  });

  it('beyond the lane it stays at the edge', () => {
    expect(guidePosition(69, 64)).toBe(1);
    expect(guidePosition(59.5, 64)).toBe(0);
  });
});

describe('guideCents', () => {
  it('gives back the folded error of a position inside the lane', () => {
    for (const sung of [61.5, 63.8, 64, 64.25, 66.9, 52.3, 76.6]) {
      const folded = ((((sung - 64) * 100 + 600) % 1200) + 1200) % 1200 - 600;
      expect(guideCents(guidePosition(sung, 64))).toBeCloseTo(folded, 6);
    }
  });

  it('is clamped to the range at the edges', () => {
    expect(guideCents(guidePosition(69, 64))).toBe(GUIDE_RANGE_CENTS);
    expect(guideCents(guidePosition(59.5, 64))).toBe(-GUIDE_RANGE_CENTS);
  });
});

describe('gradeForError', () => {
  it('tells hit, close and miss apart based on the tolerance', () => {
    expect(gradeForError(0, 25)).toBe('hit');
    expect(gradeForError(-25, 25)).toBe('hit');
    expect(gradeForError(26, 25)).toBe('close');
    expect(gradeForError(-50, 25)).toBe('close');
    expect(gradeForError(51, 25)).toBe('miss');
  });
});

describe('gaugePosition', () => {
  it('right note in the middle, the tolerance in proportion, the edges beyond', () => {
    expect(gaugePosition(0, 25)).toBe(0.5);
    expect(gaugePosition(25, 25)).toBeCloseTo(0.5 + 1 / (2 * GAUGE_TOLERANCES), 6);
    expect(gaugePosition(-25, 25)).toBeCloseTo(0.5 - 1 / (2 * GAUGE_TOLERANCES), 6);
    expect(gaugePosition(600, 25)).toBe(1);
    expect(gaugePosition(-600, 25)).toBe(0);
  });
});

describe('voiceLevel', () => {
  it('is clamped between 0 and 1', () => {
    expect(voiceLevel(0)).toBe(0);
    expect(voiceLevel(10)).toBe(1);
    expect(voiceLevel(0.06)).toBeCloseTo(0.5, 6);
  });
});

describe('isAttemptOver', () => {
  it('does not end before the overall limit without a qualifying note', () => {
    expect(isAttemptOver([], MAX_ATTEMPT_MS)).toBe(false);
    expect(isAttemptOver(hold(0, MIN_NOTE_MS, TARGET), END_SILENCE_MS + MIN_NOTE_MS)).toBe(false);
    expect(isAttemptOver(hold(0, END_SILENCE_MS, null), END_SILENCE_MS)).toBe(false);
  });

  it('ends at the silence threshold after a captured note', () => {
    const sung = hold(0, MIN_NOTE_MS + STEP, TARGET);
    const deadline = MIN_NOTE_MS + END_SILENCE_MS;
    expect(isAttemptOver([...sung, { time: deadline - 1, midi: null }], deadline - 1)).toBe(false);
    expect(isAttemptOver([...sung, { time: deadline, midi: null }], deadline)).toBe(true);
  });

  it.each([TARGET, TARGET + 4, TARGET - 12])('ends at NOTE_HOLD_MS for pitch %s', (midi) => {
    const earlier = hold(0, NOTE_HOLD_MS, midi, 10);
    expect(isAttemptOver(earlier, NOTE_HOLD_MS - STEP)).toBe(false);
    expect(isAttemptOver([...earlier, { time: NOTE_HOLD_MS, midi }], NOTE_HOLD_MS)).toBe(true);
  });

  it('restarts the hold after a pitch jump or a long gap', () => {
    const previousEnd = NOTE_HOLD_MS / 2;
    const prior = hold(0, previousEnd + STEP, TARGET);
    const restarted = [
      { start: previousEnd + STEP, midi: TARGET + (SPLIT_CENTS + 1) / 100 },
      { start: previousEnd + MAX_GAP_MS + 1, midi: TARGET },
    ];
    for (const { start, midi } of restarted) {
      const before = [...prior, ...hold(start, NOTE_HOLD_MS, midi)];
      expect(isAttemptOver(before, start + NOTE_HOLD_MS - STEP)).toBe(false);
      const deadline = start + NOTE_HOLD_MS;
      expect(isAttemptOver([...before, { time: deadline, midi }], deadline)).toBe(true);
    }
  });

  it('times out with silence or changing notes', () => {
    const duration = NOTE_HOLD_MS / 2;
    const varying = Array.from({ length: Math.ceil(MAX_ATTEMPT_MS / duration) },
      (_, index) => hold(index * duration, duration, TARGET + 2 * (index % 2))).flat();
    expect(isAttemptOver(varying, MAX_ATTEMPT_MS - STEP)).toBe(false);
    expect(isAttemptOver(varying, MAX_ATTEMPT_MS)).toBe(true);
    expect(isAttemptOver(hold(0, MAX_ATTEMPT_MS, null), MAX_ATTEMPT_MS)).toBe(true);
  });
});

describe('exact interval placement', () => {
  const judge = { judge: 'exact', startMidi: 60 } as const;
  const evaluate = (midi: number, target: number, tolerance = 30) =>
    evaluateAttempt(hold(0, 600, midi), target, tolerance, judge);

  it('does not center the complementary direction or a correct pitch class in the wrong octave', () => {
    expect(evaluate(55, 67)).toMatchObject({
      grade: 'close', hit: false, placement: 'otherDirection', octaveOffset: -1, errorCents: 0, displayMidi: 55,
    });
    expect(evaluate(60, 72)).toMatchObject({ grade: 'close', placement: 'octaveBelow', octaveOffset: -1 });
    expect(evaluate(60, 48)).toMatchObject({ grade: 'close', placement: 'octaveAbove', octaveOffset: 1 });
    expect(evaluate(72, 60)).toMatchObject({ grade: 'close', placement: 'octaveAbove', octaveOffset: 1 });
    expect(evaluate(72.1, 72)).toMatchObject({ grade: 'hit', placement: 'ok' });
  });

  it('uses the pitch tolerance in the target octave and rejects failed placement beyond one octave', () => {
    expect(evaluate(67.4, 67)).toMatchObject({ grade: 'close', placement: 'ok' });
    expect(evaluate(67.7, 67)).toMatchObject({ grade: 'miss', placement: 'ok' });
    expect(evaluate(55.4, 67)).toMatchObject({ grade: 'miss', placement: 'ok' });
    expect(evaluate(91, 67)).toMatchObject({ grade: 'miss', placement: 'ok', octaveOffset: 2 });
  });

  it('uses exact judgment for the live guide', () => {
    expect(guidePosition(79, 67, GUIDE_RANGE_CENTS, 'exact')).toBe(1);
    expect(guidePosition(55, 67, GUIDE_RANGE_CENTS, 'exact')).toBe(0);
    expect(guidePosition(79, 67)).toBe(0.5);
  });
});

it('keeps a normal vibrato together and splits a wide vibrato', () => {
  const vibrato = (amplitude: number): Sample[] => Array.from({ length: 201 }, (_, i) => ({
    time: i * 10,
    midi: TARGET + amplitude / 100 * Math.sin(2 * Math.PI * 5.5 * i / 100),
  }));
  const notes = segmentNotes(vibrato(60));
  expect(notes).toHaveLength(1);
  expect(Math.abs(notes[0]!.midi - TARGET) * 100).toBeLessThan(8);
  // It breaks frequently enough that no stretch survives the minimum stable-note duration.
  expect(segmentNotes(vibrato(80))).toHaveLength(0);
});
