import { useId, useState } from 'react';
import { isMicSupported } from '../../audio/useMicPitch';
import { useI18n } from '../../i18n';
import { PRACTICES, type Practice, type Settings } from '../../settings/logic/settings';
import { toggleVoice, VOICES } from '../../music/logic/voices';
import { chipBase } from './chips';
import { CheckIcon, MicIcon, SpeakerIcon } from './icons';
import Segmented from './Segmented';

/**
 * The Listen / Sing switch of the Start screens (Training and Degrees): one choice of two, drawn like the domain switch
 * above it. Choosing a practice only changes the preference: the microphone starts with Start, never here.
 */
export function PracticeToggle({ value, onChange }: { value: Practice; onChange: (practice: Practice) => void }) {
  const { t } = useI18n();
  const name = useId();
  return (
    <div className="w-full short-landscape:col-start-1 short-landscape:row-start-2 short-landscape:self-start">
      <Segmented
        name={name}
        label={t('start.practice')}
        value={value}
        options={PRACTICES.map((id) => ({
          id,
          label: <span className="inline-flex items-center gap-2">{id === 'sing' ? <MicIcon /> : <SpeakerIcon />}{t(`practice.${id}`)}</span>,
        }))}
        onChange={onChange}
      />
    </div>
  );
}

/**
 * What singing adds under the chips of a Start screen: the voice chips (they set the range of the sung notes, at
 * least one stays on) and where the voice goes (nowhere) or, without microphone support, an alert.
 */
export function SingSetup({ voices, onChange }: { voices: Settings['voices']; onChange: (voices: Settings['voices']) => void }) {
  const { t } = useI18n();
  const [supported] = useState(isMicSupported);
  return (
    <>
      <div className="flex flex-wrap justify-center gap-2" role="group" aria-label={t('start.voice')}>
        {VOICES.map((v) => {
          const on = voices.includes(v);
          return (
            <button
              key={v}
              type="button"
              aria-pressed={on}
              aria-label={t(`voice.${v}.name`)}
              onClick={() => onChange(toggleVoice(voices, v))}
              className={`${chipBase} min-w-11 justify-center ${
                on
                  ? 'border-accent-strong bg-accent text-accent-ink shadow-md shadow-accent/30 hover:bg-accent-hover'
                  : 'border-dashed border-muted/50 text-muted hover:border-accent hover:text-ink'
              }`}
            >
              {on && <CheckIcon className="text-base" />}
              {t(`voice.${v}`)}
            </button>
          );
        })}
      </div>
      {supported ? (
        <p className="text-xs text-muted tiny-portrait:sr-only">{t('sing.micLocal')}</p>
      ) : (
        <p role="alert" className="text-xs text-danger">
          {t('sing.micUnsupported')}
        </p>
      )}
    </>
  );
}
