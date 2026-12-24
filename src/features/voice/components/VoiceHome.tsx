import type { RefObject } from 'react';
import { useI18n } from '../../../core/i18n';
import '../../../core/i18n/locales/en.voice';
import type { NoteRange } from '../../../core/music/logic/voices';
import { ChevronDownIcon, VoiceIcon } from '../../../core/ui/components/icons';
import { chipClass } from '../../../core/ui/components/styles';

/** The Voice page of the home. */
export default function VoiceHome({ range, onRange, chipRef }: {
  /** The player's range, or null while it is not known. */
  range: NoteRange | null;
  /** Opens the range question. */
  onRange: () => void;
  chipRef: RefObject<HTMLButtonElement | null>;
}) {
  const { t } = useI18n();
  return (
    <section aria-label={t('pager.voice')} className="flex flex-1 flex-col items-center justify-center gap-5 py-2 text-center">
      <p className="text-[0.9375rem] leading-tight">{t('voice.rest')}</p>
      <button type="button" ref={chipRef} onClick={onRange} className={chipClass}>
        <VoiceIcon className="shrink-0 text-xl" />
        {range ? <RangeText {...range} /> : t('voice.set')}
      </button>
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
