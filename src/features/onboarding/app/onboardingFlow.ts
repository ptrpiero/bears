/** The choices and navigation shared by first-run setup and the range-only visit from Settings. */
import { levelsForExperience, type Experience } from '../../../core/intervals/logic/levels';
import type { Settings } from '../../../core/settings/logic/settings';
import { voicesForRange, type NoteRange, type Voice } from '../../../core/music/logic/voices';

type Step = 'voice' | 'range' | 'level' | 'placement';
type Levels = Partial<Pick<Settings, 'level' | 'singLevel'>>;

interface Flow {
  step: Step;
  rangeOnly: boolean;
  voices: Voice[];
  range: NoteRange | null;
  useRange: boolean;
  edited: boolean;
  result?: Partial<Settings>;
}

export type FlowAction =
  | { type: 'measure' | 'next' | 'back' | 'placement' | 'chooseLevel' | 'useRange' | 'skip' }
  | { type: 'setVoices'; voices: Voice[] }
  | { type: 'setRange'; range: NoteRange }
  | { type: 'setLevel'; experience: Experience }
  | { type: 'usePlacement'; levels: Levels };

export function initialFlow(settings: Settings, rangeOnly = false): Flow {
  return {
    step: rangeOnly ? 'range' : 'voice',
    rangeOnly,
    voices: settings.voices,
    range: settings.measuredRange,
    useRange: settings.measuredRange !== null,
    edited: false,
  };
}

function voicePatch(flow: Flow): Pick<Settings, 'voices' | 'measuredRange'> {
  return { voices: flow.voices, measuredRange: flow.useRange ? flow.range : null };
}

export function onboardingFlow(flow: Flow, action: FlowAction): Flow {
  switch (action.type) {
    case 'measure': return { ...flow, step: 'range' };
    case 'next': return flow.step === 'voice' ? { ...flow, step: 'level' } : flow;
    case 'back':
      if (flow.rangeOnly) return { ...flow, result: {} };
      return { ...flow, step: flow.step === 'placement' ? 'level' : 'voice' };
    case 'placement': return { ...flow, step: 'placement' };
    case 'chooseLevel': return { ...flow, step: 'level' };
    case 'setVoices': return { ...flow, voices: action.voices, useRange: false, edited: true };
    case 'useRange': return flow.range ? { ...flow, useRange: true, edited: true } : flow;
    case 'setRange': {
      const { range } = action;
      const next = { ...flow, range, voices: voicesForRange(range.low, range.high), useRange: true, edited: true };
      return flow.rangeOnly ? { ...next, result: voicePatch(next) } : { ...next, step: 'voice' };
    }
    case 'skip':
      return { ...flow, result: !flow.rangeOnly && (flow.edited || flow.step === 'level' || flow.step === 'placement') ? voicePatch(flow) : {} };
    case 'setLevel': return { ...flow, result: { ...voicePatch(flow), ...levelsForExperience(action.experience) } };
    case 'usePlacement': return { ...flow, result: { ...voicePatch(flow), ...action.levels } };
  }
}
