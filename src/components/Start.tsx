import { useId, useState } from 'react';
import { isAudioSupported } from '../audio/engine';
import { isMicSupported } from '../audio/useMicPitch';
import { useI18n } from '../i18n';
import { levelLabel, modeLabel } from '../i18n/labels';
import { intervalsForLevel, LEVEL_NUMBERS, type LevelSetting } from '../logic/levels';
import { MODES, modeForPractice, SING_MODES, type Mode } from '../logic/modes';
import { noteName } from '../logic/singing';
import { rangeForVoice, VOICE_SETTINGS, type VoiceSetting } from '../logic/voices';
import type { Practice, Settings } from '../storage';
import { GearIcon, MicIcon, PlayIcon } from './icons';
import { ModeIcon } from './ModeIcon';
import OptionSheet from './OptionSheet';

interface StartProps {
  settings: Settings;
  onStart: () => void;
  onChange: (patch: Partial<Settings>) => void;
  onOpenSettings: () => void;
}

const PRACTICE_IDS: readonly Practice[] = ['choose', 'sing'];
const LEVEL_IDS: readonly LevelSetting[] = [...LEVEL_NUMBERS, 'custom'];

const chipClass =
  'inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold transition-colors hover:border-accent';

const supported = isAudioSupported();
const micSupported = isMicSupported();

export default function Start({ settings, onStart, onChange, onOpenSettings }: StartProps) {
  const { t, language } = useI18n();
  const [sheet, setSheet] = useState<'mode' | 'level' | 'voice' | null>(null);
  const closeSheet = () => setSheet(null);
  const voiceName = (v: VoiceSetting) => (v === 'any' ? t('voice.any') : t(`voice.${v}.name`));
  const practiceName = useId();
  const sing = settings.practice === 'sing';
  const mode = modeForPractice(settings.mode, sing);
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
          <button type="button" onClick={() => setSheet('mode')} aria-haspopup="dialog" className={chipClass}>
            <ModeIcon mode={mode} className="text-accent-text" />
            {modeLabel(t, mode)}
                      </button>
          <button type="button" onClick={() => setSheet('level')} aria-haspopup="dialog" className={chipClass}>
            {levelLabel(t, settings.level)}
                      </button>
          {sing && (
            <button type="button" onClick={() => setSheet('voice')} aria-haspopup="dialog" className={chipClass}>
              <MicIcon className="text-accent-text" />
              {voiceName(settings.voice)}
                          </button>
          )}
        </div>
        {sing && !micSupported && (
          <p role="alert" className="text-xs text-danger">
            {t('sing.micUnsupported')}
          </p>
        )}
      </div>

      <OptionSheet
        open={sheet === 'mode'}
        title={t('start.direction')}
        value={mode}
        options={(sing ? SING_MODES : MODES).map((m) => ({
          value: m,
          label: modeLabel(t, m),
          icon: <ModeIcon mode={m} />,
        }))}
        onSelect={(v) => onChange({ mode: v as Mode })}
        onClose={closeSheet}
      />
      <OptionSheet
        open={sheet === 'level'}
        title={t('start.level')}
        value={String(settings.level)}
        options={LEVEL_IDS.map((l) => ({
          value: String(l),
          label: levelLabel(t, l),
          hint: t('start.intervalCount', {
            n: l === 'custom' ? settings.customIntervals.length : intervalsForLevel(l).length,
          }),
        }))}
        onSelect={(v) => onChange({ level: v === 'custom' ? 'custom' : (Number(v) as LevelSetting) })}
        onClose={closeSheet}
        footer={
          <button
            type="button"
            onClick={() => {
              closeSheet();
              onOpenSettings();
            }}
            className="mt-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line px-4 text-sm font-semibold text-accent-text hover:border-accent"
          >
            <GearIcon />
            {t('start.chooseIntervals')}
          </button>
        }
      />
      {sing && (
        <OptionSheet
          open={sheet === 'voice'}
          title={t('start.voice')}
          value={settings.voice}
          options={VOICE_SETTINGS.map((v) => {
            const r = rangeForVoice(v);
            return {
              value: v,
              label: voiceName(v),
              hint: r
                ? t('settings.voiceRange', { low: noteName(r.low, language), high: noteName(r.high, language) })
                : undefined,
            };
          })}
          onSelect={(v) => onChange({ voice: v as VoiceSetting })}
          onClose={closeSheet}
        />
      )}
    </section>
  );
}
