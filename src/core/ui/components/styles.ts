/** Class strings of the shared visual language: chips, cards, buttons and the look of what is selected. */

/** Selected (switches, tabs, chosen cards): a soft fill plus a ring, so it never relies on the fill alone. */
export const selectedClass = 'bg-accent-soft text-accent-text ring-[1.5px] ring-inset ring-accent-text';

/** A card, tile or toggle that can be chosen. The two looks never mix: a surface or hairline left on would win over the fill and thicken the ring. */
export const choiceClass = (selected: boolean): string =>
  `border transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent-text ${
    selected ? `border-transparent ${selectedClass}` : 'border-line bg-surface hover:bg-surface-2'
  }`;

/** The card of a voice type or of the measured range, where a range is chosen. */
export const voiceCardClass = (selected: boolean): string =>
  `relative flex min-h-21 flex-col items-center justify-center gap-1 rounded-button px-3 py-3 font-bold shadow-card short-portrait:min-h-16 short-portrait:py-1.5 short-landscape:min-h-14 short-landscape:py-1 ${choiceClass(selected)}`;

/** The neutral chip of the Start screens: opens a sheet or plays an example. */
export const chipClass =
  'inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-[0.9375rem] leading-tight font-bold transition-colors hover:bg-surface-2 active:bg-surface-2';

/** A surface lifted off the page. Callers set the padding. */
export const cardClass = 'rounded-card border border-line bg-surface shadow-card';

const button = 'inline-flex items-center justify-center gap-2 rounded-button px-4 text-center leading-tight transition active:scale-[0.97]';

/** Everything but the main action: a hairline and a gentle shadow. Hover is a light fill, never an accent border. */
export const buttonClass = `${button} min-h-13 border border-line bg-surface text-base font-bold text-ink shadow-card hover:bg-surface-2 disabled:opacity-40`;

/** The one main action of a screen (Next, Try again without a microphone…): the only button with the gradient. */
export const mainButtonClass = `${button} min-h-15 bg-brand text-[1.1875rem] font-extrabold text-accent-ink shadow-main hover:brightness-105 short-landscape:min-h-13 forced-colors:border`;

/** A text-only action, for shortcuts and ways out. */
export const quietButtonClass = 'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-3 text-[0.9375rem] font-bold text-accent-text transition-colors hover:bg-accent-soft';

/** The question of an exercise, its heading. */
export const questionClass =
  'mt-2 text-center text-[1.75rem] max-[21.75rem]:mt-0 max-[21.75rem]:text-2xl leading-tight font-extrabold tracking-tight text-balance short-landscape:mt-0 short-landscape:text-2xl short-landscape:[@media(height<21rem)]:sr-only lg:mt-0 lg:text-4xl';
