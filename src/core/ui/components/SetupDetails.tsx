import type { ReactNode } from 'react';
import type { Progress } from '../../../shared/logic/progress';
import { useI18n } from '../../i18n';
import { ChevronDownIcon } from './icons';
import { chipClass } from './styles';

/**
 * Under Start (beside it in short landscape and on large screens): the practice pill, the chip that sums the setup up,
 * what goes with it and the progress line. In short landscape `children` come right under the pill, or beside it when they fit, before the chips. On large screens the setup sits in a card under a title.
 *
 * `title`: the large-screen title of the card. `extra`: more chips (examples, the voice). `children`: quieter actions.
 */
export function SetupDetails({ practice, title, chip, extra, progress, children }: {
  practice: ReactNode;
  title: string;
  chip: ReactNode;
  extra?: ReactNode;
  progress: Progress | null;
  children?: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <div className="flex w-full flex-col items-center gap-3.5 pb-4 short-portrait:gap-2 short-portrait:pb-2 short-landscape:col-start-2 short-landscape:flex-row short-landscape:flex-wrap short-landscape:gap-2 short-landscape:[@media(height<23.5rem)]:gap-y-1 short-landscape:self-start short-landscape:pb-0 lg:col-start-2 lg:items-start lg:gap-5 lg:self-start lg:pb-0">
      {practice}
      <div className="flex w-full flex-col items-center gap-3.5 short-portrait:gap-2 short-landscape:contents lg:items-stretch lg:gap-4 lg:rounded-card lg:border lg:border-line lg:bg-surface lg:px-6 lg:py-5 lg:shadow-card">
        <div className="flex max-w-full flex-wrap items-center justify-center gap-x-1.5 gap-y-2 short-landscape:order-1 short-landscape:w-full short-landscape:justify-start lg:justify-between" role="group" aria-label={t('start.currentSettings')}>
          <div aria-hidden="true" className="hidden lg:block">
            <p className="text-xs text-muted">{t('functional.exercise')}</p>
            <p className="text-[1.375rem] leading-tight font-extrabold">{title}</p>
          </div>
          {/* Beside the title on large screens, one group on the right; elsewhere the chips share the row. */}
          <div className="contents lg:flex lg:flex-wrap lg:justify-end lg:gap-2">
            {chip}
            {extra}
          </div>
        </div>
        {children}
        {progress && <ProgressLine progress={progress} />}
      </div>
    </div>
  );
}

/** A thin amber line: how close the next level is and, while rounds are what is missing, how many. Informs, asks nothing. */
function ProgressLine({ progress }: { progress: Progress }) {
  const { t } = useI18n();
  const left = progress.left === null ? null : t.plural('start.roundsLeft', progress.left);
  const percent = Math.floor(progress.value * 100);
  return (
    <div className="flex w-full max-w-77.5 flex-col gap-1.5 text-sm short-landscape:[@media(height<23.5rem)]:gap-0.5 short-landscape:order-2 short-landscape:max-w-75 lg:max-w-none">
      <div className="flex justify-between gap-3">
        <span className="text-muted">{t('start.nextLevel')}</span>
        {left && <span className="text-right text-secondary-text">{left}</span>}
      </div>
      <div
        role="progressbar"
        aria-label={t('start.nextLevel')}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 overflow-hidden rounded-full bg-surface-2"
      >
        <div className="h-full rounded-full bg-secondary" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

/** A setting that opens a sheet, shown by its value alone. `label` names the setting to screen readers. */
export function SetupChip({ label, icon, onClick, children }: {
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" onClick={onClick} aria-haspopup="dialog" className={`${chipClass} max-w-full`}>
      {icon}
      <span className="min-w-0 text-left">
        <span className="sr-only">{label}: </span>
        {children}
      </span>
      <ChevronDownIcon className="-mr-1 shrink-0" />
    </button>
  );
}
