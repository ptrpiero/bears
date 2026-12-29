/** The icons that only lazy views show, apart from `icons.tsx` so that they stay out of the startup bundle. */
import { Base, type IconProps } from './icons';

export const CheckIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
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

/** The scale-degree notation ^1: a caret over a 1. */
export const DegreeIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M8 8l4-4 4 4" />
    <path d="M10.5 12.5 12 12v8M10 20h4" />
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
    <circle cx="6.5" cy="17.5" r="2.7" />
    <circle cx="17" cy="15.5" r="2.7" />
    <path d="M9.2 17.5V6.5l10.5-2v11" />
  </Base>
);

/** Backspace: takes back the last degree entered in the melody strip. */
export const BackspaceIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1Z" />
    <path d="m17 9-6 6M11 9l6 6" />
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

export const PauseIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M8.5 5v14M15.5 5v14" />
  </Base>
);

/** Filled square: stop recording. */
export const StopIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" />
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
    <path d="M12 3v18" />
  </Base>
);

export const GlobeIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17ZM3.5 12h17M12 3.5c2.4 2.3 3.6 5.2 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.2-3.6-8.5S9.6 5.8 12 3.5Z" />
  </Base>
);

/** Two arrows, there and back: one sound against another. */
export const CompareIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />
  </Base>
);

/** A microphone crossed out: the player goes on without it. */
export const MicOffIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 3.5a3 3 0 0 0-3 3V11a3 3 0 0 0 6 0V6.5a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M4 4l16 16" />
  </Base>
);

/** Wind: breathe in and out. */
export const BreathIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M3 9h10.5a2.5 2.5 0 1 0-2.5-2.5M3 14h15a2.5 2.5 0 1 1-2.5 2.5M3 19h7" />
  </Base>
);

/** A long, level note: Hold a note. */
export const HoldIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 12h16M4 8v8M20 8v8" />
  </Base>
);

/** A mouth: the lip trill. */
export const LipsIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M3 12.5c2.8-4.2 5.6-5.2 9-3 3.4-2.2 6.2-1.2 9 3-3 4.8-6 6-9 6s-6-1.2-9-6zM3 12.5h18" />
  </Base>
);

/** A curve up and back down: the siren. */
export const GlideIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M3 17c4.5 0 4.5-10 9-10s4.5 10 9 10" />
  </Base>
);

/** Steps going up: the scale, as an exercise and in the warm-up. */
export const StepsIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 19h4v-4h4v-4h4V7h4" />
  </Base>
);

/** Notes that leap up and back: the arpeggios. */
export const ArpeggioIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M2.5 18.5h2.5M6.75 12h2.5M10.75 5.5h2.5M14.75 12h2.5M19 18.5h2.5" />
  </Base>
);

/** One leap from a low note to a high one: the fourths and fifths of Leaps. */
export const LeapsIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M3 19h6M15 11h6M6 14.5C6.5 3.5 16.5 1.5 18 7.5" />
  </Base>
);
