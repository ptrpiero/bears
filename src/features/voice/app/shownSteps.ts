import { warmUpSteps } from '../logic/warmUp';

/**
 * The steps of the warm-up in this build. The only place that reads `VITE_VOICE_GLIDES`: `on` shows the lip trill and the
 * siren, unset or anything else leaves them out.
 */
export const shownSteps = () => warmUpSteps(import.meta.env.VITE_VOICE_GLIDES === 'on');
