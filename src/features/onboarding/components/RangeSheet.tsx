import { useState } from 'react';
import { useI18n } from '../../../core/i18n';
import { FIRST_KEY, LAST_KEY } from '../../../core/music/logic/piano';
import { MIN_MEASURED_SPAN, type NoteRange } from '../../../core/music/logic/voices';
import Modal from '../../../core/ui/components/Modal';
import NoteText from './NoteText';

export default function RangeSheet({ initial, onDone, onClose }: {
  initial: NoteRange;
  onDone: (range: NoteRange) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [range, setRange] = useState(initial);

  function adjust(edge: keyof NoteRange, by: number): void {
    setRange((previous) => {
      const next = { ...previous, [edge]: previous[edge] + by };
      return next.low >= FIRST_KEY && next.high <= LAST_KEY && next.high - next.low >= MIN_MEASURED_SPAN ? next : previous;
    });
  }

  return (
    <Modal open variant="sheet" title={t('voice.mine')} closeLabel={t('common.close')} onClose={onClose}>
      <div className="space-y-3 px-5 pt-2 pb-5">
        {(['low', 'high'] as const).map((edge) => {
          const label = t(edge === 'low' ? 'onboarding.low' : 'onboarding.high');
          const atMinSpan = range.high - range.low === MIN_MEASURED_SPAN;
          return (
            <div key={edge} role="group" aria-label={label} className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold">{label}</span>
              <div className="flex items-center gap-3">
                <button type="button" aria-label={t('onboarding.lowerNote')} aria-disabled={edge === 'low' ? range.low === FIRST_KEY : atMinSpan}
                  onClick={() => adjust(edge, -1)} className="size-11 rounded-full border border-line font-bold aria-disabled:opacity-40">−</button>
                <output aria-live="polite" className="min-w-10 text-center font-display text-2xl tabular-nums">
                  <NoteText midi={range[edge]} />
                </output>
                <button type="button" aria-label={t('onboarding.raiseNote')} aria-disabled={edge === 'high' ? range.high === LAST_KEY : atMinSpan}
                  onClick={() => adjust(edge, 1)} className="size-11 rounded-full border border-line font-bold aria-disabled:opacity-40">+</button>
              </div>
            </div>
          );
        })}
        <button type="button" onClick={() => onDone(range)} className="min-h-12 w-full rounded-2xl bg-accent font-bold text-accent-ink">
          {t('common.done')}
        </button>
      </div>
    </Modal>
  );
}
