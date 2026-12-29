import { useId, useState } from 'react';
import { useI18n, type TFunction } from '../../../core/i18n';
import { directionLabel, intervalName, intervalShort, levelLabel, modeLabel } from '../../../core/i18n/labels';
import { ModeIcon } from '../../../core/intervals/components/ModeIcon';
import { CHOOSE_INTERVAL_IDS, SING_INTERVAL_IDS, type IntervalId } from '../../../core/intervals/logic/intervals';
import {
  LEVEL_HINT_LIMIT, LEVEL_NUMBERS, LISTEN_LEVELS, MIN_CUSTOM_INTERVALS, resolveIntervals, resolveSingIntervals, SING_LEVELS, toggleCustomInterval, type LevelSetting,
} from '../../../core/intervals/logic/levels';
import { nextLevelGap, type MasteryGap } from '../../../core/intervals/logic/mastery';
import { MODES, modeForPractice, poolDirections, SING_MODES, type Mode } from '../../../core/intervals/logic/modes';
import { questionPool } from '../../../core/intervals/logic/pool';
import type { StatsHistory } from '../../../core/intervals/logic/stats';
import type { Settings } from '../../../core/settings/logic/settings';
import { effectiveTolerance } from '../../../core/singing/logic/singing';
import { CheckIcon } from '../../../core/ui/components/viewIcons';
import OptionList from '../../../core/ui/components/OptionList';
import SetupSheet from '../../../core/ui/components/SetupSheet';
import { choiceClass } from '../../../core/ui/components/styles';

interface IntervalSetupProps {
  open: boolean;
  settings: Settings;
  /** Says what the next level still needs. */
  history: StatsHistory;
  onChange: (patch: Partial<Settings>) => void;
  onClose: () => void;
}

const LEVELS: readonly LevelSetting[] = [...LEVEL_NUMBERS, 'custom'];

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

/** The setup sheet of the interval exercises: the level and, with Custom, the direction and the intervals. */
export default function IntervalSetup({ open, settings, history, onChange, onClose }: IntervalSetupProps) {
  const { t } = useI18n();
  const sing = settings.practice === 'sing';
  const level = sing ? settings.singLevel : settings.level;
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
  const pool = questionPool(settings);
  const gap = open ? nextLevelGap(history.recent, settings.practice, level, poolDirections(pool.mode, pool.directions), pool.intervals) : null;
  return (
    <SetupSheet open={open} onClose={onClose}>
      <OptionList
        title={t('start.level')}
        value={String(level)}
        options={LEVELS.map((l) => ({
          value: String(l),
          label: levelLabel(t, l),
          ...hintFor(l),
          ...(l === level && gap && { note: t('level.next', { need: gapText(t, gap) }) }),
        }))}
        onSelect={(v) => {
          const next: LevelSetting = v === 'custom' ? 'custom' : (Number(v) as LevelSetting);
          onChange(sing ? { singLevel: next } : { level: next });
        }}
      />
      {level === 'custom' && (
        <>
          <OptionList
            title={t('start.direction')}
            value={modeForPractice(settings.mode, sing)}
            options={(sing ? SING_MODES : MODES).map((m) => ({ value: m, label: modeLabel(t, m), icon: <ModeIcon mode={m} /> }))}
            onSelect={(v) => onChange({ mode: v as Mode })}
          />
          <IntervalPicker
            singing={sing}
            selected={sing ? settings.singCustomIntervals : settings.customIntervals}
            onChange={(ids) => onChange(sing ? { singCustomIntervals: ids } : { customIntervals: ids })}
          />
        </>
      )}
    </SetupSheet>
  );
}

/** The intervals of the custom level. Every toggle is applied at once; the last ones cannot be switched off. */
function IntervalPicker({ singing, selected, onChange }: {
  /** Singing also offers the unison, which listening excludes. */
  singing: boolean;
  selected: readonly IntervalId[];
  onChange: (intervals: IntervalId[]) => void;
}) {
  const { t } = useI18n();
  const titleId = useId();
  const [minimumReached, setMinimumReached] = useState(false);
  return (
    <div>
      <h3 id={titleId} className="px-1 pb-1.5 text-sm font-bold text-muted">{t('intervals.title', { n: selected.length })}</h3>
      <p role="status" className="sr-only">{minimumReached ? t('intervals.min', { n: MIN_CUSTOM_INTERVALS }) : ''}</p>
      <fieldset aria-labelledby={titleId} className="grid min-w-0 grid-cols-3 gap-2 [&>*:last-child:nth-child(3n+1)]:col-span-3">
        {(singing ? SING_INTERVAL_IDS : CHOOSE_INTERVAL_IDS).map((id) => {
          const checked = selected.includes(id);
          const locked = checked && selected.length <= MIN_CUSTOM_INTERVALS;
          return (
            <label
              key={id}
              title={intervalName(t, id)}
              className={`relative flex min-h-12 items-center justify-center rounded-chip px-1 text-center text-sm font-bold ${choiceClass(checked)} ${locked ? 'cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={checked}
                aria-disabled={locked || undefined}
                aria-label={intervalName(t, id)}
                onChange={() => {
                  setMinimumReached(locked);
                  if (!locked) onChange(toggleCustomInterval(selected, id));
                }}
              />
              {checked && <CheckIcon aria-hidden="true" className={`absolute top-1 right-1.5 text-xs ${locked ? 'opacity-40' : ''}`} />}
              {intervalShort(t, id)}
            </label>
          );
        })}
      </fieldset>
    </div>
  );
}
