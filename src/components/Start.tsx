import { useState } from 'react';
import { isAudioSupported } from '../audio/engine';
import { isMicSupported } from '../audio/useMicPitch';
import { useI18n } from '../i18n';
import { levelLabel, modeLabel } from '../i18n/labels';
import { intervalsForLevel, intervalsForSingLevel, LEVEL_NUMBERS, type LevelSetting } from '../logic/levels';
import { MODES, modeForPractice, SING_MODES, type Mode } from '../logic/modes';
import { toggleVoice, VOICES } from '../logic/voices';
import type { Practice, Settings } from '../storage';
import { CheckIcon, MicIcon, PlayIcon, SpeakerIcon } from './icons';
import IntervalSheet from './IntervalSheet';
import { ModeIcon } from './ModeIcon';
import OptionSheet from './OptionSheet';

interface StartProps {
  settings: Settings;
  onStart: () => void;
  onChange: (patch: Partial<Settings>) => void;
}

const PRACTICE_IDS: readonly Practice[] = ['choose', 'sing'];
const LEVEL_IDS: readonly LevelSetting[] = [...LEVEL_NUMBERS, 'custom'];

/** Chip layout without colours, so a variant can set its own without two conflicting utilities. */
const chipBase = 'inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors';
const chipClass = `${chipBase} border-line bg-surface hover:border-accent`;

const supported = isAudioSupported();
const micSupported = isMicSupported();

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

      <div
        role="group"
        aria-label={t('start.practice')}
        className="grid w-full max-w-xs grid-cols-2 gap-2 short-landscape:w-40 short-landscape:grid-cols-1"
      >
        {PRACTICE_IDS.map((p) => {
          const active = settings.practice === p;
          return (
            <button
              key={p}
              type="button"
              aria-pressed={active}
              onClick={() => onChange({ practice: p })}
              className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-3 text-sm font-semibold transition-colors ${
                active
                  ? 'border-accent-strong bg-accent-soft text-accent-text'
                  : 'border-line bg-surface text-muted hover:border-accent/60 hover:text-ink'
              }`}
            >
              {p === 'sing' ? <MicIcon className="text-2xl" /> : <SpeakerIcon className="text-2xl" />}
              {t(`practice.${p}`)}
            </button>
          );
        })}
      </div>

      {supported ? (
        <button
          type="button"
          onClick={onStart}
          className="group relative grid size-44 shrink-0 place-items-center rounded-full outline-offset-8 short-landscape:size-36"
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

      <div className="flex w-full flex-col items-center gap-3 short-landscape:w-60">
        <div className="flex flex-wrap justify-center gap-2" aria-label={t('start.currentSettings')}>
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
        {sing && (
          <div className="flex flex-wrap justify-center gap-2" role="group" aria-label={t('start.voice')}>
            {VOICES.map((v) => {
              const on = settings.voices.includes(v);
              return (
                <button
                  key={v}
                  type="button"
                  aria-pressed={on}
                  aria-label={t(`voice.${v}.name`)}
                  onClick={() => onChange({ voices: toggleVoice(settings.voices, v) })}
                  className={`${chipBase} min-w-11 justify-center ${
                    on
                      ? 'border-accent-strong bg-accent text-accent-ink shadow-md shadow-accent/30 hover:bg-accent-hover'
                      : 'border-dashed border-muted/50 text-muted hover:border-accent hover:text-ink'
                  }`}
                >
                  {on && <CheckIcon className="text-base" />}
                  {t(`voice.${v}`)}
                </button>
              );
            })}
          </div>
        )}
        {sing && !micSupported && (
          <p role="alert" className="text-xs text-danger">
            {t('sing.micUnsupported')}
          </p>
        )}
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
