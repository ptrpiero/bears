import type { Ref } from 'react';
import { useI18n } from '../../../core/i18n';
import { firstClick } from '../../../core/ui/components/firstClick';
import { SpeakerIcon } from '../../../core/ui/components/icons';
import { buttonClass, mainButtonClass } from '../../../core/ui/components/styles';
import { ArrowRightIcon, ReplayIcon } from '../../../core/ui/components/viewIcons';

/** The icons leave the room to the words on small phones. */
const icon = 'text-[1.375rem] short-portrait:hidden short-landscape:hidden';
const side = `${buttonClass} min-h-15 flex-1 px-3 short-landscape:min-h-13`;

/** What to do after a try: Next and Again once it landed; otherwise Try again, with Compare where there is a pitch to compare. */
export default function ResultActions({ landed, heard, again = 'sing.retry', mainRef, onRetry, onNext, onCompare }: {
  landed: boolean;
  /** Without a voice, a tip comes with Try again. */
  heard: boolean;
  /** What the new try is called after a miss: Listen again when the notes have to be heard first. */
  again?: 'sing.retry' | 'voice.arpeggio.listenAgain';
  /** The way on: the focus goes to it. */
  mainRef: Ref<HTMLButtonElement>;
  onRetry: () => void;
  onNext: () => void;
  onCompare?: (() => void) | null;
}) {
  const { t } = useI18n();
  const RetryIcon = again === 'sing.retry' ? ReplayIcon : SpeakerIcon;
  return (
    <>
      {!heard && <p id="voice-closer" className="leading-snug text-muted">{t('voice.closer')}</p>}
      <div className="flex w-full gap-3 short-landscape:max-[48rem]:flex-col-reverse short-landscape:max-[48rem]:gap-2">
        {landed ? (
          <button type="button" onClick={firstClick(onRetry)} className={side}>
            <ReplayIcon className={icon} /> {t('voice.again')}
          </button>
        ) : onCompare && (
          <button type="button" onClick={firstClick(onCompare)} aria-label={t('sing.compareLabel')} className={side}>
            <SpeakerIcon className={icon} /> {t('sing.compare')}
          </button>
        )}
        <button ref={mainRef} type="button" onClick={firstClick(landed ? onNext : onRetry)} aria-describedby={heard ? undefined : 'voice-closer'} className={`${mainButtonClass} flex-[1.3] px-3 short-landscape:max-[40rem]:text-base`}>
          {landed
            ? <>{t('exercise.next')} <ArrowRightIcon className={icon} /></>
            : <><RetryIcon className={icon} /> {t(again)}</>}
        </button>
      </div>
    </>
  );
}
