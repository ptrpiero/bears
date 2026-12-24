import { useId, useState } from 'react';
import { isMicSupported } from '../../audio/useMicPitch';
import { useI18n } from '../../i18n';
import { PRACTICES, type Practice, type Settings } from '../../settings/logic/settings';
import { deferredView } from '../../../shared/app/deferredViews';
import { HeadphonesIcon, MicIcon } from './icons';
import Segmented from './Segmented';
import { SetupChip } from './SetupDetails';

/** Outside the startup bundle. */
const VoiceSheet = deferredView(() => import('./VoiceSheet'));

/**
 * The Listen / Sing pill of the Start screens, the same on both. Choosing a practice only changes the preference: the
 * microphone starts with Start, never here.
 */
export function PracticeToggle({ value, onChange }: { value: Practice; onChange: (practice: Practice) => void }) {
  const { t } = useI18n();
  const name = useId();
  return (
    <Segmented
      name={name}
      label={t('start.practice')}
      className="min-w-54 lg:min-w-60 lg:[&>label]:min-h-12"
      value={value}
      options={PRACTICES.map((id) => {
        const Icon = id === 'sing' ? MicIcon : HeadphonesIcon;
        return { id, label: <><Icon className="shrink-0 text-lg" />{t(`practice.${id}`)}</> };
      })}
      onChange={onChange}
    />
  );
}

/** Shown under the chips in Sing where the browser cannot hear: Start could not work. */
export function MicSupport() {
  const { t } = useI18n();
  const [supported] = useState(isMicSupported);
  return supported ? null : <p role="alert" className="text-center text-sm text-danger">{t('sing.micUnsupported')}</p>;
}

/** The voice in Sing: a chip with the chosen voices that opens their sheet. */
export function VoiceChip({ voices, onChange }: { voices: Settings['voices']; onChange: (voices: Settings['voices']) => void }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [first] = voices;
  return (
    <>
      <SetupChip label={t('start.voice')} icon={<MicIcon className="shrink-0 text-lg" />} onClick={() => setOpen(true)}>
        {voices.length === 1 && first ? t(`voice.${first}.name`) : (
          <>
            <span aria-hidden="true">{voices.map((v) => t(`voice.${v}`)).join(' · ')}</span>
            <span className="sr-only">{voices.map((v) => t(`voice.${v}.name`)).join(', ')}</span>
          </>
        )}
      </SetupChip>
      <VoiceSheet open={open} voices={voices} onChange={onChange} onClose={() => setOpen(false)} />
    </>
  );
}
