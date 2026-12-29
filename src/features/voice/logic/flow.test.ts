import { describe, expect, it } from 'vitest';
import { END_SILENCE_MS, MAX_ATTEMPT_MS, NO_VOICE_HINT_MS, type Sample } from '../../../core/singing/logic/attempt';
import { BREATHE_MS, initialFlow, QUIET_AFTER_SOUND_MS, step, TURNS, type Flow, type FlowEvent, type TurnRules } from './flow';

const FRAME = 50;
const LISTEN_MS = 2000;
/** Three seconds of voice reach the goal; a turn lands when all of it is on 60. */
const rules: TurnRules<number> = {
  reached: (samples) => samples.filter((s) => s.midi !== null).length * FRAME >= 3000,
  judge: (samples) => {
    const voiced = samples.filter((s) => s.midi !== null).map((s) => s.midi!);
    return { landed: voiced.every((midi) => midi === 60), verdict: voiced.length };
  },
};

/** Drives the machine on a clock of its own, one frame every 50 ms. */
function player() {
  let flow: Flow<number> = initialFlow();
  let now = 5000;
  const send = (event: FlowEvent) => {
    flow = step(flow, event, rules);
    return flow;
  };
  const run = (midi: number | null, ms: number) => {
    for (let at = 0; at < ms; at += FRAME) {
      now += FRAME;
      send({ type: 'frame', sample: { time: now, midi } });
      send({ type: 'tick', now });
    }
    return flow;
  };
  /** From Listen to the player's turn. */
  const listen = () => {
    send({ type: 'sounding', until: now + LISTEN_MS });
    run(null, LISTEN_MS + BREATHE_MS);
    expect(flow.phase).toBe('sing');
  };
  return {
    send,
    run,
    listen,
    get flow() { return flow; },
    get now() { return now; },
    start: () => send({ type: 'start', now }),
    next: () => send({ type: 'next', now }),
    retry: () => send({ type: 'retry', now }),
    pause: () => send({ type: 'pause' }),
    /** A whole try on `midi`, up to its result. */
    sing: (midi: number | null) => {
      listen();
      return midi === null ? run(null, NO_VOICE_HINT_MS) : run(midi, 3000);
    },
  };
}

