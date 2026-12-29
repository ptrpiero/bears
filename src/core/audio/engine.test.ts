import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeAudioContext } from '../../test/audioContext';
import { PLAYBACK_START_TIMEOUT_MS, RESUME_TIMEOUT_MS } from '../../shared/audio/context';
import type * as Engine from './engine';
import { intervalNotes, MAX_KEY_VOICES, noteRelease, noteSchedule, overlapBudget, scheduleTotal, sequenceNotes } from './envelope';
import { midiToFrequency } from '../../shared/audio/midi';
import { pianoVoice } from '../../shared/audio/piano';

class FakeDocument extends EventTarget {
  visibilityState: DocumentVisibilityState = 'visible';
  show(visibility: DocumentVisibilityState): void {
    this.visibilityState = visibility;
    this.dispatchEvent(new Event('visibilitychange'));
  }
}

const options = { volume: 0.8, duration: 0.5, timbre: 'sine' } as const;
const context = () => FakeAudioContext.instances[0]!;
let engine: typeof Engine;
let document: FakeDocument;

beforeEach(async () => {
  vi.resetModules();
  vi.useFakeTimers();
  FakeAudioContext.instances = [];
  document = new FakeDocument();
  vi.stubGlobal('document', document);
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('AudioContext', FakeAudioContext);
  engine = await import('./engine');
});

