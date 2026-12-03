import { useEffect, useId, useRef, type ReactNode } from 'react';
import { playNote } from '../audio/engine';
import { isMicSupported } from '../audio/useMicPitch';
import { useI18n } from '../i18n';
import { intervalName, intervalShort, levelLabel, modeLabel } from '../i18n/labels';
import { LANGUAGES, type LanguagePreference } from '../i18n/translations';
import { INTERVALS, sortIntervalIds, type IntervalId } from '../logic/intervals';
import {
  intervalsForLevel,
  LEVEL_NUMBERS,
  MIN_CUSTOM_INTERVALS,
  resolveIntervals,
  type LevelSetting,
} from '../logic/levels';
import { MODES, modeForPractice, SING_MODES, type Mode } from '../logic/modes';
import { noteName, TOLERANCE_MAX, TOLERANCE_MIN } from '../logic/singing';
import { rangeForVoice, VOICE_SETTINGS, type Voice, type VoiceSetting } from '../logic/voices';
import type { TFunction } from '../i18n';
import {
  NOTE_DURATION_MAX,
  NOTE_DURATION_MIN,
  type Practice,
  type Settings as SettingsT,
  type ThemePreference,
  type Timbre,
} from '../storage';
import { CheckIcon, CrossIcon, PlayIcon } from './icons';
import { ModeIcon } from './ModeIcon';

interface SettingsProps {
  open: boolean;
  settings: SettingsT;
  onChange: (patch: Partial<SettingsT>) => void;
  onClose: () => void;
}

const TIMBRE_IDS: readonly Timbre[] = ['sine', 'triangle', 'piano'];
const PRACTICE_IDS: readonly Practice[] = ['choose', 'sing'];
const THEME_IDS: readonly ThemePreference[] = ['system', 'light', 'dark'];
const LANGUAGE_IDS: readonly LanguagePreference[] = ['system', ...LANGUAGES];

function levelOptions(t: TFunction): { id: LevelSetting; label: string; ariaLabel: string }[] {
  return [
    ...LEVEL_NUMBERS.map((n) => ({ id: n as LevelSetting, label: String(n), ariaLabel: levelLabel(t, n) })),
    { id: 'custom', label: t('level.customShort'), ariaLabel: levelLabel(t, 'custom') },
  ];
}

function Fieldset({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <fieldset className="min-w-0 space-y-3">
        <legend className="mb-3 text-xs font-bold tracking-widest text-muted uppercase">{legend}</legend>
        {children}
      </fieldset>
    </div>
  );
}

interface SegmentedProps<T extends string | number> {
  name: string;
  value: T;
  options: readonly { id: T; label: ReactNode; ariaLabel?: string }[];
  onChange: (value: T) => void;
}

function Segmented<T extends string | number>({ name, value, options, onChange }: SegmentedProps<T>) {
  return (
    <div className="flex rounded-xl bg-surface-2 p-1">
      {options.map((opt) => {
        const checked = opt.id === value;
        return (
          <label
            key={String(opt.id)}
            className={`flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-lg px-2 text-center text-sm font-semibold transition has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent ${
              checked ? 'bg-surface text-accent-text shadow-sm' : 'text-muted hover:text-ink'
            }`}
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={checked}
              onChange={() => onChange(opt.id)}
              aria-label={opt.ariaLabel}
            />
            {opt.label}
          </label>
        );
      })}
    </div>
  );
}

