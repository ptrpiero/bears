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
      strokeWidth={2}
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
    <path d="M20 6 9 17l-5-5" />
  </Base>
);

export const CrossIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M18 6 6 18M6 6l12 12" />
  </Base>
);

export const ReplayIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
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

export const GearIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
  </Base>
);

export const MoonIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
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
    <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5Z" fill="currentColor" />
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
    <path d="M3 12h2M7 8v8M11 4v16M15 7v10M19 10v4M21 12h0" />
  </Base>
);

export const MicIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </Base>
);

export const SpeakerIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M11 5 6 9H3v6h3l5 4V5Z" />
    <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
  </Base>
);

export const PianoIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M9 5v14M15 5v14" />
    <path d="M7.5 5v7M12 5v7M16.5 5v7" strokeWidth={3} />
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
    <path d="M3.5 20.5h17" />
    <path d="M7 16.5v-5M12 16.5V4M17 16.5v-8.5" strokeWidth={2.75} />
  </Base>
);

export const FlameIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 22a7 7 0 0 0 7-7c0-4-3-6.5-4-10-2.5 1.5-4 4-4 6.5-1-.5-2-2-2-3.5C7 9.5 5 12 5 15a7 7 0 0 0 7 7Z" />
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
      d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8L12 3Z"
      fill={filled ? 'currentColor' : 'none'}
    />
  </Base>
);

/** Steps: passing scale. */
export const StairsIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M3 20h5v-5h5v-5h5V5h3" />
  </Base>
);

/** Lane with the target note's band: live guide. */
export const GuideIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x="7" y="3" width="10" height="18" rx="3" />
    <path d="M7 12h10" />
    <circle cx="12" cy="8" r="1.5" fill="currentColor" />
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
    <path d="M3.5 17a8.5 8.5 0 1 1 17 0" />
    <path d="M12 17l3.5-5.5" />
    <path d="M12 8.5V10M5.6 11.4l1.1.9M18.4 11.4l-1.1.9" />
  </Base>
);

export const SunIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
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
