import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

function Base({ children, ...props }: IconProps) {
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

export const CheckIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Base>
);

export const CrossIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M18 6 6 18M6 6l12 12" />
  </Base>
);

export const ReplayIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M20 12a8 8 0 1 1-2.5-5.8M20 4v5h-5" />
  </Base>
);

export const ArrowRightIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Base>
);

export const ArrowLeftIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M19 12H5M11 18l-6-6 6-6" />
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

export const MoonIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" />
  </Base>
);

export const InfoIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 16v-4M12 8h.01" />
  </Base>
);

export const LightbulbIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2V17h6v-.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2Z" />
  </Base>
);

export const PlayIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M8 5.5v13l11-6.5z" fill="currentColor" />
  </Base>
);

export const ArrowUpIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 19V5M5 12l7-7 7 7" />
  </Base>
);

export const ArrowDownIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 5v14M19 12l-7 7-7-7" />
  </Base>
);

/** Two stacked notes: harmonic interval; in singing, unison (same note). */
export const StackIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M5 9h14M5 15h14" />
  </Base>
);

/** Two opposite arrows: mixed mode. */
export const ShuffleIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M8 20V4M4 8l4-4 4 4M16 4v16M12 16l4 4 4-4" />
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

export const PianoIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h15A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5zM8.5 5v7M15.5 5v7M12 12v7" />
  </Base>
);

/** The scale-degree notation ^1: a caret over a 1. */
export const DegreeIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M8 8l4-4 4 4" />
    <path d="M10.5 12.5 12 12v8M10 20h4" />
  </Base>
);

/** Three chord blocks: the cadence of the Degrees exercise. */
export const CadenceIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x="2.5" y="9" width="5" height="11" rx="1.5" />
    <rect x="9.5" y="5" width="5" height="11" rx="1.5" />
    <rect x="16.5" y="9" width="5" height="11" rx="1.5" />
    <path d="M4 13h2M4 16.5h2M11 8.5h2M11 12h2M18 13h2M18 16.5h2" />
  </Base>
);

/** A single note: the question note of the Degrees exercise. */
export const NoteIcon = (p: IconProps) => (
  <Base {...p}>
    <ellipse cx="9" cy="17.5" rx="3.5" ry="2.6" fill="currentColor" transform="rotate(-20 9 17.5)" />
    <path d="M12.2 16.5V4l5 2.5" />
  </Base>
);

/** Three note heads stacked on one stem: the chord of the Degrees exercise (#143), the Note icon's family. */
export const ChordIcon = (p: IconProps) => (
  <Base {...p}>
    <ellipse cx="9" cy="19" rx="3.2" ry="2.3" fill="currentColor" transform="rotate(-20 9 19)" />
    <ellipse cx="9" cy="14" rx="3.2" ry="2.3" fill="currentColor" transform="rotate(-20 9 14)" />
    <ellipse cx="9" cy="9" rx="3.2" ry="2.3" fill="currentColor" transform="rotate(-20 9 9)" />
    <path d="M12 18V3l5 2.5" />
  </Base>
);

/** Two beamed notes: the melody of the Degrees exercise (#142), the Note icon's family. */
export const MelodyIcon = (p: IconProps) => (
  <Base {...p}>
    <ellipse cx="6.5" cy="18" rx="3" ry="2.3" fill="currentColor" transform="rotate(-20 6.5 18)" />
    <ellipse cx="17" cy="15.5" rx="3" ry="2.3" fill="currentColor" transform="rotate(-20 17 15.5)" />
    <path d="M9.3 17V6l10.5-2.5v11" />
  </Base>
);

/** Backspace: takes back the last degree entered in the melody strip. */
export const BackspaceIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1Z" />
    <path d="m17 9-6 6M11 9l6 6" />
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

export const DownloadIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" />
  </Base>
);

export const StarIcon = ({ filled = false, ...p }: IconProps & { filled?: boolean }) => (
  <Base {...p}>
    <path
      d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"
      fill={filled ? 'currentColor' : 'none'}
    />
  </Base>
);

/** Steps: passing scale. */
export const StairsIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 19h4v-4h4v-4h4V7h4" />
  </Base>
);

/** A target: live guide. */
export const GuideIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="8" />
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
  </Base>
);

/** Little flag: target note. */
export const FlagIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M5 21V4M5 4h11l-2 4 2 4H5" />
  </Base>
);

/** A note held on: the Degrees sing exercise's tonic drone. */
export const DroneIcon = (p: IconProps) => (
  <Base {...p}>
    <ellipse cx="6.5" cy="12" rx="3.5" ry="2.75" />
    <path d="M10 12h11M10 8.5h11M10 15.5h11" opacity="0.5" />
  </Base>
);

/** Filled square: stop recording. */
export const StopIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" />
  </Base>
);

export const TunerIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M3.5 17a8.5 8.5 0 0 1 17 0M12 17l4.5-5.5M12 5.5V7M5.6 8.6l1.2 1.1M18.4 8.6l-1.2 1.1" />
  </Base>
);

export const SunIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </Base>
);

/** Half-filled circle: light or dark, following the device. */
export const AutoThemeIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" />
  </Base>
);

export const PaletteIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 3a9 9 0 0 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.4-.5-.8-.5-1.3 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3Z" />
    <circle cx="7.5" cy="11" r="1.2" fill="currentColor" />
    <circle cx="10" cy="7" r="1.2" fill="currentColor" />
    <circle cx="15" cy="7.2" r="1.2" fill="currentColor" />
  </Base>
);

export const ShieldIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.2 7.5 9.5 4.4-1.3 7.5-4.9 7.5-9.5V6Z" />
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

/** Two arrows, there and back: one sound against another. */
export const CompareIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />
  </Base>
);
