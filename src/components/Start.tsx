import { useId } from 'react';
import { isAudioSupported } from '../audio/engine';
import { isMicSupported } from '../audio/useMicPitch';
import { useI18n } from '../i18n';
import { levelLabel, modeLabel } from '../i18n/labels';
import { LEVEL_NUMBERS, type LevelSetting } from '../logic/levels';
import { modeForPractice } from '../logic/modes';
import { noteName } from '../logic/singing';
import { rangeForVoice, VOICE_SETTINGS, type VoiceSetting } from '../logic/voices';
import type { Practice, Settings } from '../storage';
import { MicIcon, PlayIcon } from './icons';
import { ModeIcon } from './ModeIcon';

interface StartProps {
  settings: Settings;
  intervalCount: number;
  onStart: () => void;
  onChange: (patch: Partial<Settings>) => void;
  onOpenSettings: () => void;
}

const PRACTICE_IDS: readonly Practice[] = ['choose', 'sing'];
const LEVEL_IDS: readonly LevelSetting[] = [...LEVEL_NUMBERS, 'custom'];

const selectClass =
  'min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm font-semibold text-ink hover:border-accent';

const supported = isAudioSupported();
const micSupported = isMicSupported();

export default function Start({ settings, intervalCount, onStart, onChange, onOpenSettings }: StartProps) {
  const { t, language } = useI18n();
  const levelId = useId();
  const voiceId = useId();
  const practiceName = useId();
  const sing = settings.practice === 'sing';
  const mode = modeForPractice(settings.mode, sing);
  const voiceRange = rangeForVoice(settings.voice);
  return (
    <section
      aria-labelledby="start-title"
      className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-10 py-8 text-center"
    >
      <div className="space-y-3">
        <p className="text-sm font-semibold tracking-widest text-accent-text uppercase">{t('start.kicker')}</p>
        <h2 id="start-title" className="font-display text-4xl font-extrabold tracking-tight text-balance sm:text-5xl">
          {t(sing ? 'start.title.sing' : 'start.title.choose')}
        </h2>
      </div>

      <div className="flex w-full flex-col gap-3 text-left">
        <div className="flex rounded-xl bg-surface-2 p-1" role="radiogroup" aria-label={t('start.practice')}>
          {PRACTICE_IDS.map((id) => {
            const checked = settings.practice === id;
            return (
              <label
                key={id}
                className={`flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg px-2 text-sm font-semibold transition has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent ${
                  checked ? 'bg-surface text-accent-text shadow-sm' : 'text-muted hover:text-ink'
                }`}
              >
                <input
                  type="radio"
                  name={practiceName}
                  className="sr-only"
                  checked={checked}
                  onChange={() => onChange({ practice: id })}
                />
                {id === 'sing' && <MicIcon />}
                {t(`practice.${id}`)}
              </label>
            );
          })}
        </div>
        <p className="text-center text-xs text-muted" aria-live="polite">
          {sing ? t('start.micOn') : t('start.micOff')}
        </p>
        <div className={`grid gap-3 ${sing ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <div className="space-y-1">
            <label htmlFor={levelId} className="text-xs font-bold tracking-widest text-muted uppercase">
              {t('start.level')}
            </label>
            <select
              id={levelId}
              value={settings.level}
              onChange={(e) => {
                const v = e.target.value;
                onChange({ level: v === 'custom' ? 'custom' : (Number(v) as LevelSetting) });
              }}
              className={selectClass}
            >
              {LEVEL_IDS.map((l) => (
                <option key={l} value={l}>
                  {levelLabel(t, l)}
                </option>
              ))}
            </select>
          </div>
          {sing && (
            <div className="space-y-1">
              <label htmlFor={voiceId} className="text-xs font-bold tracking-widest text-muted uppercase">
                {t('start.voice')}
              </label>
              <select
                id={voiceId}
                value={settings.voice}
                onChange={(e) => onChange({ voice: e.target.value as VoiceSetting })}
                className={selectClass}
              >
                {VOICE_SETTINGS.map((v) => (
                  <option key={v} value={v}>
                    {v === 'any' ? t('voice.any') : `${t(`voice.${v}`)} · ${t(`voice.${v}.name`)}`}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        {sing && voiceRange && (
          <p className="text-xs text-muted">
            {t('settings.voiceRange', {
              low: noteName(voiceRange.low, language),
              high: noteName(voiceRange.high, language),
            })}
          </p>
        )}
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
        {sing && !micSupported && (
          <p role="alert" className="text-xs text-danger">
            {t('sing.micUnsupported')}
          </p>
        )}
      </div>
    </section>
  );
}
