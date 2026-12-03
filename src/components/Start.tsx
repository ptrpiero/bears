import { isAudioSupported } from '../audio/engine';
import { isMicSupported } from '../audio/useMicPitch';
import { useI18n } from '../i18n';
import { levelLabel, modeLabel } from '../i18n/labels';
import { isIOS } from '../platform';
import { modeForPractice } from '../logic/modes';
import type { Settings } from '../storage';
import { InfoIcon, MicIcon, PlayIcon } from './icons';
import { ModeIcon } from './ModeIcon';

interface StartProps {
  settings: Settings;
  intervalCount: number;
  onStart: () => void;
  onOpenSettings: () => void;
}

const supported = isAudioSupported();
const ios = isIOS();
const micSupported = isMicSupported();

export default function Start({ settings, intervalCount, onStart, onOpenSettings }: StartProps) {
  const { t } = useI18n();
  const sing = settings.practice === 'sing';
  const mode = modeForPractice(settings.mode, sing);
  return (
    <section
      aria-labelledby="start-title"
      className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-10 py-8 text-center"
    >
      <div className="space-y-3">
        <p className="text-sm font-semibold tracking-widest text-accent-text uppercase">{t('start.kicker')}</p>
        <h2 id="start-title" className="font-display text-4xl font-extrabold tracking-tight text-balance sm:text-5xl">
          {t('start.title')}
        </h2>
        <p className="text-balance text-muted">{t(sing ? 'start.subtitleSing' : 'start.subtitle')}</p>
      </div>

      {supported ? (
        <button
          type="button"
          onClick={onStart}
          className="group relative grid size-44 place-items-center rounded-full outline-offset-8"
        >
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-accent/25 motion-safe:animate-ring"
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-accent/20 [animation-delay:1.2s] motion-safe:animate-ring"
          />
          <span className="relative grid size-full place-items-center rounded-full bg-brand text-accent-ink shadow-xl shadow-accent/30 transition group-hover:brightness-110 group-active:scale-95">
            <span className="flex flex-col items-center gap-1">
              <PlayIcon className="ml-1.5 text-5xl" />
              <span className="font-display text-xl font-bold">{t('start.begin')}</span>
            </span>
          </span>
        </button>
      ) : (
        <p role="alert" className="rounded-2xl bg-danger-soft p-4 text-danger-text">
          {t('start.unsupported')}
        </p>
      )}

      <div className="flex w-full flex-col items-center gap-3">
        <div className="flex flex-wrap justify-center gap-2" aria-label={t('start.currentSettings')}>
          {sing && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold transition-colors hover:border-accent"
            >
              <MicIcon className="text-accent-text" />
              {t('start.sing')}
              {settings.voice !== 'any' && <span className="text-muted">· {t(`voice.${settings.voice}.name`)}</span>}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold transition-colors hover:border-accent"
          >
            <ModeIcon mode={mode} className="text-accent-text" />
            {modeLabel(t, mode)}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold transition-colors hover:border-accent"
          >
            {levelLabel(t, settings.level)}
            <span className="text-muted">· {t('start.intervalCount', { n: intervalCount })}</span>
          </button>
        </div>
        <p className="text-xs text-muted">{t(sing ? 'start.hintSing' : 'start.hint')}</p>
        {sing && (
          <p
            role={micSupported ? undefined : 'alert'}
            className={`text-xs ${micSupported ? 'text-muted' : 'text-danger'}`}
          >
            {t(micSupported ? 'start.micNote' : 'sing.micUnsupported')}
          </p>
        )}
      </div>

      {ios && (
        <p className="flex items-start gap-2 text-left text-sm text-muted">
          <InfoIcon className="mt-0.5 shrink-0" />
          <span>
            {t('start.ios')}
          </span>
        </p>
      )}
    </section>
  );
}
