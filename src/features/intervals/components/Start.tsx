import { useId, useState, type RefObject } from 'react';
import { useI18n } from '../../../core/i18n';
import { levelLabel, modeLabel } from '../../../core/i18n/labels';
import { resolveIntervals } from '../../../core/intervals/logic/levels';
import { nextLevelProgress } from '../../../core/intervals/logic/mastery';
import { poolDirections } from '../../../core/intervals/logic/modes';
import { questionPool } from '../../../core/intervals/logic/pool';
import type { StatsHistory } from '../../../core/intervals/logic/stats';
import { SESSION_LENGTHS, type SessionLength, type Settings } from '../../../core/settings/logic/settings';
import { SpeakerIcon } from '../../../core/ui/components/icons';
import { MicSupport, PracticeToggle, VoiceChip } from '../../../core/ui/components/PracticeChoice';
import Segmented from '../../../core/ui/components/Segmented';
import { SetupChip, SetupDetails } from '../../../core/ui/components/SetupDetails';
import StartButton from '../../../core/ui/components/StartButton';
import { chipClass } from '../../../core/ui/components/styles';
import { deferredView } from '../../../shared/app/deferredViews';

/** Outside the startup bundle. They stay mounted, closed: a dialog removed while open would not give the focus back. */
const ExamplesSheet = deferredView(() => import('./ExamplesSheet'));
const IntervalSetup = deferredView(() => import('./IntervalSetup'));

interface StartProps {
  settings: Settings;
  /** Says how close the next level is. */
  history: StatsHistory;
  buttonRef?: RefObject<HTMLButtonElement | null>;
  onStart: () => void;
  onPrepare?: () => void;
  onChange: (patch: Partial<Settings>) => void;
}

/**
 * The Start screen of the interval exercises: Start, then Listen / Sing and one chip with the level and its direction,
 * which opens the setup. In Listen the level can be heard first (`ExamplesSheet`) and a quiet row sets how many
 * questions Start asks; in Sing a second chip holds the voice.
 */
export default function Start({ settings, history, onStart, onChange, buttonRef, onPrepare }: StartProps) {
  const { t } = useI18n();
  const [sheet, setSheet] = useState<'setup' | 'examples' | null>(null);
  const sing = settings.practice === 'sing';
  const level = sing ? settings.singLevel : settings.level;
  const pool = questionPool(settings);
  const directions = poolDirections(pool.mode, pool.directions);
  const [only] = directions;
  const direction = directions.length > 1 || !only
    ? directions.includes('harmonic') ? modeLabel(t, 'mixed') : t('level.hint.updown')
    : only === 'harmonic' ? modeLabel(t, only) : t(`start.direction.${only}`);
  return (
    <section aria-labelledby="start-title" className="contents">
      <h2 id="start-title" className="sr-only">
        {t(sing ? 'start.title.sing' : 'start.title.choose')}
      </h2>

      <StartButton onStart={onStart} buttonRef={buttonRef} onPrepare={onPrepare} />

      <SetupDetails
        practice={<PracticeToggle value={settings.practice} onChange={(practice) => onChange({ practice })} />}
        title={t('pager.intervals')}
        chip={(
          <SetupChip label={t('functional.exercise')} onClick={() => setSheet('setup')}>
            {`${levelLabel(t, level)} · ${direction}`}
          </SetupChip>
        )}
        extra={sing ? (
          <VoiceChip voices={settings.voices} onChange={(voices) => onChange({ voices, voiceSet: true })} />
        ) : (
          <button type="button" onClick={() => setSheet('examples')} aria-haspopup="dialog" className={`${chipClass} text-accent-text`}>
            <SpeakerIcon className="text-lg" /> {t('start.examples')}
          </button>
        )}
        progress={nextLevelProgress(history.recent, settings.practice, level, directions, pool.intervals)}
      >
        {sing ? <MicSupport /> : (
          <SessionLengthChoice value={settings.sessionLength} onChange={(sessionLength) => onChange({ sessionLength })} />
        )}
      </SetupDetails>

      <IntervalSetup open={sheet === 'setup'} settings={settings} history={history} onChange={onChange} onClose={() => setSheet(null)} />
      <ExamplesSheet
        open={!sing && sheet === 'examples'}
        intervals={resolveIntervals(settings.level, settings.customIntervals)}
        settings={settings}
        onClose={() => setSheet(null)}
      />
    </section>
  );
}

/**
 * How many questions Start asks, or endless. Its visible title is the group's name, so it is not read twice. On the
 * narrowest phones it goes over the chips, which take two rows there: the choice stays in view. It wraps with larger text.
 */
function SessionLengthChoice({ value, onChange }: { value: SessionLength; onChange: (value: SessionLength) => void }) {
  const { t } = useI18n();
  return (
    <div className="flex max-w-full flex-wrap items-center justify-center gap-x-1 short-landscape:justify-start lg:justify-start max-[21.75rem]:order-first lg:self-start">
      <span aria-hidden="true" className="text-sm text-muted">{t('start.length')}</span>
      <Segmented
        name={useId()}
        label={t('start.length')}
        layout="quiet"
        value={value}
        options={SESSION_LENGTHS.map((id) => id === 'endless'
          ? { id, label: t('start.length.endless') }
          : { id, label: id, ariaLabel: t('start.length.questions', { n: id }) })}
        onChange={onChange}
      />
    </div>
  );
}
