import { useId, useState, type ReactNode } from 'react';
import { playOptions } from '../../core/settings/logic/settings';
import { playNote } from '../../core/audio/engine';
import { useI18n } from '../../core/i18n';
import { ACCIDENTAL_PREFERENCES, formatDecimal, formatPercent } from '../../core/i18n/format';
import { modeLabel } from '../../core/i18n/labels';
import { LANGUAGE_CHOICES, LANGUAGE_NAMES, localeOf } from '../../core/i18n/translations';
import { MODES, modeForPractice, SING_MODES, type Mode } from '../../core/intervals/logic/modes';
import { effectiveTolerance, TOLERANCE_DEFAULT, TOLERANCE_MAX, TOLERANCE_MIN } from '../../core/singing/logic/singing';
import { NOTE_DURATION_MAX, NOTE_DURATION_MIN, type Settings as SettingsT, type Timbre } from '../../core/settings/logic/settings';
import type { useInstallPrompt } from '../app/useInstallPrompt';
import { logoSrc } from '../../core/theme/logic/palettes';
import { DownloadIcon, PlayIcon, ReplayIcon, ShieldIcon } from '../../core/ui/components/icons';
import Modal from '../../core/ui/components/Modal';
import RangeLabel from '../../core/music/components/RangeLabel';
import { ModeIcon } from '../../core/intervals/components/ModeIcon';
import Look from './Look';
import Privacy from './Privacy';
import Segmented from '../../core/ui/components/Segmented';

interface SettingsProps {
  open: boolean;
  settings: SettingsT;
  onChange: (patch: Partial<SettingsT>) => void;
  onClose: () => void;
  onMeasureAgain?: () => void;
  installation: ReturnType<typeof useInstallPrompt>;
}

const TIMBRE_IDS: readonly Timbre[] = ['sine', 'triangle', 'piano'];

function Fieldset({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <div className="rounded-button border border-line bg-surface p-4">
      <fieldset className="min-w-0 space-y-3">
        <legend className="mb-3 text-xs font-bold tracking-widest text-muted uppercase">{legend}</legend>
        {children}
      </fieldset>
    </div>
  );
}

