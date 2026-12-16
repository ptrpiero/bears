import { useId } from 'react';
import { useI18n } from '../../core/i18n';
import { logoSrc, PALETTES, type Palette } from '../../core/theme/logic/palettes';
import type { Settings as SettingsT, ThemePreference } from '../../core/settings/logic/settings';
import { THEME_CHOICES } from '../theme';
import { AutoThemeIcon, CheckIcon, MoonIcon, SunIcon } from '../../core/ui/components/icons';
import Modal from '../../core/ui/components/Modal';
import Segmented from '../../core/ui/components/Segmented';

interface ThemesProps {
  open: boolean;
  palette: Palette;
  /** Stored preference: 'system' (shown as "Auto") follows the device. */
  theme: ThemePreference;
  onChange: (patch: Partial<SettingsT>) => void;
  onClose: () => void;
}

const THEME_ICONS = { light: SunIcon, dark: MoonIcon, system: AutoThemeIcon } as const;

/** Header sheet: light/dark/auto and the colour palette, each card drawn in its own palette. */
export default function Themes({ open, palette, theme, onChange, onClose }: ThemesProps) {
  const { t } = useI18n();
  const nameBase = useId();

  return (
    <Modal
      open={open}
      variant="panel"
      title={t('themes.title')}
      closeLabel={t('themes.close')}
      onClose={onClose}
      className="max-h-[92dvh] short-landscape:max-w-2xl"
    >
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
    </Modal>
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
      className={`relative flex cursor-pointer flex-col items-center gap-2.5 rounded-2xl border-2 bg-surface px-2 py-4 text-ink short-landscape:gap-2 short-landscape:py-3 transition has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent-strong ${
        checked ? 'border-accent-strong shadow-md shadow-accent/20' : 'border-line hover:border-accent/60'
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
    </label>
  );
}
