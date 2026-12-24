import { useI18n } from '../../../core/i18n';
import { useDegreeSymbol, useSpokenDegree } from '../../../core/music/components/useDegreeName';
import Modal from '../../../core/ui/components/Modal';
import { Spoken } from '../../../core/ui/components/Spoken';
import { selectedClass } from '../../../core/ui/components/styles';
import { ARPEGGIOS } from '../logic/arpeggio';
import { ARPEGGIO_LEVELS, type ArpeggioLevel } from '../logic/data';

/** The levels of Arpeggios with the notes of each. A tap chooses and closes: nothing else to confirm. */
export default function LevelsSheet({ open, level, onChoose, onClose }: {
  open: boolean;
  level: ArpeggioLevel;
  onChoose: (level: ArpeggioLevel) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const symbol = useDegreeSymbol();
  const spokenDegree = useSpokenDegree();
  return (
    <Modal open={open} variant="sheet" title={t('voice.arpeggio.title')} closeLabel={t('common.close')} onClose={onClose}>
      <div className="flex flex-col gap-2 px-5 pt-1 pb-5">
        {ARPEGGIO_LEVELS.map((id) => {
          const { level: n, mode, degrees } = ARPEGGIOS[id];
          const notes = degrees.filter((degree, i) => degrees.indexOf(degree) === i);
          return (
            <button
              key={id}
              type="button"
              aria-current={id === level || undefined}
              onClick={() => onChoose(id)}
              className={`flex min-h-15 items-center justify-between gap-3 rounded-button px-4.5 text-left text-[1.0625rem] leading-tight font-bold transition-colors short-landscape:min-h-13 ${id === level ? selectedClass : 'hover:bg-surface-2 active:bg-surface-2'}`}
            >
              <span>{t('voice.arpeggio.level', { n, mode: t(`functional.mode.${mode}`) })}</span>{' '}
              <span className="shrink-0 text-[0.9375rem] text-muted">
                <Spoken visible={notes.map(symbol).join(' · ')} spoken={notes.map(spokenDegree).join(', ')} />
              </span>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}
