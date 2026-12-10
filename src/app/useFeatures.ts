import { useEffect, useMemo, useState } from 'react';
import {
  degreesDefault,
  degreesFromSearch,
  resolveFeatures,
  urlWithoutDegrees,
  type Features,
} from '../logic/features';
import { loadFeatures, saveFeatures } from '../storage';

/** Build defaults: `VITE_FEATURE_DEGREES` (on in `npm run dev`, off in production builds). */
const BUILD_DEFAULTS: Features = { degrees: degreesDefault(import.meta.env.VITE_FEATURE_DEGREES) };

/**
 * The feature flags in force. Read once on load: a `?degrees=on|off` in the address (the last valid
 * value wins) is the new choice, saved on the device (`features` key) so it survives reloads and
 * restarts; without it the stored choice applies, else the build default. Only the `degrees` pairs are
 * then removed from the address (`history.replaceState`, other parameters and the hash kept), so they do
 * not reach shared links or analytics. An address without it is never touched, and only a choice made
 * through the address is written to storage. No UI, no setting.
 */
export function useFeatures(): Features {
  const [{ choices, fromUrl }] = useState(() => {
    const stored = loadFeatures();
    const fromUrl = degreesFromSearch(window.location.search);
    return { choices: fromUrl === null ? stored : { ...stored, degrees: fromUrl }, fromUrl };
  });

  useEffect(() => {
    // Ordinary loads write nothing, so an older build never overwrites what a newer one saved. Not
    // reported to SaveNotice: with the storage blocked the flag still holds for this visit.
    if (fromUrl !== null) saveFeatures(choices);
    try {
      const url = urlWithoutDegrees(window.location.href);
      if (url) window.history.replaceState(window.history.state, '', url);
    } catch {
      // A cosmetic clean-up: never worth crashing the app.
    }
  }, [choices, fromUrl]);

  return useMemo(() => resolveFeatures(choices, BUILD_DEFAULTS), [choices]);
}
