import { useI18n } from '../i18n';
import { FlagIcon, GuideIcon, StairsIcon } from './icons';

/** The singing hints: passing scale, live guide (when it is not always on) and target note. */
export type Aid = 'scale' | 'guide' | 'target';

// Icon and a short visible label (touch has no tooltip); the accessible name is the longer form.
const aidClass =
  'group flex w-13 flex-col items-center gap-1 text-xs leading-none font-semibold text-muted disabled:opacity-40';
const aidIconClass = (active = false) =>
  `grid size-11 place-items-center rounded-full border text-xl transition-colors ${
    active
      ? 'border-accent-strong bg-accent-soft text-accent-text'
      : 'border-line bg-surface text-accent-text group-enabled:group-hover:border-accent'
  }`;

/** The hint buttons of a singing round, disabled while recording. */
export default function SingAids({
  offerGuide,
  guide,
  disabled,
  onAid,
}: {
  /** The live guide is a hint (it is not always on in the settings). */
  offerGuide: boolean;
  /** The live guide is on for this round. */
  guide: boolean;
  disabled: boolean;
  onAid: (aid: Aid) => void;
}) {
  const { t } = useI18n();
  return (
    <div role="group" aria-label={t('sing.aids')} className="flex gap-1">
      <button type="button" onClick={() => onAid('scale')} disabled={disabled} aria-label={t('sing.aidScale')} className={aidClass}>
        <span className={aidIconClass()}>
          <StairsIcon />
        </span>
        {t('sing.aidScaleShort')}
      </button>
      {offerGuide && (
        <button
          type="button"
          onClick={() => onAid('guide')}
          disabled={disabled || guide}
          aria-label={t('sing.aidGuide')}
          aria-pressed={guide}
          className={aidClass}
        >
          <span className={aidIconClass(guide)}>
            <GuideIcon />
          </span>
          {t('sing.aidGuideShort')}
        </button>
      )}
      <button type="button" onClick={() => onAid('target')} disabled={disabled} aria-label={t('sing.aidTarget')} className={aidClass}>
        <span className={aidIconClass()}>
          <FlagIcon />
        </span>
        {t('sing.aidTargetShort')}
      </button>
    </div>
  );
}