export default function Settings({ open, settings, onChange, onClose, onMeasureAgain, installation }: SettingsProps) {
  const { t, language } = useI18n();
  const volumeId = useId();
  const durationId = useId();
  const toleranceId = useId();
  const autoPlayId = useId();
  const nameBase = useId();
  const spellingHelpId = `${nameBase}-spelling-help`;
  const toleranceHelpId = `${nameBase}-tolerance-help`;
  const { canInstall, install } = installation;
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const durationText = formatDecimal(language, settings.noteDuration, 1);
  const singing = settings.practice === 'sing';
  const tolerance = effectiveTolerance(settings.tolerance, settings.singLevel);
  const automaticTolerance = settings.tolerance === 'auto';
  const modes = singing ? SING_MODES : MODES;
  const activeMode = modeForPractice(settings.mode, singing);
  const showMode = (singing ? settings.singLevel : settings.level) === 'custom';

  function testSound(): void {
    void playNote(60, playOptions(settings)).catch(() => undefined);
  }

  return (
    <Modal
      open={open}
      variant="panel"
      title={t('settings.title')}
      closeLabel={t('settings.close')}
      onClose={() => {
        setPrivacyOpen(false);
        onClose();
      }}
      onOpen={(dialog) => {
        dialog.scrollTop = 0;
      }}
      className="max-h-[92dvh]"
    >
      <div className="space-y-4 px-4 pt-4 pb-[max(env(safe-area-inset-bottom),1.5rem)] sm:px-5">
        {canInstall && (
          <div className="flex items-center justify-between gap-3 rounded-button border border-accent/40 bg-accent-soft p-4">
            <img src={logoSrc(settings.palette)} alt="" aria-hidden="true" className="size-11 rounded-chip" />
            <span className="min-w-0 flex-1 text-lg font-extrabold">{t('app.name')}</span>
            <button
              type="button"
              onClick={() => void install()}
              className="inline-flex min-h-11 items-center gap-2 rounded-chip bg-accent px-4 text-sm font-bold text-accent-ink hover:bg-accent-hover"
            >
              <DownloadIcon /> {t('settings.install')}
            </button>
          </div>
        )}

        <Look palette={settings.palette} theme={settings.theme} onChange={onChange} />

        <Fieldset legend={t('settings.language')}>
          {/* Auto first, then each language by its own name, in its own language (lang). */}
          <Segmented
            name={`${nameBase}-language`}
            label={t('settings.language')}
            value={settings.language}
            layout="grid"
            options={LANGUAGE_CHOICES.map((id) =>
              id === 'system'
                ? { id, label: t('language.system') }
                : { id, label: LANGUAGE_NAMES[id], lang: localeOf(id).tag },
            )}
            onChange={(next) => onChange({ language: next })}
          />
          <div className="space-y-2 pt-1">
            <p className="text-sm font-bold">{t('settings.noteNames')}</p>
            <p id={spellingHelpId} className="text-sm text-muted">{t('settings.noteNamesHelp')}</p>
            <Segmented
              name={`${nameBase}-accidentals`}
              label={t('settings.noteNames')}
              describedBy={spellingHelpId}
              value={settings.accidentals}
              options={ACCIDENTAL_PREFERENCES.map((id) => ({
                id,
                label: t(id === 'auto' ? 'settings.accidentalsAuto' : id === 'sharp' ? 'settings.sharps' : 'settings.flats'),
              }))}
              onChange={(next) => onChange({ accidentals: next })}
            />
          </div>
          <div className="space-y-2 pt-1">
            <p className="text-sm font-bold">{t('settings.names')}</p>
            <Segmented
              name={`${nameBase}-interval-names`}
              label={t('settings.names')}
              value={settings.intervalNames}
              options={[
                { id: 'short', label: t('settings.namesShort') },
                { id: 'full', label: t('settings.namesFull') },
              ]}
              onChange={(intervalNames) => onChange({ intervalNames })}
            />
          </div>
        </Fieldset>

        {showMode && (
          <Fieldset legend={t('start.direction')}>
            <div className={`grid gap-1 rounded-chip bg-surface-2 p-1 ${singing ? 'grid-cols-3 max-[359px]:grid-cols-2 max-[359px]:[&>label:last-child:nth-child(odd)]:col-span-2' : 'grid-cols-2'}`}>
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
        )}

        {singing && (
          <Fieldset legend={t('settings.singing')}>
            {settings.measuredRange && onMeasureAgain && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold">{t('voice.mine')}</p>
                  <RangeLabel {...settings.measuredRange} />
                </div>
                <button type="button" onClick={onMeasureAgain} className="min-h-11 px-2 text-sm font-bold text-accent-text">
                  {t('settings.measure')}
                </button>
              </div>
            )}
            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <label htmlFor={toleranceId} className="font-bold">
                  {t('settings.tolerance')}
                </label>
                <output htmlFor={toleranceId} className="shrink-0 tabular-nums">{t('settings.toleranceValue', { n: tolerance })}</output>
              </div>
              <p id={toleranceHelpId} className="text-sm text-muted">
                {t('settings.toleranceHelp', { n: TOLERANCE_DEFAULT })}
              </p>
              <Segmented
                name={`${nameBase}-tolerance`}
                label={t('settings.tolerance')}
                describedBy={toleranceHelpId}
                value={automaticTolerance ? 'auto' : 'manual'}
                options={[
                  { id: 'auto', label: t('settings.toleranceAuto') },
                  { id: 'manual', label: t('settings.toleranceManual') },
                ]}
                onChange={(mode) => onChange({ tolerance: mode === 'auto' ? 'auto' : tolerance })}
              />
              <input
                id={toleranceId}
                type="range"
                min={TOLERANCE_MIN}
                max={TOLERANCE_MAX}
                step={5}
                value={tolerance}
                disabled={automaticTolerance}
                aria-describedby={toleranceHelpId}
                aria-valuetext={t('settings.toleranceValue', { n: tolerance })}
                onChange={(e) => onChange({ tolerance: Number(e.target.value) })}
                className="h-11 w-full accent-accent-strong disabled:opacity-50"
              />
            </div>
            <p className="pt-1 text-sm font-bold">{t('settings.guide')}</p>
            <Segmented
              name={`${nameBase}-guide`}
              value={settings.singGuide ? 'on' : 'off'}
              options={[
                { id: 'on', label: t('settings.guideOn') },
                { id: 'off', label: t('settings.guideOff') },
              ]}
              onChange={(v) => onChange({ singGuide: v === 'on' })}
            />
          </Fieldset>
        )}

        <Fieldset legend={t('settings.sound')}>
          <p id={autoPlayId} className="text-sm font-bold">
            {t('settings.autoPlay')}
          </p>
          <div role="radiogroup" aria-labelledby={autoPlayId}>
            <Segmented
              name={`${nameBase}-autoplay`}
              value={settings.autoPlay ? 'on' : 'off'}
              options={[
                { id: 'on', label: t('settings.autoPlayOn') },
                { id: 'off', label: t('settings.autoPlayOff') },
              ]}
              onChange={(v) => onChange({ autoPlay: v === 'on' })}
            />
          </div>
          <p className="pt-1 text-sm font-bold">{t('settings.melodyCheck')}</p>
          <Segmented
            name={`${nameBase}-melody-check`}
            label={t('settings.melodyCheck')}
            value={settings.melodyCheck ? 'on' : 'off'}
            options={[
              { id: 'off', label: t('settings.melodyCheckOff') },
              { id: 'on', label: t('settings.melodyCheckOn') },
            ]}
            onChange={(v) => onChange({ melodyCheck: v === 'on' })}
          />
          <div className="space-y-1">
            <div className="flex justify-between text-sm">
              <label htmlFor={volumeId} className="font-bold">
                {t('settings.volume')}
              </label>
              <output htmlFor={volumeId}>{formatPercent(language, settings.volume * 100)}</output>
            </div>
            <input
              id={volumeId}
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(settings.volume * 100)}
              onChange={(e) => onChange({ volume: Number(e.target.value) / 100 })}
              className="h-11 w-full accent-accent-strong"
            />
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-sm">
              <label htmlFor={durationId} className="font-bold">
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
              className="h-11 w-full accent-accent-strong"
            />
          </div>
          <p className="pt-1 text-sm font-bold">{t('settings.timbre')}</p>
          <Segmented
            name={`${nameBase}-timbre`}
            value={settings.timbre}
            options={TIMBRE_IDS.map((id) => ({ id, label: t(`timbre.${id}`) }))}
            onChange={(timbre) => onChange({ timbre })}
          />
          <button
            type="button"
            onClick={testSound}
            className="inline-flex min-h-11 items-center gap-2 rounded-chip bg-accent-soft px-4 text-sm font-bold text-accent-text hover:bg-accent/20"
          >
            <PlayIcon /> {t('settings.testSound')}
          </button>
        </Fieldset>


        <div className="flex flex-wrap justify-center gap-x-1 pt-2">
          <button
            type="button"
            onClick={() => {
              onChange({ onboarded: false });
              onClose();
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-chip px-4 text-sm font-bold text-accent-text hover:bg-accent-soft"
          >
            <ReplayIcon /> {t('settings.setup')}
          </button>
          <button
            type="button"
            onClick={() => setPrivacyOpen(true)}
            aria-haspopup="dialog"
            className="inline-flex min-h-11 items-center gap-2 rounded-chip px-4 text-sm font-bold text-accent-text hover:bg-accent-soft"
          >
            <ShieldIcon /> {t('privacy.open')}
          </button>
        </div>
      </div>
      <Privacy open={open && privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </Modal>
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
      className={`flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-sm font-bold transition has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent-text ${
        checked ? 'bg-surface text-accent-text shadow-sm' : 'text-muted hover:text-ink'
      }`}
    >
      <input type="radio" name={name} className="sr-only" checked={checked} onChange={() => onSelect(mode)} />
      <ModeIcon mode={mode} />
      {label}
    </label>
  );
}
