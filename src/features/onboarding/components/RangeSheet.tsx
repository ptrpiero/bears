import { useState } from 'react';
import { useI18n } from '../../../core/i18n';
import { FIRST_KEY, LAST_KEY } from '../../../core/music/logic/piano';
import { MIN_MEASURED_SPAN, type NoteRange } from '../../../core/music/logic/voices';
import { SpeakerIcon } from '../../../core/ui/components/icons';
import Modal from '../../../core/ui/components/Modal';
import { mainButtonClass, quietButtonClass } from '../../../core/ui/components/styles';
import NoteText from './NoteText';

/** The range by hand: each change sounds the new note, so a range can be chosen by ear. */
export default function RangeSheet({ initial, onPreview, onDone, onClose }: {
  initial: NoteRange;
  /** Plays the notes one after the other. */
  onPreview: (midis: readonly number[]) => void;
  onDone: (range: NoteRange) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [range, setRange] = useState(initial);

  function adjust(edge: keyof NoteRange, by: number): void {
    const next = { ...range, [edge]: range[edge] + by };
    if (next.low < FIRST_KEY || next.high > LAST_KEY || next.high - next.low < MIN_MEASURED_SPAN) return;
    setRange(next);
    onPreview([next[edge]]);
  }

  return (
    <Modal open variant="sheet" title={t('voice.mine')} closeLabel={t('common.close')} onClose={onClose}>
      <div className="space-y-3 px-5 pt-2 pb-5">
        {(['low', 'high'] as const).map((edge) => {
          const label = t(edge === 'low' ? 'onboarding.low' : 'onboarding.high');
          const atMinSpan = range.high - range.low === MIN_MEASURED_SPAN;
          return (
            <div key={edge} role="group" aria-label={label} className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold">{label}</span>
              <div className="flex items-center gap-3">
                <button type="button" aria-label={t(`onboarding.${edge}.lower`)} aria-disabled={edge === 'low' ? range.low === FIRST_KEY : atMinSpan}
                  onClick={() => adjust(edge, -1)} className="size-11 rounded-full border border-line bg-surface text-lg font-bold text-accent-text transition-colors hover:bg-surface-2 aria-disabled:opacity-40">−</button>
                <output aria-live="polite" className="min-w-10 text-center text-2xl font-extrabold tabular-nums">
                  <NoteText midi={range[edge]} />
                </output>
                <button type="button" aria-label={t(`onboarding.${edge}.raise`)} aria-disabled={edge === 'high' ? range.high === LAST_KEY : atMinSpan}
                  onClick={() => adjust(edge, 1)} className="size-11 rounded-full border border-line bg-surface text-lg font-bold text-accent-text transition-colors hover:bg-surface-2 aria-disabled:opacity-40">+</button>
              </div>
            </div>
          );
        })}
        <button type="button" onClick={() => onPreview([range.low, range.high])} className={`${quietButtonClass} w-full`}>
          <SpeakerIcon /> {t('onboarding.preview')}
        </button>
        <button type="button" onClick={() => onDone(range)} className={`${mainButtonClass} w-full`}>
          {t('common.done')}
        </button>
      </div>
    </Modal>
  );
}
