import type { ReactNode } from 'react';
import { useI18n } from '../../core/i18n';
import { logoSrc, type Palette } from '../../core/theme/logic/palettes';
import { ChartIcon, FlameIcon, SettingsIcon } from '../../core/ui/components/icons';

function Logo({ palette, crowded }: { palette: Palette; crowded: boolean }) {
  const { t } = useI18n();
  const name = t('app.name');
  return (
    <>
      <img src={logoSrc(palette)} alt="" aria-hidden="true" className="size-10 shrink-0 rounded-xl short-landscape:size-9 lg:size-11" />
      {/* "B" + "ears": the pun is only visual. Screen readers get the plain name below, so they do not read
          the two styled parts as separate words. When the wordmark would collide with the header actions
          (below 360px, or below 380px when the day streak takes room too) only the logo stays visible. */}
      <span
        aria-hidden="true"
        className={`text-[1.6875rem] leading-none font-extrabold tracking-tight short-landscape:text-2xl lg:text-3xl ${crowded ? 'max-[379px]:hidden' : 'max-[359px]:hidden'}`}
      >
        {name.slice(0, 1)}
        <span className="text-accent-text">{name.slice(1)}</span>
      </span>
      <span className="sr-only">{name}</span>
    </>
  );
}

/** Header action: icon with a short label under it. */
function HeaderButton({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      className="inline-flex min-h-12 min-w-13 flex-col items-center justify-center gap-0.75 rounded-2xl px-1 min-[380px]:px-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-ink short-landscape:min-h-11"
    >
      <span className="text-[1.375rem] leading-none">{icon}</span>
      <span className="text-xs leading-none">{label}</span>
    </button>
  );
}

interface HeaderProps {
  palette: Palette;
  dayStreak: number;
  /** Changes every time the streak grows: the flame pops again. */
  flamePops: number;
  /** During an exercise the logo is a button back home. */
  onHome: (() => void) | null;
  /** The actions are hidden (but keep their room) during the first setup. */
  actionsHidden: boolean;
  onStats: () => void;
  onSettings: () => void;
}

export default function Header({
  palette,
  dayStreak,
  flamePops,
  onHome,
  actionsHidden,
  onStats,
  onSettings,
}: HeaderProps) {
  const { t } = useI18n();
  return (
    <header className="flex items-center justify-between gap-1 py-1">
      {/* During an exercise the logo is a way home: the button stays outside the h1, which keeps the
          app name as its text. */}
      {onHome ? (
        <div className="relative min-w-0">
          <h1 className="sr-only">{t('app.name')}</h1>
          <button
            type="button"
            onClick={onHome}
            className="flex items-center gap-2.5 rounded-chip py-1 pr-1"
            aria-label={t('app.homeLabel')}
          >
            <Logo palette={palette} crowded={dayStreak > 0} />
          </button>
        </div>
      ) : (
        <h1 className="min-w-0">
          <span className="flex items-center gap-2.5 py-1 pr-1">
            <Logo palette={palette} crowded={dayStreak > 0} />
          </span>
        </h1>
      )}
      <div className={`flex shrink-0 items-center min-[380px]:gap-0.5 ${actionsHidden ? 'invisible' : ''}`}>
        {/* The flame appears from the first day of practice: a 0 would read as a lost streak. */}
        {dayStreak > 0 && (
          <span
            className="mr-1 min-[380px]:mr-1.5 inline-flex h-8.5 items-center gap-1 rounded-full bg-secondary-soft pr-2.75 pl-2 text-[0.9375rem] font-extrabold tabular-nums text-secondary-text"
            role="img"
            aria-label={t.plural('app.dayStreak', dayStreak)}
          >
            <FlameIcon
              key={flamePops}
              className={`-translate-y-px text-lg ${flamePops > 0 ? 'motion-safe:animate-flame' : ''}`}
            />
            {dayStreak}
          </span>
        )}
        <HeaderButton icon={<ChartIcon />} label={t('stats.open')} onClick={onStats} />
        <HeaderButton icon={<SettingsIcon />} label={t('app.settings')} onClick={onSettings} />
      </div>
    </header>
  );
}
