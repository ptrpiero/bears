import { useId, useState } from 'react';
import { playOptions } from '../../core/settings/logic/settings';
import { playNote } from '../../core/audio/engine';
import { useI18n } from '../../core/i18n';
import '../../core/i18n/locales/en.settings';
import { ACCIDENTAL_PREFERENCES, formatDecimal, formatPercent } from '../../core/i18n/format';
import { modeLabel } from '../../core/i18n/labels';
import { LANGUAGE_CHOICES, LANGUAGE_NAMES, localeOf } from '../../core/i18n/translations';
import { MODES, modeForPractice, SING_MODES } from '../../core/intervals/logic/modes';
import { effectiveTolerance, TOLERANCE_DEFAULT, TOLERANCE_MAX, TOLERANCE_MIN } from '../../core/singing/logic/singing';
import { NOTE_DURATION_MAX, NOTE_DURATION_MIN, type Settings as SettingsT, type Timbre } from '../../core/settings/logic/settings';
import type { useInstallPrompt } from '../app/useInstallPrompt';
import { logoSrc } from '../../core/theme/logic/palettes';
import { PlayIcon } from '../../core/ui/components/icons';
import { DownloadIcon, GlobeIcon } from '../../core/ui/components/viewIcons';
import Modal from '../../core/ui/components/Modal';
import { cardClass, chipClass, quietButtonClass } from '../../core/ui/components/styles';
import RangeLabel from '../../core/music/components/RangeLabel';
import { ModeIcon } from '../../core/intervals/components/ModeIcon';
import Look from './Look';
import Privacy from './Privacy';
import { ChipSelect, SettingGroup, SettingRow } from './SettingRow';
import Slider from './Slider';
import Segmented from '../../core/ui/components/Segmented';

interface SettingsProps {
  open: boolean;
  settings: SettingsT;
  onChange: (patch: Partial<SettingsT>) => void;
  onClose: () => void;
  onMeasureAgain?: () => void;
  installation: ReturnType<typeof useInstallPrompt>;
}

const sliderClass = 'ml-auto max-w-37 min-w-0 flex-[1_1_6rem]';
const pairClass = 'min-w-46';
const helpClass = 'mt-1 text-sm text-muted';

const TIMBRE_IDS: readonly Timbre[] = ['sine', 'triangle', 'piano'];

