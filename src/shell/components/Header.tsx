import type { ReactNode } from 'react';
import { useI18n } from '../../core/i18n';
import { logoSrc, type Palette } from '../../core/theme/logic/palettes';
import { ChartIcon, FlameIcon, GearIcon, PaletteIcon } from '../../core/ui/components/icons';

function Logo({ palette, crowded }: { palette: Palette; crowded: boolean }) {
  const { t } = useI18n();
  const name = t('app.name');
  return (
    <>
      <img src={logoSrc(palette)} alt="" aria-hidden="true" className="size-9 shrink-0 rounded-xl" />
      {/* "B" + "ears": the pun is only visual. Screen readers get the plain name below, so they do not read
          the two styled parts as separate words. When the wordmark would collide with the header actions
          (below 360px, or below 400px when the day streak takes room too) only the logo stays visible. */}
      <span
        aria-hidden="true"
        className={`font-display text-2xl leading-none font-bold tracking-tight ${crowded ? 'max-[400px]:hidden' : 'max-[359px]:hidden'}`}
      >
        {name.slice(0, 1)}
        <span className="text-accent-text">{name.slice(1)}</span>
      </span>
      <span className="sr-only">{name}</span>
    </>
  );
}

/** Header action: icon with a short label (under it on phones, beside it on wider screens). */
function HeaderButton({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      className="inline-flex min-h-12 min-w-12 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-muted transition-colors hover:bg-surface-2 hover:text-ink sm:flex-row sm:gap-2 sm:rounded-full sm:px-3"
    >
      <span className="text-xl leading-none">{icon}</span>
      <span className="text-[11px] leading-none font-semibold sm:text-sm">{label}</span>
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
  onThemes: () => void;
  onSettings: () => void;
}

export default function Header({
  palette,
  dayStreak,
  flamePops,
  onHome,
  actionsHidden,
  onStats,
  onThemes,
  onSettings,
}: HeaderProps) {
  const { t } = useI18n();
  return (
    <header className="flex items-center justify-between gap-1 py-2">
      {/* During an exercise the logo is a way home: the button stays outside the h1, which keeps the
          app name as its text. */}
      {onHome ? (
        <div className="relative min-w-0">
          <h1 className="sr-only">{t('app.name')}</h1>
          <button
            type="button"
            onClick={onHome}
            className="flex items-center gap-2.5 rounded-xl py-1 pr-1"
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
      <div className={`flex shrink-0 items-center ${actionsHidden ? 'invisible' : ''}`}>
        {/* The flame appears from the first day of practice: a 0 would read as a lost streak. */}
        {dayStreak > 0 && (
          <span
            className="inline-flex h-12 items-center gap-1 px-1.5 text-base font-semibold tabular-nums text-muted sm:px-3"
            role="img"
            aria-label={t.plural('app.dayStreak', dayStreak)}
          >
            <FlameIcon
              key={flamePops}
              strokeWidth={2.25}
              className={`-translate-y-px text-xl text-secondary-text ${flamePops > 0 ? 'motion-safe:animate-flame' : ''}`}
            />
            {dayStreak}
          </span>
        )}
        <HeaderButton icon={<ChartIcon />} label={t('stats.open')} onClick={onStats} />
        <HeaderButton icon={<PaletteIcon />} label={t('themes.open')} onClick={onThemes} />
        <HeaderButton icon={<GearIcon />} label={t('app.settings')} onClick={onSettings} />
      </div>
    </header>
  );
}
