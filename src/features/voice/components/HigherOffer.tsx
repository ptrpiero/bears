import { useEffect, useId, useRef } from 'react';
import { useI18n } from '../../../core/i18n';
import { firstClick } from '../../../core/ui/components/firstClick';
import { buttonClass } from '../../../core/ui/components/styles';
import { ArrowUpIcon } from '../../../core/ui/components/viewIcons';

const choice = `${buttonClass} min-h-15 flex-1 px-3 short-portrait:min-h-11 short-landscape:min-h-13`;

/** After the last landed turn: three more, a little higher? Two equal answers, so neither pushes a voice that is tired.
 * On small phones it is as tall as the room the frame keeps, so the picture does not move. */
export default function HigherOffer({ onStay, onHigher }: { onStay: () => void; onHigher: () => void }) {
  const { t } = useI18n();
  const id = useId();
  const questionRef = useRef<HTMLParagraphElement>(null);
  // Neither answer is the main one: the focus goes to the question.
  useEffect(() => questionRef.current?.focus(), []);
  return (
    <>
      <div className="text-center">
        <p ref={questionRef} id={id} tabIndex={-1} className="text-xl leading-tight font-extrabold outline-none short-portrait:text-base short-landscape:text-lg">{t('voice.arpeggio.ask')}</p>
        <p id={`${id}-easy`} className="text-[0.9375rem] leading-tight text-muted short-portrait:text-sm">{t('voice.arpeggio.easy')}</p>
      </div>
      <div role="group" aria-labelledby={id} aria-describedby={`${id}-easy`} className="flex w-full gap-3 short-landscape:max-[48rem]:flex-col-reverse short-landscape:max-[48rem]:gap-2">
        <button type="button" onClick={firstClick(onStay)} className={choice}>{t('exercise.suggestionDismiss')}</button>
        <button type="button" onClick={firstClick(onHigher)} className={choice}><ArrowUpIcon className="shrink-0 text-[1.375rem] short-portrait:hidden short-landscape:hidden" /> {t('voice.arpeggio.higher')}</button>
      </div>
    </>
  );
}
