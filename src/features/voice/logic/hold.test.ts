import { describe, expect, it } from 'vitest';
import type { Sample } from '../../../core/singing/logic/attempt';
import { heldMs, holdRules, STEADY_CENTS, type HoldVerdict } from './hold';

const TARGET = 57;
const GOAL = 4;
const rules = holdRules(TARGET, GOAL);
const FRAME = 50;

/** A voice, one frame every 50 ms: each part lasts `ms` at `cents` from the target (a pair glides, null is silence). */
type Part = [cents: number | null | [number, number], ms: number];
function voice(...parts: Part[]): Sample[] {
  const samples: Sample[] = [];
  let time = 10_000;
  for (const [cents, ms] of parts) {
    for (let at = 0; at < ms; at += FRAME, time += FRAME) {
      const now = Array.isArray(cents) ? cents[0] + ((cents[1] - cents[0]) * at) / ms : cents;
      samples.push({ time, midi: now === null ? null : TARGET + now / 100 });
    }
  }
  return samples;
}
const long = GOAL * 1000 + FRAME;
const judge = (...parts: Part[]): { landed: boolean; verdict: HoldVerdict } => rules.judge(voice(...parts));

describe('holding a note', () => {
  it('reaches the goal after that many seconds on one note, not before', () => {
    expect(rules.reached(voice([0, GOAL * 1000]))).toBe(false);
    expect(rules.reached(voice([0, long]))).toBe(true);
  });

  it.each([
    ['on the note', 0, true, 'steady'],
    ['exactly 50 cents low', -STEADY_CENTS, true, 'steady'],
    ['exactly 50 cents high', STEADY_CENTS, true, 'steady'],
    ['51 cents low', -51, false, 'low'],
    ['51 cents high', 51, false, 'high'],
    ['an octave below', -1200, true, 'steady'],
    ['two octaves above, a little high', 2460, false, 'high'],
  ] as const)('steady %s', (_, cents, landed, kind) => {
    expect(judge([cents, long])).toMatchObject({ landed, verdict: { kind, seconds: GOAL } });
  });

  it.each([[-1200, -1], [-1180, -1], [0, 0], [40, 0], [1230, 1], [-2400, -2]])('counts in any octave, and tells which: %i cents', (cents, octave) => {
    expect(judge([cents, long])).toMatchObject({ landed: true, verdict: { octave } });
  });

  it('takes the note from where the voice settles, not from the way there', () => {
    expect(judge([[-300, 0], 300], [0, long])).toMatchObject({ landed: true, verdict: { kind: 'steady' } });
  });

  it('counts only within 50 cents of the note being sung', () => {
    expect(heldMs(voice([-30, 1000], [20, 1000]))).toBe(1950);
    expect(heldMs(voice([-30, 1000], [21, 1000]))).toBeLessThan(1000);
  });

  it('is not dragged along by a slow slide', () => {
    // 20 cents a second: any half second looks steady, the four seconds are not.
    const result = judge([[0, -160], 8000]);
    expect(rules.reached(voice([[0, -160], 8000]))).toBe(false);
    expect(result).toMatchObject({ landed: false, verdict: { kind: 'down' } });
    expect(result.verdict.seconds).toBeLessThan(GOAL);
    expect(judge([[0, 160], 8000]).verdict.kind).toBe('up');
  });

  it('goes on through a gap or a slip under 200 ms, and not through a longer one', () => {
    for (const slip of [null, 90]) {
      // Three frames away are 200 ms from the last good one to the next.
      expect(rules.reached(voice([0, 2000], [slip, 2 * FRAME], [0, 2100])), `${slip}`).toBe(true);
      expect(rules.reached(voice([0, 2000], [slip, 3 * FRAME], [0, 2100])), `${slip}`).toBe(false);
    }
  });

  it.each([4.5, 5, 5.5, 6, 6.5])('accepts a vibrato of 60 cents either way, %s times a second', (hz) => {
    for (const phase of [0, 1, 2, 3]) {
      const wave = (i: number) => 60 * Math.sin((2 * Math.PI * hz * i * FRAME) / 1000 + phase);
      const vibrato = Array.from({ length: long / FRAME + 4 }, (_, i): Part => [wave(i), FRAME]);
      expect(judge(...vibrato), `phase ${phase}`).toMatchObject({ landed: true });
    }
  });

  it('says how the longest stretch ended: a slide, or a voice that stopped', () => {
    expect(judge([0, 3000], [[-60, -150], 1000], [null, 900]).verdict).toMatchObject({ kind: 'down', seconds: 2 });
    expect(judge([0, 3100], [[60, 150], 1000]).verdict).toMatchObject({ kind: 'up', seconds: 3 });
    expect(judge([0, 2100], [null, 900]).verdict).toMatchObject({ kind: 'short', seconds: 2 });
    expect(judge([0, 2100], [null, 500], [-300, 1000]).verdict).toMatchObject({ kind: 'short', seconds: 2 });
    expect(judge([0, 400], [null, 900]).verdict).toMatchObject({ kind: 'short', seconds: 0 });
  });

  it('gives Compare the pitch to hear, in the octave of the target', () => {
    expect(judge([-1280, long]).verdict.sung).toBeCloseTo(TARGET - 0.8);
    // After a slide, where the voice ended.
    expect(judge([0, 3000], [-120, 1000]).verdict.sung).toBeCloseTo(TARGET - 1.2);
  });

  it('knows where the longest stretch began', () => {
    const samples = voice([null, 1000], [0, 500], [null, 500], [0, 2000]);
    expect(rules.judge(samples).verdict.start).toBe(samples[0]!.time + 2000);
  });
});
