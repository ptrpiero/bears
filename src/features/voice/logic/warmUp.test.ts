import { describe, expect, it } from 'vitest';
import { VOICE_RANGES, VOICES, type NoteRange } from '../../../core/music/logic/voices';
import { QUIET_AFTER_SOUND_MS } from './flow';
import { glideNote } from './glide';
import { safeRange } from './notes';
import { cueOf, initialWarmUp, progress, QUIET_HINT_MS, stepsDone, stepWarmUp, warmUpMinutes, warmUpPlan, warmUpSteps, type WarmUp, type WarmUpEvent } from './warmUp';

const TENOR = warmUpPlan(warmUpSteps(false), VOICE_RANGES.T);
/** The same with the glides. */
const GLIDING = warmUpPlan(warmUpSteps(true), VOICE_RANGES.T);
const FRAME = 50;
const cycles = (range: NoteRange, id: string) => warmUpPlan(warmUpSteps(true), range).find((step) => step.id === id)!.cycles;
/** The notes sung in each cycle. */
const sung = (range: NoteRange, id: string) => cycles(range, id).map((cycle) => cycle.flatMap((cue) => (cue.kind === 'sing' ? cue.notes?.map((n) => n.midi) ?? [] : [])));
/** The ends of the glide of each cycle. */
const glides = (range: NoteRange, id: string) => cycles(range, id).map((cycle) => cycle.flatMap((cue) => (cue.kind === 'sing' && cue.glide ? [cue.glide.low, cue.glide.high] : [])));

/** A warm-up on its clock: the sound of each Listen plays for `soundMs`; `midi` is what is sung meanwhile (null: silence). */
function player(plan = TENOR, { mic = true, soundMs = 100 } = {}) {
  let now = 1000;
  let state: WarmUp = initialWarmUp(plan);
  const send = (event: WarmUpEvent): void => {
    const before = state;
    state = stepWarmUp(plan, state, event);
    const begun = state.since !== before.since || state.phase !== before.phase;
    if (begun && state.phase === 'running' && cueOf(plan, state).kind === 'listen') send({ type: 'sounding', until: now + soundMs });
  };
  return {
    get state() { return state; },
    get now() { return now; },
    cue: () => cueOf(plan, state),
    send,
    start: () => send({ type: 'start', now, mic }),
    wait(ms: number) { now += ms; },
    run(ms: number, midi: number | null = null) {
      for (let t = 0; t < ms; t += FRAME) {
        now += FRAME;
        if (mic) send({ type: 'frame', sample: { time: now, midi } });
        send({ type: 'tick', now });
      }
    },
  };
}

