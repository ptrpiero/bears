/** Chip layout without colours, so a variant can set its own without two conflicting utilities. */
export const chipBase =
  'inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors';

/** The neutral chip of the Start screens (Training and Degrees): opens a sheet, so it ends with a chevron. */
export const chipClass = `${chipBase} border-line bg-surface hover:border-accent`;
