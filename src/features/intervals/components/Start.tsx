import { useState, type RefObject } from 'react';
import { effectiveTolerance } from '../../../core/singing/logic/singing';
import { nextLevelGap, type MasteryGap } from '../../../core/intervals/logic/mastery';
import { questionPool } from '../../../core/intervals/logic/pool';
import type { StatsHistory } from '../../../core/intervals/logic/stats';
import { SET_SIZE } from '../logic/set';
import { useI18n, type TFunction } from '../../../core/i18n';
import { directionLabel, intervalName, intervalShort, levelLabel, modeLabel } from '../../../core/i18n/labels';
import type { IntervalId } from '../../../core/intervals/logic/intervals';
import { LEVEL_HINT_LIMIT, LEVEL_NUMBERS, LISTEN_LEVELS, resolveIntervals, resolveSingIntervals, SING_LEVELS, type LevelSetting } from '../../../core/intervals/logic/levels';
import { MODES, modeForPractice, poolDirections, SING_MODES, type Mode } from '../../../core/intervals/logic/modes';
import type { Settings } from '../../../core/settings/logic/settings';
import { deferredView } from '../../../shared/app/deferredViews';
import { ModeIcon } from '../../../core/intervals/components/ModeIcon';
import OptionSheet from '../../../core/ui/components/OptionSheet';
import StartButton from '../../../core/ui/components/StartButton';
import { SpeakerIcon } from '../../../core/ui/components/icons';
import { SetupChip, SetupDetails, setupSection, SetupStart } from '../../../core/ui/components/SetupDetails';
import { PracticeToggle, SingSetup } from '../../../core/ui/components/PracticeChoice';

/** Outside the startup bundle. They stay mounted, closed: a dialog removed while open would not give the focus back. */
const ExamplesSheet = deferredView(() => import('./ExamplesSheet'));
const IntervalSheet = deferredView(() => import('./IntervalSheet'));

interface StartProps {
  settings: Settings;
  /** Says what the next level still needs. */
  history: StatsHistory;
  buttonRef?: RefObject<HTMLButtonElement | null>;
  onStart: () => void;
  /** Starts a set of `SET_SIZE` listening questions. */
  onStartSet: () => void;
  onPrepare?: () => void;
  onChange: (patch: Partial<Settings>) => void;
}

/** Speak full names in place of abbreviations. `total`: the hint lists what a level adds to the ones before. */
function levelHint(t: TFunction, ids: readonly IntervalId[], axis?: string, total?: number) {
  if (!ids.length) return { hint: axis };
  const suffix = axis ? ` · ${axis}` : '';
  if (ids.length > LEVEL_HINT_LIMIT) return { hint: t('start.intervalCount', { n: ids.length }) + suffix };
  const line = (items: string) => (total === undefined ? items : t('level.adds', { items, n: total })) + suffix;
  return {
    hint: line(ids.map(id => intervalShort(t, id)).join(' ')),
    hintSpoken: line(ids.map(id => intervalName(t, id)).join(', ')),
  };
}

function gapText(t: TFunction, gap: MasteryGap): string {
  if (gap.kind === 'rounds') return t.plural('level.gap.rounds', gap.left);
  if (gap.kind === 'interval') return t('level.gap.interval', { name: intervalName(t, gap.id) });
  if (gap.kind === 'direction') return t('level.gap.direction', { direction: directionLabel(t, gap.direction) });
  return t('level.gap.accuracy');
}

/**
 * The setup of the interval exercises, inside the column of `HomeScreen`: the practice, what it asks, the level (and the
 * voices in Sing), then Start. In Listen the level can be heard first (`ExamplesSheet`) and practised in a short set.
 */
export default function Start({ settings, history, onStart, onStartSet, onChange, buttonRef, onPrepare }: StartProps) {
  const { t } = useI18n();
  const [sheet, setSheet] = useState<'mode' | 'level' | 'intervals' | 'examples' | null>(null);
  // Only closes the given sheet: picking "Custom" in the level sheet opens the intervals sheet as it closes.
  const closeSheet = (which: 'mode' | 'level' | 'intervals' | 'examples') => setSheet((s) => (s === which ? null : s));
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
    const singAxis = () => {
      if (l === 2) return t('level.hint.octave');
      if (l <= 6) return axis[l];
      // A tolerance set by hand is the same at every level: only its value is true then.
      const value = t('settings.toleranceValue', { n: effectiveTolerance(settings.tolerance, l) });
      return settings.tolerance === 'auto' ? `${t('level.hint.tuning')} · ${value}` : value;
    };
    const spec = (sing ? SING_LEVELS : LISTEN_LEVELS)[l];
    return levelHint(t, spec.adds, sing ? singAxis() : axis[l], l === 1 ? undefined : (sing ? resolveSingIntervals : resolveIntervals)(l, []).length);
  };
  const intervals = sing ? resolveSingIntervals(level, settings.singCustomIntervals) : resolveIntervals(level, settings.customIntervals);
  const pool = questionPool(settings);
  const gap = sheet === 'level' ? nextLevelGap(history.recent, settings.practice, level, poolDirections(pool.mode, pool.directions), pool.intervals) : null;
  return (
    <section aria-labelledby="start-title" className={setupSection}>
      <h2 id="start-title" className="sr-only">
        {t(sing ? 'start.title.sing' : 'start.title.choose')}
      </h2>

      <PracticeToggle value={settings.practice} onChange={(practice) => onChange({ practice })} />

      <SetupDetails goal={t(sing ? 'start.goal.sing' : 'start.goal.choose')}>
        <div role="group" className="flex flex-wrap justify-center gap-2" aria-label={t('start.currentSettings')}>
          {showMode && (
            <SetupChip icon={<ModeIcon mode={mode} className="text-accent-text" />} onClick={() => setSheet('mode')}>{modeLabel(t, mode)}</SetupChip>
          )}
          <SetupChip summary={t('start.intervalCount', { n: intervals.length })} onClick={() => setSheet('level')}>{levelLabel(t, level)}</SetupChip>
          {!sing && (
            <button type="button" onClick={() => setSheet('examples')} aria-haspopup="dialog"
              className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-accent-text transition-colors hover:bg-accent-soft">
              <SpeakerIcon /> {t('start.examples')}
            </button>
          )}
        </div>
        {sing && <SingSetup voices={settings.voices} onChange={(voices) => onChange({ voices, voiceSet: true })} />}
      </SetupDetails>

      <SetupStart>
        <StartButton onStart={onStart} buttonRef={buttonRef} onPrepare={onPrepare} />
        {!sing && (
          <button type="button" onClick={onStartSet} className="min-h-11 rounded-full px-4 text-sm font-semibold text-accent-text transition-colors hover:bg-accent-soft">
            {t('start.set', { n: SET_SIZE })}
          </button>
        )}
      </SetupStart>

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
          ...(l === level && gap && { note: t('level.next', { need: gapText(t, gap) }) }),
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
      <ExamplesSheet open={!sing && sheet === 'examples'} intervals={intervals} settings={settings} onClose={() => closeSheet('examples')} />
    </section>
  );
}