afterEach(() => {
  engine.stopAll();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('playback interruption', () => {
  it('rejects an interrupted interval and plays after the context comes back', async () => {
    await engine.unlockAudio();
    const audio = context();
    audio.resume.mockResolvedValue(undefined);
    audio.setState('interrupted');
    await expect(engine.playInterval(60, 64, 'ascending', options)).rejects.toThrow('audio-blocked');
    expect(audio.oscillators).toHaveLength(0);

    audio.setState('running');
    await engine.playInterval(60, 64, 'ascending', options);
    expect(audio.oscillators).toHaveLength(2);
  });

  it('automatically tries to resume a lost context, then retries on the first gesture', async () => {
    await engine.unlockAudio();
    const audio = context();
    audio.rejectResume();
    audio.setState('interrupted');
    await vi.advanceTimersByTimeAsync(0);
    expect(audio.resume).toHaveBeenCalledTimes(1);
    document.dispatchEvent(new Event('pointerdown'));
    document.dispatchEvent(new Event('keydown'));
    expect(audio.state).toBe('running');
    expect(audio.resume).toHaveBeenCalledTimes(2);
  });

  it('tells who listens that a playback was lost, not that the page went to the background', async () => {
    await engine.unlockAudio();
    const lost = vi.fn(() => engine.stopAll());
    const forget = engine.onPlaybackLost(lost);
    await engine.playNote(60, options);
    context().setState('interrupted');
    expect(lost).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(0);
    expect(context().state, 'the recovery outlives a listener that stops every sound').toBe('running');
    document.show('hidden');
    document.show('visible');
    expect(lost).toHaveBeenCalledTimes(1);
    forget();
    context().setState('interrupted');
    expect(lost).toHaveBeenCalledTimes(1);
  });

  it('stopAll disarms the gesture fallback', async () => {
    await engine.unlockAudio();
    const audio = context();
    audio.rejectResume();
    audio.setState('interrupted');
    await vi.advanceTimersByTimeAsync(0);
    engine.stopAll();
    document.dispatchEvent(new Event('touchend'));
    expect(audio.resume).toHaveBeenCalledTimes(1);
  });

  it('keeps scheduling when resume resolves in suspended state', async () => {
    await engine.unlockAudio();
    context().resume.mockResolvedValue(undefined);
    context().setState('suspended');
    const result = await engine.playNote(60, options);
    expect(result.total).toBeGreaterThan(0);
    expect(context().oscillators).toHaveLength(1);
  });

  it('waits for an explicit schedule after a slow audio output startup', async () => {
    await engine.unlockAudio();
    const audio = context();
    audio.resume.mockImplementation(() => new Promise(() => undefined));
    audio.setState('suspended');

    // The output can finish opening just after the ordinary recovery deadline.
    const playing = engine.playSequence([60, 62], options).catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(RESUME_TIMEOUT_MS + 20);
    expect(audio.oscillators).toHaveLength(0);
    audio.setState('running');

    expect(await playing).toMatchObject({ total: expect.any(Number) });
    expect(audio.oscillators).toHaveLength(2);
  });

  it('rejects a stalled output startup at the playback deadline', async () => {
    await engine.unlockAudio();
    const audio = context();
    audio.resume.mockImplementation(() => new Promise(() => undefined));
    audio.setState('suspended');
    const result = expect(engine.playSequence([60, 62], options)).rejects.toThrow('audio-blocked');
    await vi.advanceTimersByTimeAsync(PLAYBACK_START_TIMEOUT_MS);
    await result;
    expect(audio.oscillators).toHaveLength(0);
  });

  it('waits at most RESUME_TIMEOUT_MS and rejects stalled interrupted playback', async () => {
    await engine.unlockAudio();
    const audio = context();
    audio.resume.mockImplementation(() => new Promise(() => undefined));
    audio.setState('interrupted');
    const result = expect(engine.playSequence([60, 62], options)).rejects.toThrow('audio-blocked');
    await vi.advanceTimersByTimeAsync(RESUME_TIMEOUT_MS);
    await result;
    expect(audio.oscillators).toHaveLength(0);
  });

  it('cancels a schedule still waiting to resume', async () => {
    await engine.unlockAudio();
    const audio = context();
    audio.resume.mockImplementation(() => new Promise(() => undefined));
    audio.setState('suspended');
    const playing = engine.playInterval(60, 64, 'harmonic', options);
    engine.stopAll();
    audio.setState('running');
    await expect(playing).resolves.toEqual({ total: 0, startsInMs: 0 });
    expect(audio.oscillators).toHaveLength(0);
  });

  it('suspends in the background, cancels scheduled voices and resumes in the foreground', async () => {
    await engine.playSequence([60, 62, 64], options);
    const audio = context();
    document.show('hidden');
    expect(audio.state).toBe('suspended');
    expect(audio.suspend).toHaveBeenCalledTimes(1);
    for (const source of audio.oscillators) {
      expect(source.stop).toHaveBeenLastCalledWith(audio.currentTime);
      expect(source.disconnect).toHaveBeenCalledTimes(1);
    }
    await expect(engine.playNote(60, options)).resolves.toEqual({ total: 0, startsInMs: 0 });
    expect(audio.resume).not.toHaveBeenCalled();
    document.show('visible');
    expect(audio.state).toBe('running');
    expect(audio.resume).toHaveBeenCalledTimes(1);
    expect(audio.oscillators).toHaveLength(3);
  });

  it('starts only the keys still held when the context recovers', async () => {
    await engine.unlockAudio();
    const audio = context();
    audio.resume.mockImplementation(() => new Promise(() => undefined));
    audio.setState('interrupted');
    const tapped = engine.startHeldNote(60, options);
    const held = engine.startHeldNote(64, options);
    tapped?.release();
    expect(audio.oscillators).toHaveLength(0);

    audio.setState('running');
    expect(audio.oscillators).toHaveLength(1);
    expect(audio.oscillators[0]!.frequency.value).toBe(midiToFrequency(64));
    held?.release();
  });
});

describe('timed held note', () => {
  const duration = 2;
  const reference = { volume: 0.6, timbre: 'triangle' } as const;

  it('schedules the release in the audio clock and reports when it ends at the speaker', () => {
    const audioSession = { type: 'play-and-record' };
    vi.stubGlobal('navigator', { audioSession });
    const onScheduled = vi.fn();
    const key = engine.startHeldNote(60, reference, { duration, onScheduled });
    expect(key).not.toBeNull();
    expect(audioSession.type).toBe('play-and-record');
    const [source] = context().oscillators;
    const release = noteRelease(reference.timbre, 60);
    expect(source?.type).toBe('triangle');
    expect(source?.frequency.value).toBeCloseTo(midiToFrequency(60));
    expect(onScheduled).toHaveBeenCalledWith({ startsInMs: 10, total: duration + release });
    expect(source?.stop.mock.calls.at(-1)?.[0]).toBeCloseTo(0.01 + duration + release + 0.02);
  });

  it('can stop an old reference before it sounds when replaced immediately', () => {
    const key = engine.startHeldNote(60, reference, { duration, onScheduled: vi.fn() });
    const [source] = context().oscillators;
    key?.release();
    expect(source?.stop).toHaveBeenLastCalledWith(0);
    expect(source?.disconnect).toHaveBeenCalledTimes(1);
  });

  it('abandons a reference if recovery times out', async () => {
    await engine.unlockAudio();
    const audio = context();
    audio.resume.mockImplementation(() => new Promise(() => undefined));
    audio.setState('interrupted');
    const onScheduled = vi.fn();
    engine.startHeldNote(60, reference, { duration, onScheduled });
    await vi.advanceTimersByTimeAsync(RESUME_TIMEOUT_MS);
    expect(onScheduled).toHaveBeenCalledOnce();
    expect(onScheduled).toHaveBeenCalledWith(null);
    audio.setState('running');
    expect(audio.oscillators).toHaveLength(0);
  });
});

describe('keys played in a quick slide', () => {
  const PIANO = { volume: 0.8, timbre: 'sine' } as const;
  /** Frequencies of the notes that go on after the short fade of the ones cut off. */
  const ringing = () => {
    const now = context().currentTime;
    return context().oscillators
      .filter(({ stop }) => stop.mock.calls.length === 0 || stop.mock.calls.at(-1)![0] > now + 0.05)
      .map(({ frequency }) => frequency.value);
  };
  /** A key every `every` seconds, each released as the next one starts. */
  const slide = async (keys: number, every: number, first = 40) => {
    let last: ReturnType<typeof engine.startHeldNote> = null;
    for (let i = 0; i < keys; i++) {
      last?.release();
      last = engine.startHeldNote(first + i, PIANO);
      context().advance(every);
      await vi.advanceTimersByTimeAsync(every * 1000);
    }
    return last;
  };

  it('never leaves more than a handful of notes sounding, the last ones', async () => {
    await engine.unlockAudio();
    await slide(40, 0.02);
    expect(ringing()).toEqual(Array.from({ length: MAX_KEY_VOICES }, (_, i) => midiToFrequency(80 - MAX_KEY_VOICES + i)));
  });

  it('keeps every key that is still down, and lets the older tails go first', async () => {
    await engine.unlockAudio();
    const chord = [30, 33, 36].map((midi) => engine.startHeldNote(midi, PIANO));
    await slide(20, 0.02);
    expect(ringing()).toHaveLength(MAX_KEY_VOICES);
    expect(ringing().slice(0, 3)).toEqual([30, 33, 36].map(midiToFrequency));
    for (const note of chord) note?.release();
  });

  it('keeps ten keys held at once', async () => {
    await engine.unlockAudio();
    for (let midi = 50; midi < 60; midi++) engine.startHeldNote(midi, PIANO);
    expect(ringing()).toHaveLength(10);
  });

  it('gives separate notes their whole length', async () => {
    await engine.unlockAudio();
    const last = await slide(3, 0.3);
    last?.release();
    expect(ringing()).toHaveLength(3);
  });

  it('drops in silence a note cut off before it starts', async () => {
    await engine.unlockAudio();
    await slide(MAX_KEY_VOICES + 1, 0);
    const [first] = context().oscillators;
    expect(first?.stop).toHaveBeenLastCalledWith(context().currentTime);
    expect(first?.disconnect).toHaveBeenCalledTimes(1);
    // Its release, still due, has nothing left to do.
    await vi.advanceTimersByTimeAsync(1_000);
    expect(first?.stop).toHaveBeenCalledTimes(1);
  });
});

describe('playback scheduling', () => {
  it('schedules the interval at its note offsets with the expected envelope', async () => {
    await engine.unlockAudio();
    context().advance(2);
    const result = await engine.playInterval(60, 64, 'ascending', options);
    const audio = context();
    const onset = audio.currentTime + result.startsInMs / 1000;
    const notes = intervalNotes(60, 64, false, options.duration);
    expect(audio.oscillators).toHaveLength(notes.length);
    for (const [i, note] of notes.entries()) {
      const schedule = noteSchedule(options.timbre, onset + note.at, note.duration, noteRelease(options.timbre, note.midi));
      const oscillator = audio.oscillators[i]!;
      const gain = audio.gains[i + 1]!.gain;
      expect(oscillator.frequency.value).toBe(midiToFrequency(note.midi));
      expect(oscillator.start.mock.calls[0]![0]).toBeCloseTo(schedule.start);
      expect(gain.exponentialRampToValueAtTime.mock.calls[0]![1]).toBeCloseTo(schedule.attackEnd);
      expect(gain.exponentialRampToValueAtTime.mock.calls.at(-1)?.[1]).toBeCloseTo(schedule.end);
    }
  });

  it.each([
    [52, 57, 'ascending', 'triangle'],
    [57, 52, 'descending', 'triangle'],
    [55, 62, 'harmonic', 'sine'],
  ] as const)('shares the audible timbre at %i and %i (%s)', async (first, second, direction, timbre) => {
    await engine.playInterval(first, second, direction, options);
    expect(context().oscillators.map(oscillator => oscillator.type)).toEqual([timbre, timbre]);
  });

  it('keeps the chosen timbre on low notes of the free piano', async () => {
    await engine.unlockAudio();
    engine.startHeldNote(48, options);
    expect(context().oscillators[0]?.type).toBe('sine');
  });

  it('reports the same sequence and speaker timing via playSequence and playSchedule', async () => {
    await engine.unlockAudio();
    context().outputLatency = 0.04;
    const notes = sequenceNotes([60, 62, 64], options.duration);
    const result = await engine.playSequence([60, 62, 64], options);
    expect(result).toEqual(await engine.playSchedule(notes, options));
    expect(result.total).toBe(scheduleTotal(notes, () => options.timbre));
    expect(result.startsInMs).toBeCloseTo(context().outputLatency * 1000 + 60 + 2 * notes.length);
  });

  it('ramps and stops running voices and disconnects when a source ends', async () => {
    await engine.playNote(60, options);
    const audio = context();
    audio.advance(0.1);
    engine.stopAll();
    const source = audio.oscillators[0]!;
    const gain = audio.gains[1]!;
    expect(gain.gain.exponentialRampToValueAtTime.mock.calls.at(-1)?.[1]).toBeCloseTo(0.13);
    expect(source.stop.mock.calls.at(-1)?.[0]).toBeCloseTo(0.14);
    source.onended?.();
    expect(source.disconnect).toHaveBeenCalledTimes(1);
    expect(gain.disconnect).toHaveBeenCalledTimes(1);
    expect(source.onended).toBeNull();
  });

  it('holds a quick piano key tap through the minimum sound time', async () => {
    const key = engine.startHeldNote(60, options);
    expect(key).not.toBeNull();
    const source = context().oscillators[0]!;
    key?.release();
    expect(source.stop).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(460);
    expect(source.stop).toHaveBeenCalledTimes(1);
  });

  it('uses the onset overlap budget and MIDI frequencies for piano voices', async () => {
    const notes = [
      ...Array.from({ length: 4 }, (_, i) => ({ midi: 60 + i, at: 0, duration: 0.5 })),
      { midi: 69, at: 2, duration: 0.5 },
    ];
    await engine.playSchedule(notes, { ...options, timbre: 'piano' });
    const audio = context();
    const budgets = overlapBudget(notes, () => 'piano');
    let offset = 0;
    for (const [i, { midi }] of notes.entries()) {
      const frequency = midiToFrequency(midi);
      const spec = pianoVoice(midi, frequency, { sampleRate: audio.sampleRate, maxPartials: budgets[i] });
      expect(audio.oscillators[offset]!.frequency.value).toBeCloseTo(spec.partials[0]!.frequency);
      offset += spec.partials.reduce((n, partial) => n + (partial.unisonDetuneCents > 0 ? 2 : 1), 0);
    }
    expect(audio.oscillators).toHaveLength(offset);
  });

  it('slides one soft tone through its points, whatever the sound chosen', async () => {
    await engine.unlockAudio();
    const slide = [{ midi: 59, at: 2 }, { midi: 52, at: 4 }];
    const result = await engine.playSchedule([{ midi: 52, at: 0, duration: 4, slide }, { midi: 60, at: 5, duration: 1 }], { volume: 0.8, timbre: 'sine' });
    const audio = context();
    const onset = audio.currentTime + result.startsInMs / 1000;
    expect(audio.oscillators.map(({ type }) => type), 'the fixed note keeps the sound chosen').toEqual(['triangle', 'sine']);
    const [tone] = audio.oscillators;
    expect(tone!.frequency.setValueAtTime).toHaveBeenCalledExactlyOnceWith(midiToFrequency(52), onset);
    expect(tone!.frequency.exponentialRampToValueAtTime.mock.calls).toEqual([[midiToFrequency(59), onset + 2], [midiToFrequency(52), onset + 4]]);
    const gain = audio.gains[1]!.gain.exponentialRampToValueAtTime.mock.calls;
    expect(gain[0]![1] - onset, 'it swells in').toBeGreaterThan(0.1);
    expect(gain.at(-1)![1], 'it fades after the last point').toBeGreaterThan(onset + 4.1);
  });

  it('makes the sliding tone quieter with the volume', async () => {
    const note = { midi: 52, at: 0, duration: 1, slide: [{ midi: 59, at: 1 }] };
    await engine.playSchedule([note], { volume: 1, timbre: 'piano' });
    await engine.playSchedule([note], { volume: 0.5, timbre: 'piano' });
    const [loud, soft] = context().gains.slice(1).map(({ gain }) => gain.exponentialRampToValueAtTime.mock.calls[0]![0]);
    expect(soft! / loud!).toBeCloseTo(0.25);
  });

  it.each([
    ['stopAll', () => engine.stopAll()],
    ['the background', () => document.show('hidden')],
  ])('%s cuts the sliding tone before its end', async (_, stop) => {
    await engine.playSchedule([{ midi: 52, at: 0, duration: 8, slide: [{ midi: 67, at: 4 }, { midi: 52, at: 8 }] }], options);
    const audio = context();
    audio.advance(3);
    stop();
    const { stop: stopped } = audio.oscillators[0]!;
    expect(stopped.mock.calls.at(-1)![0]).toBeLessThan(3.1);
    expect(audio.gains[1]!.gain.cancelScheduledValues).toHaveBeenCalledWith(3);
  });
});
