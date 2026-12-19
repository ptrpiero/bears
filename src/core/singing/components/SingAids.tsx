import type { Aid } from '../../intervals/logic/score';
import type { ReactNode } from 'react';
import { useI18n } from '../../i18n';
import { hintCostsStars, type RoundProgress } from '../logic/points';
import { FlagIcon, GuideIcon, StairsIcon } from '../../ui/components/icons';

/** The singing hints: passing scale, live guide (when it is not always on) and target note. */
/**
 * One hint button: an icon and a short visible label (touch has no tooltip); the accessible name is the longer form.
 * `active`: the hint is on (the guide) or sounding (the Degrees tonic drone).
 */
export function AidButton({
  label,
  short,
  icon,
  active = false,
  disabled,
  pressed,
  onClick,
}: {
  label: string;
  short: string;
  icon: ReactNode;
  active?: boolean;
  disabled: boolean;
  pressed?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={pressed}
      className="group flex w-13 flex-col items-center text-xs leading-4 font-semibold text-muted disabled:opacity-40"
    >
      <span
        className={`grid size-11 place-items-center rounded-full border text-xl transition-colors ${
          active
            ? 'border-accent-strong bg-accent-soft text-accent-text'
            : 'border-line bg-surface text-accent-text group-enabled:group-hover:border-accent'
        }`}
      >
        {icon}
      </span>
      {short}
    </button>
  );
}

/**
 * What a hint costs, a short line under the round's stars while one still would (`hintCostsStars`): every hint caps the
 * round at one star. The line keeps its height when it goes, so nothing moves.
 */
export function AidCost({ progress }: { progress: RoundProgress }) {
  const { t } = useI18n();
  return <span className="block h-4 text-xs leading-4 font-semibold text-muted">{hintCostsStars(progress) && t('sing.aidCost')}</span>;
}

/** The hint buttons of a singing round, disabled while recording. */
export default function SingAids({
  offerGuide,
  offerScale,
  guide,
  disabled,
  onAid,
}: {
  /** The live guide is a hint (it is not always on in the settings). */
  offerGuide: boolean;
  /** The interval has at least one passing note. */
  offerScale: boolean;
  /** The live guide is on for this round. */
  guide: boolean;
  disabled: boolean;
  onAid: (aid: Aid) => void;
}) {
  const { t } = useI18n();
  return (
    <div role="group" aria-label={t('sing.aids')} className="flex gap-1">
      {offerScale && <AidButton label={t('sing.aidScale')} short={t('sing.aidScaleShort')} icon={<StairsIcon />} disabled={disabled} onClick={() => onAid('scale')} />}
      {offerGuide && (
        <AidButton
          label={t('sing.aidGuide')}
          short={t('sing.aidGuideShort')}
          icon={<GuideIcon />}
          active={guide}
          pressed={guide}
          disabled={disabled || guide}
          onClick={() => onAid('guide')}
        />
      )}
      <AidButton label={t('sing.aidTarget')} short={t('sing.aidTargetShort')} icon={<FlagIcon />} disabled={disabled} onClick={() => onAid('target')} />
    </div>
  );
}
