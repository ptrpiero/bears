import { MicIcon, SpeakerIcon } from '../../../core/ui/components/icons';
import { BreathIcon, PauseIcon } from '../../../core/ui/components/viewIcons';

/** The band of each phase that has one, the same on every screen. */
export const BANDS = {
  listen: { className: 'bg-accent text-accent-ink', icon: SpeakerIcon, word: 'voice.listen' },
  breathe: { className: 'bg-surface-2', icon: BreathIcon, word: 'voice.breathe' },
  sing: { className: 'bg-secondary text-secondary-ink', icon: MicIcon, word: 'voice.turn' },
  paused: { className: 'bg-surface-2', icon: PauseIcon, word: 'voice.paused' },
} as const;
