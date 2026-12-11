import { useState } from 'react';
import { useI18n } from '../i18n';
import { levelLabel, modeLabel } from '../i18n/labels';
import { intervalsForLevel, intervalsForSingLevel, LEVEL_NUMBERS, type LevelSetting } from '../logic/levels';
import { MODES, modeForPractice, SING_MODES, type Mode } from '../logic/modes';
import type { Settings } from '../logic/settings';
import IntervalSheet from './IntervalSheet';
import { ModeIcon } from './ModeIcon';
import OptionSheet from './OptionSheet';
import StartButton from './StartButton';
import { chipClass } from './chips';
import { PracticeToggle, SingSetup } from './PracticeChoice';

interface StartProps {
  settings: Settings;
  onStart: () => void;
  onChange: (patch: Partial<Settings>) => void;
}

const LEVEL_IDS: readonly LevelSetting[] = [...LEVEL_NUMBERS, 'custom'];

export default function Start({ settings, onStart, onChange }: StartProps) {
  const { t } = useI18n();
  const [sheet, setSheet] = useState<'mode' | 'level' | 'intervals' | null>(null);
  // Only closes the given sheet: picking "Custom" in the level sheet opens the intervals sheet as it closes.
  const closeSheet = (which: 'mode' | 'level' | 'intervals') => setSheet((s) => (s === which ? null : s));
  const sing = settings.practice === 'sing';
  const mode = modeForPractice(settings.mode, sing);
  // Singing has its own progression and, with the numbered levels, it also decides the direction.
  const level = sing ? settings.singLevel : settings.level;
  const showMode = !sing || level === 'custom';
  const intervalCount = (l: LevelSetting): number => {
    if (l === 'custom') return (sing ? settings.singCustomIntervals : settings.customIntervals).length;
    return (sing ? intervalsForSingLevel(l) : intervalsForLevel(l)).length;
  };
  return (
    <section
      aria-labelledby="start-title"
      className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-8 py-6 text-center sm:gap-10 sm:py-8 short-landscape:max-w-2xl short-landscape:flex-row short-landscape:gap-8 short-landscape:py-2"
    >
      <h2 id="start-title" className="sr-only">
        {t(sing ? 'start.title.sing' : 'start.title.choose')}
      </h2>

      <PracticeToggle value={settings.practice} onChange={(practice) => onChange({ practice })} />

      <StartButton onStart={onStart} />

      <div className="flex w-full flex-col items-center gap-3 short-landscape:w-60">
        <div role="group" className="flex flex-wrap justify-center gap-2" aria-label={t('start.currentSettings')}>
          {showMode && (
            <button type="button" onClick={() => setSheet('mode')} aria-haspopup="dialog" className={chipClass}>
              <ModeIcon mode={mode} className="text-accent-text" />
              {modeLabel(t, mode)}
            </button>
          )}
          <button type="button" onClick={() => setSheet('level')} aria-haspopup="dialog" className={chipClass}>
            {levelLabel(t, level)}
          </button>
        </div>
        {sing && <SingSetup voices={settings.voices} onChange={(voices) => onChange({ voices })} />}
      </div>

      <OptionSheet
        open={showMode && sheet === 'mode'}
        title={t('start.direction')}
        value={mode}
        options={(sing ? SING_MODES : MODES).map((m) => ({
          value: m,
          label: modeLabel(t, m),
          icon: <ModeIcon mode={m} />,
        }))}
        onSelect={(v) => onChange({ mode: v as Mode })}
        onClose={() => closeSheet('mode')}
      />
      <OptionSheet
        open={sheet === 'level'}
        title={t('start.level')}
        value={String(level)}
        options={LEVEL_IDS.map((l) => ({
          value: String(l),
          label: levelLabel(t, l),
          hint: t('start.intervalCount', { n: intervalCount(l) }),
        }))}
        onSelect={(v) => {
          const next: LevelSetting = v === 'custom' ? 'custom' : (Number(v) as LevelSetting);
          onChange(sing ? { singLevel: next } : { level: next });
          if (next === 'custom') setSheet('intervals');
        }}
        onClose={() => closeSheet('level')}
      />
      <IntervalSheet
        open={sheet === 'intervals'}
        singing={sing}
        selected={sing ? settings.singCustomIntervals : settings.customIntervals}
        onChange={(ids) => onChange(sing ? { singCustomIntervals: ids } : { customIntervals: ids })}
        onClose={() => closeSheet('intervals')}
      />
    </section>
  );
}
