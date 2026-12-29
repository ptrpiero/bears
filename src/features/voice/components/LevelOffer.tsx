import { useId } from 'react';
import { useI18n } from '../../../core/i18n';

export interface Offer {
  question: string;
  accept: string;
  onAccept: () => void;
  onStay: () => void;
}

/**
 * The next goal or level, offered on Ready in place of Start: it is answered first, and never comes with anything else to
 * do. On small phones it is as tall as the room the frame keeps for the actions, so the picture does not move.
 */
export default function LevelOffer({ question, accept, onAccept, onStay }: Offer) {
  const { t } = useI18n();
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="w-full rounded-card bg-secondary-soft px-4 py-3.5 text-secondary-text short-portrait:py-2 short-landscape:p-2.5">
      <p id={id} className="mb-2.5 text-lg leading-tight font-extrabold short-portrait:mb-1.5 short-landscape:mb-1.5 short-landscape:text-base">{question}</p>
      <div className="flex gap-3 short-landscape:gap-1.5 short-landscape:max-[48rem]:flex-col">
        <button type="button" onClick={onAccept} className="min-h-13 flex-[1.3] rounded-button bg-accent px-3 leading-tight font-bold text-accent-ink transition hover:bg-accent-hover active:scale-[0.97] short-portrait:min-h-11 short-landscape:min-h-11 short-landscape:flex-auto">
          {accept}
        </button>
        <button type="button" onClick={onStay} className="min-h-13 flex-1 rounded-button px-3 text-[0.9375rem] leading-tight font-bold text-muted transition-colors hover:bg-ink/5 hover:text-ink short-portrait:min-h-11 short-landscape:min-h-11 short-landscape:flex-auto">
          {t('exercise.suggestionDismiss')}
        </button>
      </div>
    </div>
  );
}
