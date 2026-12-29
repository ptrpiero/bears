import type { ReactNode } from 'react';
import { VoiceIcon, type IconProps } from '../../../core/ui/components/icons';
import { BreathIcon, GlideIcon, LipsIcon, StepsIcon } from '../../../core/ui/components/viewIcons';
import type { StepId } from '../logic/warmUp';

/** The picture of each step of the warm-up. */
export const STEP_ICONS: Readonly<Record<StepId, (props: IconProps) => ReactNode>> = {
  breathe: BreathIcon,
  hum: VoiceIcon,
  lips: LipsIcon,
  siren: GlideIcon,
  scale: StepsIcon,
};
