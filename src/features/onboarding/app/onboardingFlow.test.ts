import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../../core/settings/logic/settings';
import { initialFlow, onboardingFlow } from './onboardingFlow';

describe('onboarding flow', () => {
  const welcome = initialFlow(DEFAULT_SETTINGS);
  const start = onboardingFlow(welcome, { type: 'sing' });
  const range = { low: 52, high: 70 };

  it('returns from the range check to the selected voice card, then opens levels', () => {
    const checking = onboardingFlow(start, { type: 'measure' });
    expect(checking.step).toBe('range');
    const measured = onboardingFlow(checking, { type: 'setRange', range });
    expect(measured).toMatchObject({ step: 'voice', range, useRange: true });
    const nominal = onboardingFlow(measured, { type: 'setVoices', voices: ['A'] });
    expect(nominal).toMatchObject({ step: 'voice', range, useRange: false, voices: ['A'] });
    expect(onboardingFlow(nominal, { type: 'next' }).step).toBe('level');
  });

  it('can abandon placement and preserves choices without assigning levels on Skip', () => {
    const voiced = onboardingFlow(start, { type: 'setVoices', voices: ['A'] });
    const placement = onboardingFlow(onboardingFlow(voiced, { type: 'next' }), { type: 'placement' });
    expect(onboardingFlow(placement, { type: 'back' }).step).toBe('level');
    expect(onboardingFlow(placement, { type: 'skip' }).result).toEqual({ voices: ['A'], measuredRange: null, voiceSet: true, practice: 'sing' });
    expect(onboardingFlow(placement, { type: 'usePlacement', levels: { level: 4 } }).result).toEqual({
      voices: ['A'], measuredRange: null, voiceSet: true, practice: 'sing', level: 4,
    });
  });

  it('remeasurement starts in Range and saves or dismisses in one visit', () => {
    const checking = initialFlow(DEFAULT_SETTINGS, 'range');
    expect(checking.step).toBe('range');
    expect(onboardingFlow(checking, { type: 'setRange', range }).result).toMatchObject({ measuredRange: range });
    expect(onboardingFlow(checking, { type: 'back' }).result).toEqual({});
  });

  it('Listen first asks for no voice and leaves the question open; Skip at the first step decides nothing', () => {
    expect(welcome.step).toBe('welcome');
    const listening = onboardingFlow(welcome, { type: 'listen' });
    expect(listening.step).toBe('level');
    const { result } = onboardingFlow(listening, { type: 'setLevel', experience: 'beginner' });
    expect(result).toMatchObject({ practice: 'choose' });
    expect(result).not.toHaveProperty('voiceSet');
    expect(onboardingFlow(listening, { type: 'back' }).step).toBe('welcome');
    expect(onboardingFlow(welcome, { type: 'skip' }).result).toEqual({});
  });

  it('the voice visit of the first Start in Sing ends with the voice, chosen or not', () => {
    const visit = initialFlow(DEFAULT_SETTINGS, 'voice');
    expect(visit.step).toBe('voice');
    expect(onboardingFlow(onboardingFlow(visit, { type: 'setVoices', voices: ['B'] }), { type: 'next' }).result).toMatchObject({ voices: ['B'], voiceSet: true });
    expect(onboardingFlow(visit, { type: 'skip' }).result).toMatchObject({ voiceSet: true });
    expect(onboardingFlow(visit, { type: 'back' }).result).toEqual({});
  });
});
