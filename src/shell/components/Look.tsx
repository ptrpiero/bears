import { useId } from 'react';
import { useI18n } from '../../core/i18n';
import { PALETTES, type Palette } from '../../core/theme/logic/palettes';
import type { Settings as SettingsT, ThemePreference } from '../../core/settings/logic/settings';
import { THEME_CHOICES } from '../theme';
import { AutoThemeIcon, CheckIcon, MoonIcon, SunIcon } from '../../core/ui/components/viewIcons';
import Segmented from '../../core/ui/components/Segmented';
import { SettingGroup, SettingRow } from './SettingRow';

interface LookProps {
  palette: Palette;
  /** Stored preference: 'system' (shown as "Auto") follows the device. */
  theme: ThemePreference;
  onChange: (patch: Partial<SettingsT>) => void;
}

const THEME_ICONS = { light: SunIcon, dark: MoonIcon, system: AutoThemeIcon } as const;

/** The look of the app, in Settings: light, dark or auto, and the colour palette, each a swatch in its own colour. */
export default function Look({ palette, theme, onChange }: LookProps) {
  const { t } = useI18n();
  const nameBase = useId();

  return (
    <SettingGroup title={t('settings.look')}>
      <SettingRow label={t('themes.mode')}>
        <Segmented
          name={`${nameBase}-theme`}
          label={t('themes.mode')}
          className="min-w-37"
          value={theme}
          options={THEME_CHOICES.map((id) => {
            const Icon = THEME_ICONS[id];
            return { id, label: <Icon className="shrink-0 text-xl" />, ariaLabel: t(`theme.${id}`) };
          })}
          onChange={(next) => onChange({ theme: next })}
        />
      </SettingRow>
      <SettingRow label={t('themes.colours')}>
        <div role="radiogroup" aria-label={t('themes.colours')} className="-mr-1.5 flex">
          {PALETTES.map((id) => (
            // data-palette scopes the colour tokens: the swatch shows its own palette, in the current light/dark.
            <label
              key={id}
              data-palette={id}
              title={t(`palette.${id}`)}
              className="grid size-11 cursor-pointer place-items-center rounded-full has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent-text"
            >
              <input
                type="radio"
                name={`${nameBase}-palette`}
                className="sr-only"
                aria-label={t(`palette.${id}`)}
                checked={id === palette}
                onChange={() => onChange({ palette: id })}
              />
              <span className={`grid size-8 place-items-center rounded-full bg-accent text-lg text-accent-ink ${id === palette ? 'ring-2 ring-accent-text ring-offset-3 ring-offset-surface' : ''}`}>
                {id === palette && <CheckIcon />}
              </span>
            </label>
          ))}
        </div>
      </SettingRow>
    </SettingGroup>
  );
}