/** The sheet with every setting, in groups of rows; each choice applies at once. */
export default function Settings({ open, settings, onChange, onClose, onMeasureAgain, installation }: SettingsProps) {
  const { t, language } = useI18n();
  const volumeId = useId();
  const durationId = useId();
  const toleranceId = useId();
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
      <div className="flex flex-col gap-4 px-5 pt-1 pb-[max(env(safe-area-inset-bottom),1.5rem)]">
        {canInstall && (
          <div className={`${cardClass} flex items-center gap-3 p-4`}>
            <img src={logoSrc(settings.palette)} alt="" aria-hidden="true" className="size-11 rounded-chip" />
            <span className="min-w-0 flex-1 text-lg font-extrabold">{t('app.name')}</span>
            <button type="button" onClick={() => void install()} className={`${chipClass} border-transparent! bg-accent! text-accent-ink hover:bg-accent-hover!`}>
              <DownloadIcon /> {t('settings.install')}
            </button>
          </div>
        )}

        <Look palette={settings.palette} theme={settings.theme} onChange={onChange} />

        <SettingGroup title={t('settings.sound')}>
          <SettingRow label={<ValueLabel id={volumeId} label={t('settings.volume')} value={formatPercent(language, settings.volume * 100)} />}>
            <Slider id={volumeId} min={0} max={100} step={5} value={Math.round(settings.volume * 100)} onChange={(volume) => onChange({ volume: volume / 100 })} className={sliderClass} />
          </SettingRow>
          <SettingRow label={t('settings.timbre')}>
            <ChipSelect label={t('settings.timbre')} value={settings.timbre} options={TIMBRE_IDS.map((id) => ({ id, label: t(`timbre.${id}`) }))} onChange={(timbre) => onChange({ timbre })} />
          </SettingRow>
          <SettingRow label={<ValueLabel id={durationId} label={t('settings.duration')} value={t('settings.durationValue', { value: durationText })} />}>
            <Slider id={durationId} min={NOTE_DURATION_MIN} max={NOTE_DURATION_MAX} step={0.1} value={settings.noteDuration} valueText={t('settings.durationText', { value: durationText })} onChange={(noteDuration) => onChange({ noteDuration })} className={sliderClass} />
          </SettingRow>
          <div className="px-1 py-1">
            <button type="button" onClick={testSound} className={quietButtonClass}>
              <PlayIcon /> {t('settings.testSound')}
            </button>
          </div>
        </SettingGroup>

        <SettingGroup title={t('settings.practice')}>
          <SettingRow label={t('settings.autoPlay')} wide>
            <Segmented
              name={`${nameBase}-autoplay`}
              label={t('settings.autoPlay')}
              className={pairClass}
              value={settings.autoPlay ? 'on' : 'off'}
              options={[
                { id: 'on', label: t('settings.autoPlayOn') },
                { id: 'off', label: t('settings.autoPlayOff') },
              ]}
              onChange={(v) => onChange({ autoPlay: v === 'on' })}
            />
          </SettingRow>
          <SettingRow label={t('settings.names')}>
            <Segmented
              name={`${nameBase}-interval-names`}
              label={t('settings.names')}
              className={pairClass}
              value={settings.intervalNames}
              options={[
                { id: 'short', label: t('settings.namesShort') },
                { id: 'full', label: t('settings.namesFull') },
              ]}
              onChange={(intervalNames) => onChange({ intervalNames })}
            />
          </SettingRow>
          <SettingRow label={t('settings.melodyCheck')} wide>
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
          </SettingRow>
          {showMode && (
            <SettingRow label={t('start.direction')} wide>
              <Segmented
                name={`${nameBase}-mode`}
                label={t('start.direction')}
                layout="grid"
                value={activeMode}
                options={modes.map((mode) => ({ id: mode, label: <><ModeIcon mode={mode} />{modeLabel(t, mode)}</> }))}
                onChange={(mode) => onChange({ mode })}
              />
            </SettingRow>
          )}
        </SettingGroup>

        {singing && (
          <SettingGroup title={t('settings.singing')}>
            {settings.measuredRange && onMeasureAgain && (
              <SettingRow label={<>{t('voice.mine')} <RangeLabel {...settings.measuredRange} /></>}>
                <button type="button" onClick={onMeasureAgain} className={chipClass}>{t('settings.measure')}</button>
              </SettingRow>
            )}
            <SettingRow
              wide
              label={<ValueLabel id={toleranceId} label={t('settings.tolerance')} value={t('settings.toleranceValue', { n: tolerance })} />}
              help={<p id={toleranceHelpId} className={helpClass}>{t('settings.toleranceHelp', { n: TOLERANCE_DEFAULT })}</p>}
            >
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
              <Slider id={toleranceId} min={TOLERANCE_MIN} max={TOLERANCE_MAX} step={5} value={tolerance} disabled={automaticTolerance} describedBy={toleranceHelpId} valueText={t('settings.toleranceValue', { n: tolerance })} onChange={(next) => onChange({ tolerance: next })} className="w-full" />
            </SettingRow>
            <SettingRow label={t('settings.guide')} wide>
              <Segmented
                name={`${nameBase}-guide`}
                label={t('settings.guide')}
                value={settings.singGuide ? 'on' : 'off'}
                options={[
                  { id: 'on', label: t('settings.guideOn') },
                  { id: 'off', label: t('settings.guideOff') },
                ]}
                onChange={(v) => onChange({ singGuide: v === 'on' })}
              />
            </SettingRow>
          </SettingGroup>
        )}

        <SettingGroup title={t('settings.language')}>
          <SettingRow label={t('settings.language')}>
            {/* Auto first, then each language by its own name, in its own language (lang). */}
            <ChipSelect
              label={t('settings.language')}
              icon={<GlobeIcon />}
              value={settings.language}
              options={LANGUAGE_CHOICES.map((id) =>
                id === 'system' ? { id, label: t('language.system') } : { id, label: LANGUAGE_NAMES[id], lang: localeOf(id).tag },
              )}
              onChange={(next) => onChange({ language: next })}
            />
          </SettingRow>
          <SettingRow label={t('settings.noteNames')} help={<p id={spellingHelpId} className={helpClass}>{t('settings.noteNamesHelp')}</p>} wide>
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
          </SettingRow>
        </SettingGroup>

        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => {
              onChange({ onboarded: false });
              onClose();
            }}
            className={`${chipClass} flex-1 justify-center text-center`}
          >
            {t('settings.setup')}
          </button>
          <button type="button" onClick={() => setPrivacyOpen(true)} aria-haspopup="dialog" className={`${chipClass} flex-1 justify-center`}>
            {t('privacy.open')}
          </button>
        </div>
      </div>
      <Privacy open={open && privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </Modal>
  );
}

/** The name of a slider with its value beside it. */
function ValueLabel({ id, label, value }: { id: string; label: string; value: string }) {
  return (
    <span className="flex flex-wrap items-baseline gap-x-2">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id} className="text-sm text-muted tabular-nums">{value}</output>
    </span>
  );
}