describe('the exercise flow', () => {
  it('goes by itself from Listen to the result, and waits there', () => {
    const p = player();
    expect(p.flow).toMatchObject({ phase: 'ready', turn: 0 });
    p.run(60, 1000);
    expect(p.flow.phase).toBe('ready');

    p.start();
    expect(p.flow.phase).toBe('listen');
    p.run(null, 3000);
    expect(p.flow.phase, 'until the sound is known to play').toBe('listen');
    p.send({ type: 'sounding', until: p.now + LISTEN_MS });
    p.run(null, LISTEN_MS - FRAME);
    expect(p.flow.phase).toBe('listen');
    p.run(null, FRAME);
    expect(p.flow.phase).toBe('breathe');
    p.run(null, BREATHE_MS - FRAME);
    expect(p.flow.phase).toBe('breathe');
    p.run(null, FRAME);
    expect(p.flow.phase).toBe('sing');
    p.run(60, 3000);
    expect(p.flow).toMatchObject({ phase: 'result', result: { heard: true, landed: true, verdict: 60 } });
    const result = p.flow;
    p.run(60, 20_000);
    expect(p.flow).toBe(result);
  });

  it('hears nothing outside the turn', () => {
    const p = player();
    p.start();
    p.send({ type: 'sounding', until: p.now + LISTEN_MS });
    p.run(72, LISTEN_MS + BREATHE_MS);
    expect(p.flow).toMatchObject({ phase: 'sing', samples: [] });
    p.run(60, 3000);
    expect(p.flow.result?.landed).toBe(true);
  });

  it('hears nothing for a moment after a sound, however short the breath', () => {
    const p = player();
    p.start();
    const until = p.now + LISTEN_MS;
    p.send({ type: 'sounding', until });
    // The clock was held up: Your turn opens right after the sound.
    const frame = (time: number): FlowEvent => ({ type: 'frame', sample: { time, midi: 60 } });
    p.send({ type: 'tick', now: until });
    p.send({ type: 'tick', now: until + BREATHE_MS });
    p.send(frame(until + QUIET_AFTER_SOUND_MS - 1));
    expect(p.flow.samples).toEqual([]);
    p.send(frame(until + QUIET_AFTER_SOUND_MS));
    expect(p.flow.samples).toHaveLength(1);
  });

  it('ends a turn on the silence after a voice', () => {
    const p = player();
    p.start();
    p.listen();
    p.run(60, 1000);
    p.run(null, END_SILENCE_MS - FRAME);
    expect(p.flow.phase).toBe('sing');
    p.run(null, FRAME);
    expect(p.flow).toMatchObject({ phase: 'result', result: { heard: true } });
  });

  it('never takes missing frames for a silence: the clock alone ends no turn, whatever was sung', () => {
    const p = player();
    const deaf = (ms: number) => {
      for (let at = FRAME; at <= ms; at += FRAME) p.send({ type: 'tick', now: p.now + at });
    };
    p.start();
    p.listen();
    const silent = p.flow;
    deaf(2 * NO_VOICE_HINT_MS);
    expect(p.flow).toBe(silent);
    p.run(60, 1000);
    const singing = p.flow;
    deaf(2 * MAX_ATTEMPT_MS);
    expect(p.flow).toBe(singing);
    p.pause();
    expect(p.flow).toMatchObject({ phase: 'paused', tries: 0, samples: [], result: null });
  });

  it('ends a turn that goes on for too long, counted from the first voice', () => {
    const p = player();
    p.start();
    p.listen();
    p.run(null, 3000);
    for (let i = 0; p.flow.phase === 'sing' && i < 1000; i++) p.run(i % 8 ? null : 60, FRAME);
    const first = p.flow.samples.find((s: Sample) => s.midi !== null)!;
    expect(p.now - first.time).toBe(MAX_ATTEMPT_MS);
    expect(p.flow.phase).toBe('result');
  });

  it('says that nothing was heard after five seconds without a voice; a click is not a voice', () => {
    const p = player();
    p.start();
    p.listen();
    p.run(null, 1000);
    p.run(80, 2 * FRAME);
    p.run(null, NO_VOICE_HINT_MS - 1000 - 3 * FRAME);
    expect(p.flow.phase).toBe('sing');
    p.run(null, FRAME);
    expect(p.flow).toMatchObject({ phase: 'result', result: { heard: false }, heard: false, sung: [false, false, false] });
  });

  it('lets a voice that comes at the last moment go on', () => {
    const p = player();
    p.start();
    p.listen();
    p.run(null, NO_VOICE_HINT_MS - 2 * FRAME);
    p.run(60, 3000);
    expect(p.flow.result?.landed).toBe(true);
  });

  it('repeats the same turn on a new try, and keeps the best of them', () => {
    const p = player();
    p.start();
    p.sing(62);
    expect(p.flow).toMatchObject({ turn: 0, result: { landed: false }, landed: [false, false, false] });
    p.retry();
    expect(p.flow).toMatchObject({ phase: 'listen', turn: 0, tries: 1, samples: [], result: null });
    p.sing(60);
    expect(p.flow.landed).toEqual([true, false, false]);
    p.retry();
    p.sing(62);
    expect(p.flow.landed).toEqual([true, false, false]);
    p.next();
    expect(p.flow).toMatchObject({ phase: 'listen', turn: 1, tries: 0 });
  });

  it('moves on from any moment of a turn, and ends after the last', () => {
    const p = player();
    p.start();
    p.next();
    expect(p.flow).toMatchObject({ phase: 'listen', turn: 1 });
    p.listen();
    p.run(60, 1000);
    p.next();
    p.sing(60);
    p.next();
    expect(TURNS).toBe(3);
    expect(p.flow).toMatchObject({ phase: 'ending', landed: [false, false, true], heard: true, sung: [false, false, true] });
    const ending = p.flow;
    p.next();
    p.retry();
    expect(p.flow).toBe(ending);
  });

  it('remembers across turns whether the voice was heard, and in how many', () => {
    const p = player();
    p.start();
    p.sing(null);
    p.next();
    p.sing(62);
    p.retry();
    p.sing(60);
    p.next();
    p.sing(null);
    p.next();
    expect(p.flow).toMatchObject({ phase: 'ending', heard: true, sung: [false, true, false] });
  });

  it('goes on for three more turns, only from the last result, and remembers the first three', () => {
    const p = player();
    p.start();
    p.sing(60);
    const more = () => p.send({ type: 'more', now: p.now });
    more();
    expect(p.flow).toMatchObject({ phase: 'result', turn: 0 });
    p.next();
    p.next();
    p.sing(60);
    more();
    expect(p.flow).toMatchObject({ phase: 'listen', turn: 3, tries: 0, landed: [true, false, true, false, false, false], sung: [true, false, true, false, false, false] });
    p.sing(60);
    p.next();
    p.next();
    p.next();
    expect(p.flow).toMatchObject({ phase: 'ending', landed: [true, false, true, true, false, false] });
  });

  it('lets the rules judge a try by its turn', () => {
    const turns: number[] = [];
    const byTurn: TurnRules<number> = { ...rules, judge: (samples, { turn }) => { turns.push(turn); return rules.judge(samples, initialFlow()); } };
    let flow: Flow<number> = { ...initialFlow<number>(), phase: 'sing', turn: 1 };
    for (let time = 5000; flow.phase === 'sing'; time += FRAME) {
      flow = step(flow, { type: 'frame', sample: { time, midi: 60 } }, byTurn);
      flow = step(flow, { type: 'tick', now: time }, byTurn);
    }
    expect(turns).toEqual([1]);
  });

  it.each([
    ['Listen', () => undefined],
    ['Breathe in', (p: ReturnType<typeof player>) => { p.send({ type: 'sounding', until: p.now }); p.run(null, 2 * FRAME); }],
    ['Your turn', (p: ReturnType<typeof player>) => { p.listen(); p.run(60, 500); }],
  ])('pauses in %s and starts the same try again from Listen, at no cost', (_, reach) => {
    const p = player();
    p.start();
    p.sing(60);
    p.next();
    p.sing(62);
    p.retry();
    reach(p);
    const { heard, landed, sung } = p.flow;
    p.pause();
    expect(p.flow).toMatchObject({ phase: 'paused', turn: 1, tries: 1, samples: [], result: null, heard, landed, sung });
    const paused = p.flow;
    p.send({ type: 'sounding', until: p.now });
    p.run(60, 20_000);
    p.next();
    p.retry();
    expect(p.flow, 'nothing but Resume moves it').toBe(paused);
    p.start();
    expect(p.flow).toMatchObject({ phase: 'listen', turn: 1, tries: 1, soundEnd: Infinity });
    p.sing(60);
    expect(p.flow.landed).toEqual([true, true, false]);
  });

  it('has nothing to pause on Ready, on a result or at the ending, which starts over', () => {
    const p = player();
    const unmoved = () => {
      const before = p.flow;
      p.pause();
      expect(p.flow).toBe(before);
    };
    unmoved();
    p.start();
    p.sing(60);
    unmoved();
    for (let i = 0; i < TURNS; i++) p.next();
    unmoved();
    expect(p.flow.phase).toBe('ending');
    p.send({ type: 'again' });
    expect(p.flow).toEqual(initialFlow());
  });
});
