import type { SVGProps } from 'react';
import type { Direction, Mode } from '../logic/modes';
import { ArrowDownIcon, ArrowUpIcon, ShuffleIcon, StackIcon } from '../../ui/components/viewIcons';

const ICONS = {
  ascending: ArrowUpIcon,
  descending: ArrowDownIcon,
  harmonic: StackIcon,
  mixed: ShuffleIcon,
} satisfies Record<Mode | Direction, unknown>;

export function ModeIcon({ mode, ...props }: { mode: Mode | Direction } & SVGProps<SVGSVGElement>) {
  const Icon = ICONS[mode];
  return <Icon {...props} />;
}
