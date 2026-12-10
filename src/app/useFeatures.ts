import { useEffect, useState } from 'react';
import {
  degreesDefault,
  degreesFromSearch,
  resolveFeatures,
  withoutDegreesParam,
  type FeatureChoices,
  type Features,
} from '../logic/features';
import { loadFeatures, saveFeatures } from '../storage';

/** Build defaults: `VITE_FEATURE_DEGREES` (on in `npm run dev`, off in production builds). */
const BUILD_DEFAULTS: Features = { degrees: degreesDefault(import.meta.env.VITE_FEATURE_DEGREES) };

/**
 * The feature flags in force. Read once on load: a `?degrees=on|off` in the address is the new choice,
 * saved on the device (`features` key) so it survives reloads and restarts; without it the stored
 * choice applies, else the build default. Only the `degrees` parameter is then removed from the
 * address (`history.replaceState`), keeping other parameters and the hash, so it does not reach shared
 * links or analytics. No UI, no setting.
 */
export function useFeatures(): Features {
  const [choices] = useState<FeatureChoices>(() => {
    const stored = loadFeatures();
    const fromUrl = degreesFromSearch(window.location.search);
    return fromUrl === null ? stored : { ...stored, degrees: fromUrl };
  });

  useEffect(() => {
    // Not reported to SaveNotice: with the storage blocked the flag still holds for this visit.
    saveFeatures(choices);
    const { search, hash, pathname } = window.location;
    const rest = withoutDegreesParam(search);
    if (rest !== search) window.history.replaceState(window.history.state, '', `${pathname}${rest}${hash}`);
  }, [choices]);

  return resolveFeatures(choices, BUILD_DEFAULTS);
}
