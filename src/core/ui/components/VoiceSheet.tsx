import { useId } from 'react';
import { useI18n } from '../../i18n';
import RangeLabel from '../../music/components/RangeLabel';
import { toggleVoice, VOICE_RANGES, VOICES } from '../../music/logic/voices';
import type { Settings } from '../../settings/logic/settings';
import { CheckIcon } from './viewIcons';
import Modal from './Modal';
import { choiceClass } from './styles';

/** The voices, with their ranges: they set the range of the sung notes. Any number, at least one stays on. */
export default function VoiceSheet({ open, voices, onChange, onClose }: {
  open: boolean;
  voices: Settings['voices'];
  onChange: (voices: Settings['voices']) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const titleId = useId();
  return (
    <Modal open={open} variant="sheet" title={t('start.voice')} titleId={titleId} closeLabel={t('common.close')} onClose={onClose}>
      <fieldset aria-labelledby={titleId} className="grid min-w-0 grid-cols-2 gap-2 px-4 pt-1 pb-5 text-left short-landscape:grid-cols-4">
        {VOICES.map((v) => {
          const on = voices.includes(v);
          return (
            <label
              key={v}
              className={`relative flex min-h-16 cursor-pointer flex-col justify-center rounded-button px-4 py-2 ${choiceClass(on)}`}
            >
              <input type="checkbox" className="sr-only" checked={on} onChange={() => onChange(toggleVoice(voices, v))} />
              <span className="text-base">{t(`voice.${v}.name`)}</span>
              <span className="sr-only">, </span>
              <span><RangeLabel {...VOICE_RANGES[v]} /></span>
              {on && <CheckIcon className="absolute top-3 right-3 text-base" />}
            </label>
          );
        })}
      </fieldset>
    </Modal>
  );
}
