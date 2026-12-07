import { useEffect, useId, useRef } from 'react';
import { useI18n } from '../i18n';
import { logoSrc, PALETTES, type Palette } from '../logic/palettes';
import type { Settings as SettingsT } from '../storage';
import { THEME_CHOICES, type EffectiveTheme } from '../theme';
import { CheckIcon, CrossIcon, MoonIcon, SunIcon } from './icons';
import Segmented from './Segmented';

interface ThemesProps {
  open: boolean;
  palette: Palette;
  /** Effective theme (resolved from the system when the preference is 'system'). */
  theme: EffectiveTheme;
  onChange: (patch: Partial<SettingsT>) => void;
  onClose: () => void;
}

const THEME_ICONS = { light: SunIcon, dark: MoonIcon } as const;

/** Header sheet: light/dark and the colour palette, each card previewed in its own palette. */
export default function Themes({ open, palette, theme, onChange, onClose }: ThemesProps) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const nameBase = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-3xl bg-bg p-0 text-ink sm:m-auto sm:max-w-lg sm:rounded-3xl short-landscape:max-w-2xl lg:my-0 lg:mr-0 lg:ml-auto lg:h-dvh lg:max-h-dvh lg:max-w-md lg:rounded-none lg:rounded-l-3xl"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-bg/90 px-5 py-3 backdrop-blur">
        <h2 id={titleId} className="font-display text-xl font-bold">
          {t('themes.title')}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="grid size-12 place-items-center rounded-full text-xl text-muted hover:bg-surface-2 hover:text-ink"
          aria-label={t('themes.close')}
        >
          <CrossIcon />
        </button>
      </div>

      <div className="space-y-4 px-4 pt-4 pb-[max(env(safe-area-inset-bottom),1.5rem)] sm:px-5 short-landscape:space-y-3 short-landscape:pt-3">
        <div role="radiogroup" aria-label={t('themes.mode')}>
          <Segmented
            name={`${nameBase}-theme`}
            value={theme}
            options={THEME_CHOICES.map((id) => {
              const Icon = THEME_ICONS[id];
              return {
                id,
                label: (
                  <span className="inline-flex items-center gap-2">
                    <Icon className="text-base" /> {t(`theme.${id}`)}
                  </span>
                ),
              };
            })}
            onChange={(next) => onChange({ theme: next })}
          />
        </div>

        <fieldset className="min-w-0">
          <legend className="sr-only">
            {t('themes.colours')}
          </legend>
          <div className="grid grid-cols-2 gap-3 short-landscape:grid-cols-4">
            {PALETTES.map((id) => (
              <PaletteCard
                key={id}
                id={id}
                name={nameBase}
                label={t(`palette.${id}`)}
                checked={id === palette}
                onSelect={() => onChange({ palette: id })}
              />
            ))}
          </div>
        </fieldset>
      </div>
    </dialog>
  );
}

function PaletteCard({
  id,
  name,
  label,
  checked,
  onSelect,
}: {
  id: Palette;
  name: string;
  label: string;
  checked: boolean;
  onSelect: () => void;
}) {
  return (
    // data-palette scopes the colour tokens: the card shows its own palette, in the current light/dark.
    <label
      data-palette={id}
      className={`relative flex cursor-pointer flex-col items-center gap-2.5 rounded-2xl border-2 bg-surface px-2 pt-4 pb-3 text-ink short-landscape:gap-2 short-landscape:pt-3 transition has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent ${
        checked ? 'border-accent shadow-md shadow-accent/20' : 'border-line hover:border-accent/60'
      }`}
    >
      <input type="radio" name={`${name}-palette`} className="sr-only" checked={checked} onChange={onSelect} />
      {checked && (
        <span className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-accent text-sm text-accent-ink">
          <CheckIcon strokeWidth={3} />
        </span>
      )}
      <img src={logoSrc(id)} alt="" aria-hidden="true" className="size-14 rounded-2xl ring-1 ring-line short-landscape:size-11 short-landscape:rounded-xl" />
      <span className="text-center text-sm leading-tight font-semibold">{label}</span>
      <span aria-hidden="true" className="flex gap-1.5">
        <span className="size-3.5 rounded-full bg-accent" />
        <span className="size-3.5 rounded-full bg-secondary" />
        <span className="size-3.5 rounded-full bg-success" />
        <span className="size-3.5 rounded-full bg-danger" />
      </span>
    </label>
  );
}
