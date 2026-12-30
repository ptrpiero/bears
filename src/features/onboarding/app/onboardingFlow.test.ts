import { describe, expect, it } from 'vitest';
import { levelsForExperience } from '../../../core/intervals/logic/levels';
import { VOICE_RANGES } from '../../../core/music/logic/voices';
import { DEFAULT_SETTINGS, sanitizeSettings, type Settings } from '../../../core/settings/logic/settings';
import { chosenRange, initialFlow, onboardingFlow, SETUP_STEPS, stepNumber, type Flow, type FlowAction } from './onboardingFlow';

const range = { low: 52, high: 70 };
/** The flow after `actions`, from its first screen. */
const after = (actions: readonly FlowAction[], settings: Settings = DEFAULT_SETTINGS, only: 'range' | 'voice' | null = null): Flow =>
  actions.reduce(onboardingFlow, initialFlow(settings, only));
const next = { type: 'next' } as const;
const back = { type: 'back' } as const;
const skip = { type: 'skip' } as const;
const measure = { type: 'measure' } as const;
const placement = { type: 'placement' } as const;
const alto = { type: 'setVoices', voices: ['A'] } as const satisfies FlowAction;
const setRange = { type: 'setRange', range } as const;

describe('the three steps of the setup', () => {
  it('go from the welcome to the voice to the level, and back', () => {
    expect(SETUP_STEPS).toBe(3);
    const steps = [[], [next], [next, alto, next], [next, alto, next, back], [next, alto, next, back, back]].map((actions) => after(actions).step);
    expect(steps).toEqual(['welcome', 'voice', 'level', 'voice', 'welcome']);
    expect((['welcome', 'voice', 'level'] as const).map(stepNumber)).toEqual([1, 2, 3]);
  });

  it('measuring is a branch of the voice step: no step of its own, and Back returns to the voice', () => {
    const measuring = after([next, measure]);
    expect(measuring.step).toBe('range');
    expect(stepNumber(measuring.step)).toBe(2);
    expect(onboardingFlow(measuring, back).step).toBe('voice');
    expect(onboardingFlow(measuring, setRange)).toMatchObject({ step: 'voice', range, useRange: true });
  });

  it('the placement is a branch of the level step: no step of its own, and Back returns to the level', () => {
    const placing = after([next, alto, next, placement]);
    expect(placing.step).toBe('placement');
    expect(stepNumber(placing.step)).toBe(3);
    expect(onboardingFlow(placing, back).step).toBe('level');
    expect(onboardingFlow(placing, { type: 'chooseLevel' }).step).toBe('level');
  });

  it('a voice type takes the place of the measured range, which can be chosen again', () => {
    const nominal = after([next, setRange, alto]);
    expect(nominal).toMatchObject({ step: 'voice', range, useRange: false, voices: ['A'] });
    expect(onboardingFlow(nominal, { type: 'useRange' })).toMatchObject({ useRange: true });
  });
});

describe('the voice nobody chose yet', () => {
  it('is not Soprano: nothing is chosen, and Next waits for a choice', () => {
    const untouched = after([next]);
    expect(untouched).toMatchObject({ voices: [], useRange: false });
    expect(chosenRange(untouched)).toBeNull();
    expect(onboardingFlow(untouched, next).step).toBe('voice');
    const bass = onboardingFlow(untouched, { type: 'setVoices', voices: ['B'] });
    expect(chosenRange(bass)).toEqual(VOICE_RANGES.B);
    expect(onboardingFlow(bass, next).step).toBe('level');
    expect(chosenRange(after([next, setRange]))).toEqual(range);
  });

  it.each<[string, Partial<Settings>, Partial<Flow>]>([
    ['a voice that was set, Soprano included', { voiceSet: true, voices: ['S'] }, { voices: ['S'], useRange: false }],
    ['voices saved before the app noted who chose them', sanitizeSettings({ voices: ['S', 'A'] }), { voices: ['S', 'A'], useRange: false }],
    ['voices chosen on the way back to the old "Listen first", saved without the note', { voiceSet: false, voices: ['T'] }, { voices: ['T'], useRange: false }],
    ['a measured range', { voiceSet: false, voices: ['S'], measuredRange: range }, { range, useRange: true }],
  ])('%s is shown chosen when the setup runs again', (_, saved, shown) => {
    const flow = after([next], { ...DEFAULT_SETTINGS, ...saved });
    expect(flow).toMatchObject(shown);
    expect(onboardingFlow(flow, next).step).toBe('level');
  });

  it('the voice visit still proposes the default', () => {
    expect(after([], DEFAULT_SETTINGS, 'voice').voices).toEqual(DEFAULT_SETTINGS.voices);
  });
});

