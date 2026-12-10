/**
 * Runtime feature flags: app infrastructure, not settings (no UI, no text) and not part of any
 * practice's domain. The only flag today is `degrees`, which releases the Degrees practice to testers
 * in production (decision D19; the flag is removed once the user test says go).
 *
 * What is stored is the device's explicit choice (`true`, `false`, or `null` = never chosen), so the
 * build default (`VITE_FEATURE_DEGREES`) keeps applying until a tester opens `/?degrees=on|off`.
 * Everything here is pure: the URL and the env value are passed in.
 */

/** The device's explicit choices; `null` = none, the build default applies. */
export interface FeatureChoices {
  degrees: boolean | null;
}

/** The flags in force. */
export interface Features {
  degrees: boolean;
}

export const NO_CHOICES: FeatureChoices = { degrees: null };

/** Name of the URL parameter that sets the `degrees` flag (`?degrees=on` or `?degrees=off`). */
export const DEGREES_PARAM = 'degrees';

/** Validates stored choices: anything but a boolean is "no choice". Never throws. */
export function sanitizeFeatures(data: unknown): FeatureChoices {
  const degrees = typeof data === 'object' && data !== null ? (data as Record<string, unknown>).degrees : null;
  return { degrees: typeof degrees === 'boolean' ? degrees : null };
}

/** `on` / `off` (any case) to a boolean; anything else, including a missing value, to null. */
export function parseSwitch(value: string | null | undefined): boolean | null {
  const v = value?.trim().toLowerCase();
  return v === 'on' ? true : v === 'off' ? false : null;
}

/** The choice carried by a URL query string (`location.search`): null when absent or not on / off. */
export function degreesFromSearch(search: string): boolean | null {
  return parseSwitch(new URLSearchParams(search).get(DEGREES_PARAM));
}

/** The build default from `VITE_FEATURE_DEGREES`: only `on` turns the flag on. */
export function degreesDefault(envValue: string | undefined): boolean {
  return parseSwitch(envValue) === true;
}

/** The flags in force: the device's choice, else the build default. */
export function resolveFeatures(choices: FeatureChoices, defaults: Features): Features {
  return { degrees: choices.degrees ?? defaults.degrees };
}

/** A query string without the flag's parameter (other parameters are kept); '' when nothing is left. */
export function withoutDegreesParam(search: string): string {
  const params = new URLSearchParams(search);
  params.delete(DEGREES_PARAM);
  const rest = params.toString();
  return rest ? `?${rest}` : '';
}
