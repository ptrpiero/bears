import type { ReactNode, RefObject } from 'react';
import { useI18n } from '../../../core/i18n';
import '../../../core/i18n/locales/en.voice';
import type { NoteRange } from '../../../core/music/logic/voices';
import { firstClick } from '../../../core/ui/components/firstClick';
import { ChevronDownIcon, PlayIcon, VoiceIcon } from '../../../core/ui/components/icons';
import { cardClass, chipClass, mainButtonClass } from '../../../core/ui/components/styles';
import { HoldIcon, StepsIcon } from '../../../core/ui/components/viewIcons';
import type { VoiceScreenId } from '../app/useVoiceScreen';
import { ARPEGGIOS } from '../logic/arpeggio';
import type { ArpeggioLevel } from '../logic/data';
import { WARM_UP_MINUTES, WARM_UP_STEPS } from '../logic/warmUp';
import { STEP_ICONS } from './stepIcons';

/** The Voice page of the home: the warm-up is the main card, the exercises are tiles under it (beside it in short landscape). */
export default function VoiceHome({ range, arpeggio, onRange, chipRef, onOpen, openers }: {
  /** The player's range, or null while it is not known. */
  range: NoteRange | null;
  /** The level of Arpeggios in use, named by its tile. */
  arpeggio: ArpeggioLevel;
  /** Opens the range question. */
  onRange: () => void;
  chipRef: RefObject<HTMLButtonElement | null>;
  /** Opens the warm-up or an exercise. */
  onOpen: (screen: VoiceScreenId) => void;
  /** Filled with the buttons that open: the focus comes back to the one that was tapped. */
  openers: RefObject<Partial<Record<VoiceScreenId, HTMLButtonElement | null>>>;
}) {
  const { t } = useI18n();
  const opener = (id: VoiceScreenId) => (el: HTMLButtonElement | null) => { openers.current[id] = el; };
  const tile = (id: VoiceScreenId, icon: ReactNode, name: string, about: string) => (
    <button
      type="button"
      ref={opener(id)}
      onClick={() => onOpen(id)}
      className={`${cardClass} flex min-h-28 flex-col items-start gap-0.5 rounded-3xl p-3.5 text-left transition-colors hover:bg-surface-2 active:bg-surface-2 short-portrait:min-h-23 short-portrait:p-2.5 short-landscape:min-h-23 short-landscape:p-3`}
    >
      <span className="mb-1.5 grid size-10 short-portrait:mb-1 short-portrait:size-9 place-items-center rounded-chip bg-accent-soft text-[1.375rem] text-accent-text">{icon}</span>
      <span className="text-[1.0625rem] leading-tight font-extrabold short-portrait:text-base">{name}</span>{' '}
      <span className="text-sm leading-tight text-muted short-portrait:text-[0.8125rem] short-landscape:text-[0.8125rem]">{about}</span>
    </button>
  );
  return (
    <section aria-label={t('pager.voice')} className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-3.5 pt-2 pb-3 short-portrait:gap-1.5 short-portrait:pt-0 short-landscape:grid short-landscape:max-w-none short-landscape:grid-cols-2 short-landscape:items-start short-landscape:gap-x-5 short-landscape:pt-0 short-landscape:pb-1">
      <section aria-labelledby="warm-up" className={`${cardClass} flex flex-col gap-3.5 p-4 short-portrait:gap-1.5 short-portrait:px-3.5 short-portrait:py-2.5 short-landscape:gap-2 short-landscape:px-3.5 short-landscape:py-3 short-landscape:max-[40rem]:gap-1.5 short-landscape:max-[40rem]:py-2`}>
        <div className="flex items-baseline justify-between gap-2">
          <h2 id="warm-up" className="text-[1.625rem] leading-[1.1] font-extrabold short-portrait:text-[1.375rem] short-landscape:text-[1.375rem]">{t('voice.warmUp')}</h2>
          <span className="shrink-0 text-[0.9375rem] font-extrabold text-muted">{t('voice.warmUp.minutes', { n: WARM_UP_MINUTES })}</span>
        </div>
        <ol className="isolate flex short-landscape:max-[40rem]:-mx-1.5">
          {WARM_UP_STEPS.map(({ id }, i) => {
            const Icon = STEP_ICONS[id];
            return (
              <li key={id} className="relative flex min-w-0 flex-1 flex-col items-center gap-1.25 short-landscape:max-[40rem]:flex-auto">
                {/* The way from the step before, and on to the next: in the narrowest card a step is as wide as its name. */}
                <span className={`absolute top-6 -z-10 h-0.75 bg-line short-portrait:top-5 short-landscape:top-5 short-landscape:max-[40rem]:top-4 ${i > 0 ? 'left-0' : 'left-1/2'} ${i < WARM_UP_STEPS.length - 1 ? 'right-0' : 'right-1/2'}`} />
                <span className="relative grid size-13 place-items-center rounded-full bg-surface-2 text-2xl short-portrait:size-10.5 short-portrait:text-xl short-landscape:size-10.5 short-landscape:text-xl short-landscape:max-[40rem]:size-9"><Icon /></span>
                <span className="text-xs whitespace-nowrap text-muted">{t(`voice.warmUp.${id}`)}</span>
              </li>
            );
          })}
        </ol>
        <button type="button" ref={opener('warmUp')} onClick={firstClick(() => onOpen('warmUp'))} aria-describedby="warm-up" className={`${mainButtonClass} w-full short-portrait:min-h-13 short-landscape:max-[40rem]:min-h-11`}>
          <PlayIcon className="text-[1.375rem]" /> {t('start.begin')}
        </button>
        <p className="text-center text-[0.9375rem] leading-tight text-balance short-portrait:text-[0.8125rem] short-landscape:max-[40rem]:text-[0.8125rem]">{t('voice.rest')}</p>
      </section>
      <div className="flex flex-col gap-2 short-portrait:gap-1 short-landscape:gap-1.5">
        <div className="flex min-h-11 items-center justify-between gap-2 pl-1">
          <h2 className="text-base font-extrabold">{t('voice.exercises')}</h2>
          <button type="button" ref={chipRef} onClick={onRange} className={chipClass}>
            <VoiceIcon className="shrink-0 text-xl" />
            {range ? <RangeText {...range} /> : t('voice.set')}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 short-portrait:gap-2 short-landscape:gap-2">
          {tile('hold', <HoldIcon />, t('voice.hold.title'), t('voice.hold.tile'))}
          {tile('arpeggio', <StepsIcon />, t('voice.arpeggio.title'), t('voice.arpeggio.tile', { mode: t(`functional.mode.${arpeggio}`), n: ARPEGGIOS[arpeggio].level }))}
        </div>
      </div>
    </section>
  );
}

function RangeText({ low, high }: NoteRange) {
  const { t, noteName, spokenNoteName } = useI18n();
  return (
    <>
      <span aria-hidden="true">{t('settings.voiceRange', { low: noteName(low), high: noteName(high) })}</span>
      <span className="sr-only">
        {t('voice.range', { range: t('settings.voiceRange', { low: spokenNoteName(low), high: spokenNoteName(high) }) })}
      </span>
      <ChevronDownIcon className="-mr-1 shrink-0" />
    </>
  );
}
