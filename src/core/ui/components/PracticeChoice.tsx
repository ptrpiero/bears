import { useId, useState } from 'react';
import { isMicSupported } from '../../audio/useMicPitch';
import { useI18n } from '../../i18n';
import { PRACTICES, type Practice, type Settings } from '../../settings/logic/settings';
import { toggleVoice, VOICES } from '../../music/logic/voices';
import { chipBase } from './chips';
import { CheckIcon, MicIcon, SpeakerIcon } from './icons';

/**
 * The Listen / Sing choice of the Start screens (Training and Degrees, the same place and style on both): two radio
 * buttons drawn as cards above the Start circle; in short landscape a narrow column beside it. Choosing a practice only
 * changes the preference: the microphone starts with Start, never here.
 */
export function PracticeToggle({ value, onChange }: { value: Practice; onChange: (practice: Practice) => void }) {
  const { t } = useI18n();
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-label={t('start.practice')}
      className="grid w-full max-w-xs grid-cols-2 gap-2 short-landscape:w-40 short-landscape:shrink-0 short-landscape:max-[40rem]:w-28 short-landscape:grid-cols-1"
    >
      {PRACTICES.map((id) => (
        <label
          key={id}
          className={`flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 px-3 text-sm font-semibold transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent-strong ${
            value === id ? 'border-accent-strong bg-accent-soft text-accent-text' : 'border-line bg-surface text-muted hover:bg-surface-2 hover:text-ink'
          }`}
        >
          <input type="radio" name={name} className="sr-only" checked={value === id} onChange={() => onChange(id)} />
          {id === 'sing' ? <MicIcon className="text-2xl" /> : <SpeakerIcon className="text-2xl" />}
          {t(`practice.${id}`)}
        </label>
      ))}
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
        <p className="text-xs text-muted short-portrait:hidden short-landscape:hidden">{t('sing.micLocal')}</p>
      ) : (
        <p role="alert" className="text-xs text-danger">
          {t('sing.micUnsupported')}
        </p>
      )}
    </>
  );
}