describe('the plan of the warm-up', () => {
  it('leaves the lip trill and the siren out, unless the glides are on', () => {
    expect(warmUpSteps(false).map(({ id }) => id)).toEqual(['breathe', 'hum', 'scale']);
    expect(warmUpSteps(true).map(({ id }) => id)).toEqual(['breathe', 'hum', 'lips', 'siren', 'scale']);
  });

  it('has every step as long as it says', () => {
    expect(GLIDING.map(({ id, ms }) => [id, ms])).toEqual([
      ['breathe', 30_000], ['hum', 45_000], ['lips', 45_000], ['siren', 60_000], ['scale', 60_000],
    ]);
    for (const { ms, cycles } of GLIDING) expect(cycles.flat().reduce((sum, cue) => sum + cue.ms, 0)).toBe(ms);
  });

  it('counts the minutes of the steps it has', () => {
    expect(warmUpMinutes(TENOR)).toBe(2);
    expect(warmUpMinutes(GLIDING)).toBe(4);
  });

  it('trills up a fifth and back from the start note, a semitone higher each time', () => {
    expect(glides(VOICE_RANGES.T, 'lips')).toEqual([[52, 59], [53, 60], [54, 61], [55, 62], [56, 63]]);
  });

  it('glides over a fifth twice, then over the whole safe range: 4 s up, 4 s down and 3 s of rest', () => {
    expect(glides(VOICE_RANGES.T, 'siren')).toEqual([[52, 59], [52, 59], [50, 65]]);
    for (const cycle of cycles(VOICE_RANGES.T, 'siren')) {
      expect(cycle.map(({ kind }) => kind)).toEqual(['listen', 'sing', 'rest']);
      expect(cycle[1]).toMatchObject({ ms: 8000, glide: { ms: 8000 } });
      expect(cycle[2]!.ms).toBe(3000);
    }
  });

  it('breathes in for 4 and out for 6, three times', () => {
    expect(cycles(VOICE_RANGES.T, 'breathe')).toEqual(Array(3).fill([{ kind: 'in', ms: 4000 }, { kind: 'out', ms: 6000 }]));
  });

  it('hums a free note, then guide notes up by semitones from the start note (E3 for a tenor)', () => {
    expect(sung(VOICE_RANGES.T, 'hum')).toEqual([[], [52], [53], [54], [55]]);
  });

  it('sings the five-note scale five times, up two semitones and back', () => {
    const scale = [52, 54, 56, 57, 59, 57, 56, 54, 52];
    expect(sung(VOICE_RANGES.T, 'scale')).toEqual([0, 1, 2, 1, 0].map((up) => scale.map((midi) => midi + up)));
  });

  it('sings the scale at one height in the narrowest range', () => {
    const roots = sung({ low: 50, high: 57 }, 'scale').map((notes) => notes[0]);
    expect(roots).toEqual([50, 50, 50, 50, 50]);
  });

  /** Written out: the notes of the patterns of the exercises, which may be wider than a fifth, must not move these. */
  it.each([
    ['S', VOICE_RANGES.S, 64, [62, 77], 2], ['A', VOICE_RANGES.A, 59, [57, 72], 2], ['T', VOICE_RANGES.T, 52, [50, 65], 2], ['B', VOICE_RANGES.B, 44, [42, 60], 2],
    ['a narrow range', { low: 40, high: 53 }, 44, [42, 51], 0], ['the narrowest', { low: 50, high: 57 }, 50, [50, 57], 0],
  ] as [string, NoteRange, number, number[], number][])('asks %s for the same notes as ever', (_, range, start, whole, room) => {
    const up = (n: number) => start + Math.min(n, room);
    expect(sung(range, 'hum')).toEqual([[], [start], [start + 1], [start + 2], [start + 3]]);
    expect(sung(range, 'scale')).toEqual([0, 1, 2, 1, 0].map((n) => [0, 2, 4, 5, 7, 5, 4, 2, 0].map((above) => up(n) + above)));
    expect(glides(range, 'siren')).toEqual([[start, start + 7], [start, start + 7], whole]);
    expect(glides(range, 'lips')[0]).toEqual([start, start + 7]);
  });

  it('is heard before it is sung, with silence in between, and stays in the safe range whatever the range', () => {
    const ranges = [...VOICES.map((voice) => VOICE_RANGES[voice]), ...Array.from({ length: 30 }, (_, i) => ({ low: 40, high: 47 + i }))];
    for (const range of ranges) {
      const { low, high } = safeRange(range);
      for (const { cycles } of warmUpPlan(warmUpSteps(true), range)) {
        for (const cycle of cycles) {
          const [listen, sing] = cycle;
          if (listen?.kind !== 'listen') continue;
          expect(sing).toEqual({ ...listen, kind: 'sing', ms: sing!.ms });
          const { glide, notes = [] } = listen;
          const last = glide ? glideNote(glide) : notes.at(-1)!;
          expect((last.at + last.duration) * 1000).toBeLessThan(listen.ms);
          for (const { midi } of glide ? glideNote(glide).slide : notes) {
            expect(midi).toBeGreaterThanOrEqual(low);
            expect(midi).toBeLessThanOrEqual(high);
          }
        }
      }
    }
  });
});

describe('the clock of the warm-up', () => {
  it('waits for the microphone', () => {
    const p = player();
    p.run(5000);
    expect(p.state.phase).toBe('waiting');
  });

  it.each([
    ['without the glides', TENOR, ['breathe', 'hum', 'scale'], 135_000],
    ['with them', GLIDING, ['breathe', 'hum', 'lips', 'siren', 'scale'], 240_000],
  ])('runs every step to the ending on time, %s', (_, plan, ids, ms) => {
    const p = player(plan);
    p.start();
    const seen: string[] = [];
    const from = p.now;
    while (p.state.phase === 'running') {
      const { id } = plan[p.state.step]!;
      if (seen.at(-1) !== id) seen.push(id);
      p.run(FRAME, 52);
    }
    expect(seen).toEqual(ids);
    expect(p.now - from).toBe(ms);
    expect(p.state).toMatchObject({ phase: 'ended', heard: true, done: ids.map(() => true) });
  });

  it('counts the seconds of a cue and fills the step', () => {
    const p = player();
    p.start();
    p.run(2500);
    expect(p.state.second).toBe(2);
    expect(progress(TENOR, p.state)).toBeCloseTo(2 / 30);
    p.run(4000);
    expect(p.cue().kind).toBe('out');
    expect(p.state.second).toBe(2);
    expect(progress(TENOR, p.state)).toBeCloseTo(6 / 30);
  });

  it('waits for a sound that plays longer than planned: nothing sounds in the player’s turn', () => {
    const p = player(TENOR, { soundMs: 5000 });
    p.start();
    p.send({ type: 'skip', now: p.now });
    p.run(9000);
    expect(p.cue().kind).toBe('listen');
    p.run(4900);
    expect(p.cue().kind).toBe('listen');
    p.run(200);
    expect(p.cue().kind).toBe('sing');
  });

  it('stops while paused, and Resume starts the cycle again', () => {
    const p = player();
    p.start();
    p.run(15_000);
    expect(p.state).toMatchObject({ step: 0, cycle: 1, cue: 1 });
    p.send({ type: 'pause' });
    expect(p.state.phase).toBe('paused');
    p.run(60_000, 52);
    expect(p.state).toMatchObject({ phase: 'paused', step: 0, cycle: 1, heard: false });
    p.start();
    expect(p.state).toMatchObject({ phase: 'running', step: 0, cycle: 1, cue: 0, second: 0 });
  });
});

