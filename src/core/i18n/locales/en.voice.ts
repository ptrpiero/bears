import { registerEnglish } from '../translations';

/** English strings that only the lazy views of Voice show, out of the startup bundle (see `../CLAUDE.md`). */
export const dictionary = {
  'voice.range': 'My range: {range}. Change',
  'voice.set': 'Set your voice',
  'voice.rest': 'Hoarse or sore? Rest today.',
};

registerEnglish(dictionary);
