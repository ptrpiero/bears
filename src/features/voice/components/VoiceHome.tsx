import type { ReactNode, RefObject } from 'react';
import { useI18n } from '../../../core/i18n';
import '../../../core/i18n/locales/en.voice';
import type { NoteRange } from '../../../core/music/logic/voices';
import { ChevronDownIcon, VoiceIcon } from '../../../core/ui/components/icons';
import { cardClass, chipClass } from '../../../core/ui/components/styles';
import { HoldIcon, StepsIcon } from '../../../core/ui/components/viewIcons';
import type { VoiceScreenId } from '../app/useVoiceScreen';
import { ARPEGGIOS } from '../logic/arpeggio';
import type { ArpeggioLevel } from '../logic/data';

/** The Voice page of the home. */
export default function VoiceHome({ range, arpeggio, onRange, chipRef, onOpen, tiles }: {
  /** The player's range, or null while it is not known. */
  range: NoteRange | null;
  /** The level of Arpeggios in use, named by its tile. */
  arpeggio: ArpeggioLevel;
  /** Opens the range question. */
  onRange: () => void;
  chipRef: RefObject<HTMLButtonElement | null>;
  /** Opens the screen of a tile. */
  onOpen: (screen: VoiceScreenId) => void;
  /** Filled with the tiles: the focus comes back to the one that was opened. */
  tiles: RefObject<Partial<Record<VoiceScreenId, HTMLButtonElement | null>>>;
}) {
  const { t } = useI18n();
  const tile = (id: VoiceScreenId, icon: ReactNode, name: string, about: string) => (
    <button
      type="button"
      ref={(el) => { tiles.current[id] = el; }}
      onClick={() => onOpen(id)}
      className={`${cardClass} flex min-h-28 flex-col items-start gap-0.5 rounded-3xl p-3.5 text-left transition-colors hover:bg-surface-2 active:bg-surface-2 short-landscape:min-h-23 short-landscape:p-3`}
    >
      <span className="mb-1.5 grid size-10 place-items-center rounded-chip bg-accent-soft text-[1.375rem] text-accent-text">{icon}</span>
      <span className="text-[1.0625rem] leading-tight font-extrabold">{name}</span>{' '}
      <span className="text-sm leading-tight text-muted short-landscape:text-[0.8125rem]">{about}</span>
    </button>
  );
  return (
    <section aria-label={t('pager.voice')} className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-4 pt-2 pb-3 short-landscape:gap-2 short-landscape:pt-0">
      <p className="text-center text-[0.9375rem] leading-tight">{t('voice.rest')}</p>
      <div className="flex items-center justify-between gap-2 pl-1">
        <h2 className="text-base font-extrabold">{t('voice.exercises')}</h2>
        <button type="button" ref={chipRef} onClick={onRange} className={chipClass}>
          <VoiceIcon className="shrink-0 text-xl" />
          {range ? <RangeText {...range} /> : t('voice.set')}
        </button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {tile('hold', <HoldIcon />, t('voice.hold.title'), t('voice.hold.tile'))}
        {tile('arpeggio', <StepsIcon />, t('voice.arpeggio.title'), t('voice.arpeggio.tile', { mode: t(`functional.mode.${arpeggio}`), n: ARPEGGIOS[arpeggio].level }))}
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
