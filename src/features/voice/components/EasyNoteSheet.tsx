import { stopAll, unlockAudio, type ScheduleResult } from '../../../core/audio/engine';
import { useI18n } from '../../../core/i18n';
import NoteText from '../../../core/music/components/NoteText';
import type { NoteRange } from '../../../core/music/logic/voices';
import { SpeakerIcon } from '../../../core/ui/components/icons';
import Modal from '../../../core/ui/components/Modal';
import { buttonClass } from '../../../core/ui/components/styles';

/** The note of Hold a note, moved by semitones inside the safe range and heard on demand. Every step is kept at once. */
export default function EasyNoteSheet({ open, note, range, onChange, onListen, onClose }: {
  open: boolean;
  note: number;
  /** How far the note can go. */
  range: NoteRange;
  onChange: (note: number) => void;
  onListen: () => Promise<ScheduleResult>;
  onClose: () => void;
}) {
  const { t } = useI18n();
  function move(by: -1 | 1): void {
    const next = note + by;
    if (next < range.low || next > range.high) return;
    // The note still sounding is no longer the one on screen.
    stopAll();
    onChange(next);
  }
  function listen(): void {
    void unlockAudio();
    void onListen().catch(() => undefined);
  }
  const stepClass = `${buttonClass} min-h-15 px-3 aria-disabled:opacity-40`;
  return (
    <Modal open={open} variant="sheet" title={t('voice.easyNote')} closeLabel={t('common.close')} onClose={() => {
      stopAll();
      onClose();
    }}>
      <div className="flex flex-col gap-3.5 px-5 pt-1 pb-5 short-landscape:flex-row short-landscape:gap-3">
        <div className="grid flex-2 grid-cols-[1fr_5.5rem_1fr] items-center gap-3">
          <button type="button" aria-disabled={note <= range.low} onClick={() => move(-1)} className={stepClass}>{t('voice.easyNote.lower')}</button>
          <output className="text-center text-[2rem] leading-none font-extrabold"><NoteText midi={note} /></output>
          <button type="button" aria-disabled={note >= range.high} onClick={() => move(1)} className={stepClass}>{t('voice.easyNote.higher')}</button>
        </div>
        <button type="button" onClick={listen} className={`${buttonClass} min-h-14 flex-1`}>
          <SpeakerIcon className="text-[1.375rem]" /> {t('voice.easyNote.listen')}
        </button>
      </div>
    </Modal>
  );
}