export default function Settings({ open, settings, onChange, onClose }: SettingsProps) {
  const { t, language } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const volumeId = useId();
  const durationId = useId();
  const toleranceId = useId();
  const nameBase = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  const durationText = settings.noteDuration.toFixed(1).replace('.', language === 'it' ? ',' : '.');
  const micSupported = isMicSupported();
  const voiceRange = rangeForVoice(settings.voice);
  const singing = settings.practice === 'sing';
  const modes = singing ? SING_MODES : MODES;
  const activeMode = modeForPractice(settings.mode, singing);
  const selected = resolveIntervals(settings.level, settings.customIntervals);

  function toggleInterval(id: IntervalId): void {
    const has = selected.includes(id);
    if (has && selected.length <= MIN_CUSTOM_INTERVALS) return;
    const next = has ? selected.filter((x) => x !== id) : [...selected, id];
    const sorted = sortIntervalIds(next);
    // Se la selezione coincide con un livello, torna a quel livello.
    const matching = LEVEL_NUMBERS.find((n) => {
      const lv = sortIntervalIds(intervalsForLevel(n));
      return lv.length === sorted.length && lv.every((x, i) => x === sorted[i]);
    });
    onChange(matching ? { level: matching } : { level: 'custom', customIntervals: sorted });
  }

  function testSound(): void {
    void playNote(60, { volume: settings.volume, duration: settings.noteDuration, timbre: settings.timbre }).catch(
      () => undefined,
    );
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-3xl bg-bg p-0 text-ink sm:m-auto sm:max-w-lg sm:rounded-3xl lg:my-0 lg:mr-0 lg:ml-auto lg:h-dvh lg:max-h-dvh lg:max-w-md lg:rounded-none lg:rounded-l-3xl"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-bg/90 px-5 py-3 backdrop-blur">
        <div>
          <h2 id={titleId} className="font-display text-xl font-bold">
            {t('settings.title')}
          </h2>
          <p className="text-sm text-muted" aria-live="polite">
            {t('settings.summary', { level: levelLabel(t, settings.level), n: selected.length })}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="grid size-12 place-items-center rounded-full text-xl text-muted hover:bg-surface-2 hover:text-ink"
          aria-label={t('settings.close')}
        >
          <CrossIcon />
        </button>
      </div>

      <div className="space-y-4 px-4 pt-4 pb-[max(env(safe-area-inset-bottom),1.5rem)] sm:px-5">
        <Fieldset legend={t('settings.practice')}>
          <Segmented
            name={`${nameBase}-practice`}
            value={settings.practice}
            options={PRACTICE_IDS.map((id) => ({
              id,
              label: t(id === 'sing' ? 'settings.practiceSing' : 'settings.practiceChoose'),
            }))}
            onChange={(practice) => onChange({ practice })}
          />
          <p className="text-xs text-muted">
            {t(settings.practice === 'sing' ? 'settings.practiceHintSing' : 'settings.practiceHintChoose')}
          </p>
          {settings.practice === 'sing' && !micSupported && (
            <p role="alert" className="text-xs text-danger">
              {t('sing.micUnsupported')}
            </p>
          )}
        </Fieldset>

        <Fieldset legend={t('settings.mode')}>
          <div className={`grid gap-1 rounded-xl bg-surface-2 p-1 ${singing ? 'grid-cols-3 max-[359px]:grid-cols-2 max-[359px]:[&>label:last-child:nth-child(odd)]:col-span-2' : 'grid-cols-2'}`}>
            {modes.map((m) => (
              <ModeOption
                key={m}
                name={`${nameBase}-mode`}
                mode={m}
                label={modeLabel(t, m)}
                checked={activeMode === m}
                onSelect={(mode) => onChange({ mode })}
              />
            ))}
          </div>
        </Fieldset>

        <Fieldset legend={t('settings.level')}>
          <Segmented
            name={`${nameBase}-level`}
            value={settings.level}
            options={levelOptions(t)}
            onChange={(level) => onChange({ level })}
          />
        </Fieldset>

        <Fieldset legend={t('settings.voice')}>
          <Segmented
            name={`${nameBase}-voice`}
            value={settings.voice}
            options={VOICE_SETTINGS.map((id: VoiceSetting) => ({
              id,
              label:
                id === 'any' ? (
                  t('voice.any')
                ) : (
                  <span className="flex flex-col items-center leading-tight">
                    <span className="text-base font-bold">{t(`voice.${id}`)}</span>
                    <span className="text-[11px] font-medium">{t(`voice.${id}.name`)}</span>
                  </span>
                ),
              ariaLabel: id === 'any' ? t('voice.any') : t(`voice.${id}.name`),
            }))}
            onChange={(voice) => onChange({ voice })}
          />
          <p className="text-xs text-muted">
            {voiceRange
              ? t('settings.voiceRange', {
                  name: t(`voice.${settings.voice as Voice}.name`),
                  low: noteName(voiceRange.low, language),
                  high: noteName(voiceRange.high, language),
                })
              : t('settings.voiceAny')}
          </p>
        </Fieldset>

        <Fieldset legend={t('settings.included', { n: selected.length })}>
          <div className="grid grid-cols-3 gap-2">
            {INTERVALS.map((interval) => {
              const checked = selected.includes(interval.id);
              const locked = checked && selected.length <= MIN_CUSTOM_INTERVALS;
              return (
                <label
                  key={interval.id}
                  title={intervalName(t, interval.id)}
                  className={`relative flex min-h-12 cursor-pointer items-center justify-center rounded-xl border-2 px-1 text-center text-sm font-semibold transition has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent ${
                    checked
                      ? 'border-accent bg-accent-soft text-accent-text'
                      : 'border-line text-muted hover:border-accent/60 hover:text-ink'
                  } ${locked ? 'cursor-not-allowed' : ''}`}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={checked}
                    disabled={locked}
                    aria-label={intervalName(t, interval.id)}
                    onChange={() => toggleInterval(interval.id)}
                  />
                  {checked && <CheckIcon aria-hidden="true" className="absolute top-1 right-1 text-xs" />}
                  {intervalShort(t, interval.id)}
                </label>
              );
            })}
          </div>
          <p className="text-xs text-muted">
            {settings.level === 'custom'
              ? t('settings.customHint', { min: MIN_CUSTOM_INTERVALS })
              : t('settings.switchHint', { min: MIN_CUSTOM_INTERVALS })}
          </p>
        </Fieldset>

        {singing && (
          <Fieldset legend={t('settings.singing')}>
            <div className="space-y-1">
              <div className="flex justify-between text-sm">
                <label htmlFor={toleranceId} className="font-medium">
                  {t('settings.tolerance')}
                </label>
                <output htmlFor={toleranceId}>{t('settings.toleranceValue', { n: settings.tolerance })}</output>
              </div>
              <input
                id={toleranceId}
                type="range"
                min={TOLERANCE_MIN}
                max={TOLERANCE_MAX}
                step={5}
                value={settings.tolerance}
                aria-valuetext={t('settings.toleranceValue', { n: settings.tolerance })}
                onChange={(e) => onChange({ tolerance: Number(e.target.value) })}
                className="h-11 w-full accent-accent"
              />
              <p className="text-xs text-muted">{t('settings.toleranceHint')}</p>
            </div>
          </Fieldset>
        )}

        <Fieldset legend={t('settings.sound')}>
          <div className="space-y-1">
            <div className="flex justify-between text-sm">
              <label htmlFor={volumeId} className="font-medium">
                {t('settings.volume')}
              </label>
              <output htmlFor={volumeId}>{Math.round(settings.volume * 100)}%</output>
            </div>
            <input
              id={volumeId}
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(settings.volume * 100)}
              onChange={(e) => onChange({ volume: Number(e.target.value) / 100 })}
              className="h-11 w-full accent-accent"
            />
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-sm">
              <label htmlFor={durationId} className="font-medium">
                {t('settings.duration')}
              </label>
              <output htmlFor={durationId}>{t('settings.durationValue', { value: durationText })}</output>
            </div>
            <input
              id={durationId}
              type="range"
              min={NOTE_DURATION_MIN}
              max={NOTE_DURATION_MAX}
              step={0.1}
              value={settings.noteDuration}
              aria-valuetext={t('settings.durationText', { value: durationText })}
              onChange={(e) => onChange({ noteDuration: Number(e.target.value) })}
              className="h-11 w-full accent-accent"
            />
          </div>
          <p className="pt-1 text-sm font-medium">{t('settings.timbre')}</p>
          <Segmented
            name={`${nameBase}-timbre`}
            value={settings.timbre}
            options={TIMBRE_IDS.map((id) => ({ id, label: t(`timbre.${id}`) }))}
            onChange={(timbre) => onChange({ timbre })}
          />
          <button
            type="button"
            onClick={testSound}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent-soft px-4 text-sm font-semibold text-accent-text hover:bg-accent/20"
          >
            <PlayIcon /> {t('settings.testSound')}
          </button>
        </Fieldset>

        <Fieldset legend={t('settings.language')}>
          <Segmented
            name={`${nameBase}-language`}
            value={settings.language}
            options={LANGUAGE_IDS.map((id) => ({ id, label: t(`language.${id}`) }))}
            onChange={(language) => onChange({ language })}
          />
        </Fieldset>

        <Fieldset legend={t('settings.theme')}>
          <Segmented
            name={`${nameBase}-theme`}
            value={settings.theme}
            options={THEME_IDS.map((id) => ({ id, label: t(`theme.${id}`) }))}
            onChange={(theme) => onChange({ theme })}
          />
        </Fieldset>

        <button
          type="button"
          onClick={onClose}
          className="min-h-14 w-full rounded-2xl bg-brand font-display text-lg font-bold text-accent-ink transition hover:brightness-110"
        >
          {t('settings.done')}
        </button>
      </div>
    </dialog>
  );
}

function ModeOption({
  name,
  mode,
  label,
  checked,
  onSelect,
}: {
  name: string;
  mode: Mode;
  label: string;
  checked: boolean;
  onSelect: (mode: Mode) => void;
}) {
  return (
    <label
      className={`flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-sm font-semibold transition has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent ${
        checked ? 'bg-surface text-accent-text shadow-sm' : 'text-muted hover:text-ink'
      }`}
    >
      <input type="radio" name={name} className="sr-only" checked={checked} onChange={() => onSelect(mode)} />
      <ModeIcon mode={mode} />
      {label}
    </label>
  );
}
