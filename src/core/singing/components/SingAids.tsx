import type { ReactNode } from 'react';
import { useI18n } from '../../i18n';
import { hintCostsStars, type RoundProgress } from '../logic/points';
import { GuideIcon, MelodyIcon, StairsIcon } from '../../ui/components/viewIcons';
import { choiceClass } from '../../ui/components/styles';

/**
 * One hint: a large button with an icon over a short visible label (touch has no tooltip); the accessible name is the
 * longer form. `active`: the hint is on or sounding; `pressed` only for the ones that stay on.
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
      className={`flex min-h-17 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-button px-1.5 text-[0.8125rem] leading-tight transition-colors ${active ? '' : 'disabled:opacity-60'} short-portrait:min-h-14 short-landscape:min-h-13 lg:min-h-18 ${choiceClass(active)}`}
    >
      <span className="text-2xl short-portrait:text-xl short-landscape:text-xl">{icon}</span>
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
  return <span className="block h-4 text-xs leading-4 text-muted">{hintCostsStars(progress) && t('sing.aidCost')}</span>;
}

/**
 * The hints of an interval round, disabled while recording: Scale plays the passing notes; Guide and Target stay on for
 * the round until turned off (Target also plays the note, and names it on the lane).
 */
export default function SingAids({
  offerScale,
  guide,
  target,
  disabled,
  onScale,
  onGuide,
  onTarget,
}: {
  /** The interval has at least one passing note. */
  offerScale: boolean;
  guide: boolean;
  target: boolean;
  disabled: boolean;
  onScale: () => void;
  onGuide: () => void;
  onTarget: () => void;
}) {
  const { t } = useI18n();
  return (
    <div role="group" aria-label={t('sing.aids')} className="flex gap-2.5 short-landscape:gap-2">
      {offerScale && <AidButton label={t('sing.aidScale')} short={t('sing.aidScaleShort')} icon={<StairsIcon />} disabled={disabled} onClick={onScale} />}
      <AidButton label={t('sing.aidGuide')} short={t('sing.aidGuideShort')} icon={<GuideIcon />} active={guide} pressed={guide} disabled={disabled} onClick={onGuide} />
      <AidButton label={t('sing.aidTarget')} short={t('sing.aidTargetShort')} icon={<MelodyIcon />} active={target} pressed={target} disabled={disabled} onClick={onTarget} />
    </div>
  );
}
