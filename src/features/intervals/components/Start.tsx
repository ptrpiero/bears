import { useState, type RefObject } from 'react';
import { useI18n, type TFunction } from '../../../core/i18n';
import { intervalName, intervalShort, levelLabel, modeLabel } from '../../../core/i18n/labels';
import type { IntervalId } from '../../../core/intervals/logic/intervals';
import { LEVEL_HINT_LIMIT, LEVEL_NUMBERS, LISTEN_LEVELS, SING_LEVELS, type LevelSetting } from '../../../core/intervals/logic/levels';
import { MODES, modeForPractice, SING_MODES, type Mode } from '../../../core/intervals/logic/modes';
import type { Settings } from '../../../core/settings/logic/settings';
import IntervalSheet from './IntervalSheet';
import { ModeIcon } from '../../../core/intervals/components/ModeIcon';
import OptionSheet from '../../../core/ui/components/OptionSheet';
import StartButton from '../../../core/ui/components/StartButton';
import { chipClass } from '../../../core/ui/components/chips';
import { PracticeToggle, SingSetup } from '../../../core/ui/components/PracticeChoice';

interface StartProps {
  settings: Settings;
  buttonRef?: RefObject<HTMLButtonElement | null>;
  onStart: () => void;
  onPrepare?: () => void;
  onChange: (patch: Partial<Settings>) => void;
}

/** Speak full names in place of abbreviations. Numbered listening hints show new intervals. */
function levelHint(t: TFunction, ids: readonly IntervalId[], axis?: string, prefix = '') {
  if (!ids.length) return { hint: axis };
  const suffix = axis ? ` · ${axis}` : '';
  if (ids.length > LEVEL_HINT_LIMIT) return { hint: t('start.intervalCount', { n: ids.length }) + suffix };
  return {
    hint: prefix + ids.map(id => intervalShort(t, id)).join(' ') + suffix,
    hintSpoken: ids.map(id => intervalName(t, id)).join(', ') + suffix,
  };
}

export default function Start({ settings, onStart, onChange, buttonRef, onPrepare }: StartProps) {
  const { t } = useI18n();
  const [sheet, setSheet] = useState<'mode' | 'level' | 'intervals' | null>(null);
  // Only closes the given sheet: picking "Custom" in the level sheet opens the intervals sheet as it closes.
  const closeSheet = (which: 'mode' | 'level' | 'intervals') => setSheet((s) => (s === which ? null : s));
  const sing = settings.practice === 'sing';
  const mode = modeForPractice(settings.mode, sing);
  const level = sing ? settings.singLevel : settings.level;
  const showMode = level === 'custom';
  const levels: readonly LevelSetting[] = [...LEVEL_NUMBERS, 'custom'];
  const hintFor = (l: LevelSetting) => {
    if (l === 'custom') return levelHint(t, sing ? settings.singCustomIntervals : settings.customIntervals);
    const axis: Partial<Record<LevelSetting, string>> = {
      5: t('mode.descending'),
      6: t('level.hint.updown'),
      7: '+ ' + t('mode.harmonic'),
      8: t('level.axis.compound'),
    };
    const spec = (sing ? SING_LEVELS : LISTEN_LEVELS)[l];
    return levelHint(t, spec.adds, sing && l > 6 ? undefined : axis[l], l === 1 ? '' : '+ ');
  };
  return (
    <section
      aria-labelledby="start-title"
      className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-8 py-6 text-center sm:gap-10 sm:py-8 short-landscape:max-w-2xl short-landscape:flex-row short-landscape:gap-8 short-landscape:py-2 short-portrait:justify-center-safe short-portrait:gap-4 short-portrait:py-3"
    >
      <h2 id="start-title" className="sr-only">
        {t(sing ? 'start.title.sing' : 'start.title.choose')}
      </h2>

      <PracticeToggle value={settings.practice} onChange={(practice) => onChange({ practice })} />

      <StartButton onStart={onStart} buttonRef={buttonRef} onPrepare={onPrepare} />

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
        options={levels.map((l) => ({
          value: String(l),
          label: levelLabel(t, l),
          ...hintFor(l),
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
