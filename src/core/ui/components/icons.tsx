/** The icons of the startup bundle: the home, its tabs and the header. An icon that only a lazy view shows goes in `viewIcons.tsx`. */
import type { SVGProps } from 'react';

export type IconProps = SVGProps<SVGSVGElement>;

export function Base({ children, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

export const CrossIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M18 6 6 18M6 6l12 12" />
  </Base>
);

export const ChevronDownIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="m6 9 6 6 6-6" />
  </Base>
);

/** Two sliders: the settings. */
export const SettingsIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5" />
  </Base>
);

export const PlayIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M8 5.5v13l11-6.5z" fill="currentColor" />
  </Base>
);

export const WaveIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M2.5 12h3l2.5-6 4 12 3-9 2 3h4.5" />
  </Base>
);

export const MicIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 3.5a3 3 0 0 0-3 3V11a3 3 0 0 0 6 0V6.5a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
  </Base>
);

export const SpeakerIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 9.5v5h3.5L12.5 19V5L7.5 9.5zM16 9a4.2 4.2 0 0 1 0 6M18.7 6.3a8 8 0 0 1 0 11.4" />
  </Base>
);

/** A person and the sound of their voice: the Voice section and the player's range. */
export const VoiceIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M9 11.2a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6zM3 20.5a6 6 0 0 1 12 0M17.6 7a4.6 4.6 0 0 1 0 5M20.4 4.2a8.5 8.5 0 0 1 0 10.6" />
  </Base>
);

export const PianoIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h15A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5zM8.5 5v7M15.5 5v7M12 12v7" />
  </Base>
);

export const ChartIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M5 20v-6M12 20V5M19 20v-10" />
  </Base>
);

export const FlameIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 3c.8 3.6 5 5.2 5 10a5 5 0 0 1-10 0c0-2 1-3.4 2.2-4.4.2 1.6.9 2.6 1.9 3C10.6 8.6 10.8 5.6 12 3z" />
  </Base>
);

export const TunerIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M3.5 17a8.5 8.5 0 0 1 17 0M12 17l4.5-5.5M12 5.5V7M5.6 8.6l1.2 1.1M18.4 8.6l-1.2 1.1" />
  </Base>
);

/** Headphones: answering by ear. */
export const HeadphonesIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 15v-3a8 8 0 0 1 16 0v3M4 15h3v5H5.5A1.5 1.5 0 0 1 4 18.5zM20 15h-3v5h1.5a1.5 1.5 0 0 0 1.5-1.5z" />
  </Base>
);

/** A question mark in a circle: the "What's this?" bubble. */
export const HelpIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.5 9.6a2.6 2.6 0 0 1 5 .9c0 1.8-2.5 2.2-2.5 3.8M12 17.2h.01" />
  </Base>
);