describe('what the setup saves', () => {
  it('one level answer sets both levels, with the voice, and never Listen or Sing', () => {
    for (const experience of ['beginner', 'intermediate', 'advanced'] as const) {
      expect(after([next, alto, next, { type: 'setLevel', experience }]).result).toEqual({
        voices: ['A'], measuredRange: null, voiceSet: true, voiceChosen: true, ...levelsForExperience(experience),
      });
    }
  });

  it('the placement saves only the levels it offers', () => {
    expect(after([next, alto, next, placement, { type: 'usePlacement', levels: { level: 4 } }]).result).toEqual({
      voices: ['A'], measuredRange: null, voiceSet: true, voiceChosen: true, level: 4,
    });
  });

  it.each<[string, FlowAction[], Partial<Settings>]>([
    ['the welcome', [], {}],
    ['the voice step, untouched', [next], {}],
    ['the welcome, back from an untouched voice step', [next, back], {}],
    ['the range check, before a range', [next, measure], {}],
    ['the voice step, back from the range check', [next, measure, back], {}],
    ['the voice step, with a voice chosen', [next, alto], { voices: ['A'], measuredRange: null, voiceSet: true, voiceChosen: true }],
    ['the range check, with a voice chosen before it', [next, alto, measure], { voices: ['A'], measuredRange: null, voiceSet: true, voiceChosen: true }],
    ['the voice step, with a range measured', [next, measure, setRange], { voices: ['A', 'T'], measuredRange: range, voiceSet: true, voiceChosen: true }],
    ['the welcome, back with a voice chosen', [next, alto, back], { voices: ['A'], measuredRange: null, voiceSet: true, voiceChosen: true }],
    ['the voice step, after Next with nothing chosen', [next, next], {}],
    ['the level step', [next, alto, next], { voices: ['A'], measuredRange: null, voiceSet: true, voiceChosen: true }],
    ['the voice step, back from the level', [next, alto, next, back], { voices: ['A'], measuredRange: null, voiceSet: true, voiceChosen: true }],
    ['the placement', [next, alto, next, placement], { voices: ['A'], measuredRange: null, voiceSet: true, voiceChosen: true }],
  ])('Skip at %s keeps what was chosen, and only an answered voice counts as set', (_, actions, saved) => {
    expect(after([...actions, skip]).result).toEqual(saved);
  });

  it('run again, it keeps a measured range nobody touched', () => {
    const settings: Settings = { ...DEFAULT_SETTINGS, voiceSet: true, voices: ['T'], measuredRange: range, practice: 'sing' };
    expect(after([skip], settings).result).toEqual({});
    expect(after([next, next, skip], settings).result).toEqual({ voices: ['T'], measuredRange: range, voiceSet: true, voiceChosen: true });
  });
});

describe('the visits to one step', () => {
  it('the range visit saves or dismisses at once', () => {
    expect(after([], DEFAULT_SETTINGS, 'range').step).toBe('range');
    expect(after([setRange], DEFAULT_SETTINGS, 'range').result).toMatchObject({ measuredRange: range, voiceSet: true });
    expect(after([back], DEFAULT_SETTINGS, 'range').result).toEqual({});
    expect(after([skip], DEFAULT_SETTINGS, 'range').result).toEqual({});
  });

  it('the voice visit of the first Start in Sing ends with the voice, chosen or not', () => {
    const visit = (...actions: FlowAction[]) => after(actions, DEFAULT_SETTINGS, 'voice');
    expect(visit().step).toBe('voice');
    expect(visit({ type: 'setVoices', voices: ['B'] }, next).result).toMatchObject({ voices: ['B'], voiceSet: true });
    expect(visit(skip).result).toMatchObject({ voiceSet: true });
    // Answered for Sing, but nobody chose the default it proposes: Voice still asks.
    expect(visit(skip).result).not.toHaveProperty('voiceChosen');
    expect(visit(measure, back).step).toBe('voice');
    expect(visit(back).result).toEqual({});
  });
});