describe('the voice in the warm-up', () => {
  /** Straight into the free hum. */
  function humming(mic = true) {
    const p = player(TENOR, { mic });
    p.start();
    p.send({ type: 'skip', now: p.now });
    expect(p.cue()).toMatchObject({ kind: 'sing', notes: [] });
    return p;
  }

  it('is ignored in Breathe, in Listen and just after a sound', () => {
    const p = player(TENOR, { soundMs: 3000 });
    p.start();
    p.run(10_000, 52);
    expect(p.state).toMatchObject({ heard: false, samples: [] });
    p.send({ type: 'skip', now: p.now });
    p.run(9000);
    p.run(3000, 52);
    expect(p.cue().kind).toBe('sing');
    expect(p.state.samples).toEqual([]);
    p.run(QUIET_AFTER_SOUND_MS - FRAME, 52);
    expect(p.state.samples).toEqual([]);
    p.run(500, 52);
    expect(p.state.heard).toBe(true);
  });

  it('is told to take its time after a while without it, until it is heard', () => {
    const p = humming();
    p.run(QUIET_HINT_MS - FRAME);
    expect(p.state.quiet).toBe(false);
    p.run(FRAME);
    expect(p.state.quiet).toBe(true);
    p.run(500, 52);
    expect(p.state.quiet).toBe(false);
    p.run(QUIET_HINT_MS);
    expect(p.state.quiet, 'it was heard in this turn').toBe(false);
  });

  it('is not waited for without a microphone', () => {
    const p = humming(false);
    p.run(8000);
    expect(p.state).toMatchObject({ quiet: false, heard: false });
  });
});

describe('the voice in a glide', () => {
  /** On the player's turn of the first glide of a step. */
  function gliding(id: 'lips' | 'siren', mic = true) {
    const p = player(GLIDING, { mic });
    p.start();
    for (const { id: before } of GLIDING) {
      if (before === id) break;
      p.wait(1);
      p.send({ type: 'skip', now: p.now });
    }
    p.run(p.cue().ms);
    expect(p.cue()).toMatchObject({ kind: 'sing', glide: { low: 52 } });
    return p;
  }

  it('is never asked for in the lip trill, however long it is not heard', () => {
    const p = gliding('lips');
    for (let t = 0; t < 40_000 - FRAME; t += FRAME) {
      expect(p.state.quiet).toBe(false);
      p.run(FRAME);
    }
    expect(GLIDING[p.state.step]!.id).toBe('lips');
    p.run(FRAME);
    expect(p.state).toMatchObject({ step: 3, heard: false, done: [false, false, true, false, false] });
  });

  it('is told to take its time in the siren', () => {
    const p = gliding('siren');
    p.run(QUIET_HINT_MS);
    expect(p.state.quiet).toBe(true);
  });

  it('stays on screen in the rest that follows, and nothing more is heard', () => {
    const p = gliding('siren');
    p.run(8000, 52);
    expect(p.cue().kind).toBe('rest');
    const { samples } = p.state;
    expect(samples.length).toBeGreaterThan(100);
    p.run(2000, 60);
    expect(p.state.samples).toBe(samples);
    p.run(1000);
    expect(p.cue().kind).toBe('listen');
    expect(p.state.samples).toEqual([]);
  });
});

describe('leaving steps out', () => {
  it('goes on to the next step, which starts from its beginning, and does not count the one skipped', () => {
    const p = player();
    p.start();
    p.run(30_000);
    expect(p.state.step).toBe(1);
    p.run(10_000);
    p.send({ type: 'skip', now: p.now });
    expect(p.state).toMatchObject({ phase: 'running', step: 2, cycle: 0, cue: 0, second: 0 });
    p.run(60_000);
    expect(p.state.phase).toBe('ended');
    expect(stepsDone(p.state)).toBe(2);
  });

  it('skipping while paused stays paused, on the next step', () => {
    const p = player();
    p.start();
    p.send({ type: 'pause' });
    p.send({ type: 'skip', now: p.now });
    expect(p.state).toMatchObject({ phase: 'paused', step: 1 });
  });

  it('ends early with the steps done so far', () => {
    const p = player();
    p.start();
    p.run(31_000);
    p.send({ type: 'pause' });
    p.send({ type: 'end' });
    expect(p.state.phase).toBe('ended');
    expect(stepsDone(p.state)).toBe(1);
  });

  it('all skipped, nothing is done', () => {
    const p = player();
    p.start();
    TENOR.forEach(() => p.send({ type: 'skip', now: p.now }));
    expect(p.state.phase).toBe('ended');
    expect(stepsDone(p.state)).toBe(0);
  });

  it('an event out of place changes nothing', () => {
    const p = player();
    const waiting = p.state;
    p.send({ type: 'tick', now: 9e6 });
    p.send({ type: 'pause' });
    expect(p.state).toBe(waiting);
    p.start();
    const running = p.state;
    p.start();
    expect(p.state).toBe(running);
  });
});
