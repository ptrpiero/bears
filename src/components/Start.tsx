import { useId } from 'react';
import { isAudioSupported } from '../audio/engine';
import { isMicSupported } from '../audio/useMicPitch';
import { useI18n } from '../i18n';
import { levelLabel, modeLabel } from '../i18n/labels';
import { LEVEL_NUMBERS, type LevelSetting } from '../logic/levels';
import { MODES, modeForPractice, type Mode } from '../logic/modes';
import { noteName } from '../logic/singing';
import { rangeForVoice, VOICE_SETTINGS, type VoiceSetting } from '../logic/voices';
import type { Practice, Settings } from '../storage';
import { ChevronDownIcon, MicIcon, PlayIcon } from './icons';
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

interface PickerProps {
  id: string;
  label: string;
  hint?: string;
  display: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly { value: string; label: string }[];
}

/**
 * A tappable card that shows its label and current value, with the native <select> laid over it
 * transparently: the whole card opens the system picker on phones, and the look stays ours.
 */
function Picker({ id, label, hint, display, value, onChange, options }: PickerProps) {
  return (
    <div className="relative flex min-h-14 min-w-0 flex-1 items-center gap-1 rounded-xl border border-line bg-surface py-2 pr-2.5 pl-3 transition-colors hover:border-accent has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent">
      <span className="flex min-w-0 flex-1 flex-col">
        <label htmlFor={id} className="truncate text-[11px] leading-4 font-bold tracking-widest text-muted uppercase">
          {label}
          {hint && <span className="font-semibold tracking-normal normal-case"> · {hint}</span>}
        </label>
        <span aria-hidden="true" className="truncate text-base leading-6 font-semibold text-ink">
          {display}
        </span>
      </span>
      <ChevronDownIcon className="shrink-0 text-base text-muted" />
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0 text-base"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

const supported = isAudioSupported();
const micSupported = isMicSupported();

export default function Start({ settings, intervalCount, onStart, onChange, onOpenSettings }: StartProps) {
  const { t, language } = useI18n();
  const levelId = useId();
  const voiceId = useId();
  const modeId = useId();
  const practiceName = useId();
  const sing = settings.practice === 'sing';
  const mode = modeForPractice(settings.mode, sing);
  const voiceRange = rangeForVoice(settings.voice);
  return (
    <section
      aria-labelledby="start-title"
      className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 py-6 text-center sm:gap-10 sm:py-8"
    >
      <div className="space-y-3">
        <p className="text-sm font-semibold tracking-widest text-accent-text uppercase">{t('start.kicker')}</p>
        <h2 id="start-title" className="font-display text-4xl font-extrabold tracking-tight text-balance sm:text-5xl [@media(max-height:720px)]:text-3xl">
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
        <div className="flex gap-2">
          <Picker
            id={levelId}
            label={t('start.level')}
            display={levelLabel(t, settings.level)}
            value={String(settings.level)}
            onChange={(v) => onChange({ level: v === 'custom' ? 'custom' : (Number(v) as LevelSetting) })}
            options={LEVEL_IDS.map((l) => ({ value: String(l), label: levelLabel(t, l) }))}
          />
          {!sing && (
            <Picker
              id={modeId}
              label={t('start.direction')}
              display={modeLabel(t, mode)}
              value={mode}
              onChange={(v) => onChange({ mode: v as Mode })}
              options={MODES.map((m) => ({ value: m, label: modeLabel(t, m) }))}
            />
          )}
          {sing && (
            <Picker
              id={voiceId}
              label={t('start.voice')}
              hint={
                voiceRange
                  ? t('settings.voiceRange', {
                      low: noteName(voiceRange.low, language),
                      high: noteName(voiceRange.high, language),
                    })
                  : undefined
              }
              display={settings.voice === 'any' ? t('voice.any') : t(`voice.${settings.voice}.name`)}
              value={settings.voice}
              onChange={(v) => onChange({ voice: v as VoiceSetting })}
              options={VOICE_SETTINGS.map((v) => ({
                value: v,
                label: v === 'any' ? t('voice.any') : `${t(`voice.${v}.name`)} (${t(`voice.${v}`)})`,
              }))}
            />
          )}
        </div>
      </div>

      {supported ? (
        <button
          type="button"
          onClick={onStart}
          className="group relative grid size-44 place-items-center [@media(max-height:720px)]:size-36 rounded-full outline-offset-8"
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
              <PlayIcon className="ml-1.5 text-5xl [@media(max-height:720px)]:text-4xl" />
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
              <ModeIcon mode={mode} className="text-accent-text" />
              {modeLabel(t, mode)}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold transition-colors hover:border-accent"
          >
            {t('start.intervalCount', { n: intervalCount })}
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
