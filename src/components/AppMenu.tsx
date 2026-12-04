import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import { LANGUAGES, type LanguagePreference } from '../i18n/translations';
import type { Settings, ThemePreference } from '../storage';
import { SunIcon } from './icons';

interface AppMenuProps {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
}

const THEME_IDS: readonly ThemePreference[] = ['system', 'light', 'dark'];
const LANGUAGE_IDS: readonly LanguagePreference[] = ['system', ...LANGUAGES];

function Group<T extends string>({
  legend,
  name,
  value,
  options,
  onChange,
}: {
  legend: ReactNode;
  name: string;
  value: T;
  options: readonly { id: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-xs font-bold tracking-widest text-muted uppercase">{legend}</legend>
      <div className="flex rounded-xl bg-surface-2 p-1">
        {options.map((opt) => {
          const checked = opt.id === value;
          return (
            <label
              key={opt.id}
              className={`flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-lg px-2 text-center text-sm font-semibold transition has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent ${
                checked ? 'bg-surface text-accent-text shadow-sm' : 'text-muted hover:text-ink'
              }`}
            >
              <input
                type="radio"
                name={name}
                className="sr-only"
                checked={checked}
                onChange={() => onChange(opt.id)}
              />
              {opt.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Preferenze dell'app (lingua e tema), separate dalle impostazioni dell'esercizio. */
export default function AppMenu({ settings, onChange }: AppMenuProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const nameBase = useId();

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent): void {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent): void {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className="relative"
      onBlur={(e) => {
        // Il focus esce dal menu (Tab): chiudilo.
        if (open && !e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="grid size-12 place-items-center rounded-full text-xl text-muted transition-colors hover:bg-surface-2 hover:text-ink"
        aria-label={t('appMenu.title')}
        aria-expanded={open}
        aria-controls={panelId}
      >
        <SunIcon />
      </button>
      {open && (
        <div
          id={panelId}
          role="group"
          aria-label={t('appMenu.title')}
          className="absolute right-0 z-30 mt-1 w-72 max-w-[calc(100vw-2rem)] space-y-4 rounded-2xl border border-line bg-surface p-4 shadow-xl"
        >
          <Group
            legend={t('settings.language')}
            name={`${nameBase}-language`}
            value={settings.language}
            options={LANGUAGE_IDS.map((id) => ({ id, label: t(`language.${id}`) }))}
            onChange={(language) => onChange({ language })}
          />
          <Group
            legend={t('settings.theme')}
            name={`${nameBase}-theme`}
            value={settings.theme}
            options={THEME_IDS.map((id) => ({ id, label: t(`theme.${id}`) }))}
            onChange={(theme) => onChange({ theme })}
          />
        </div>
      )}
    </div>
  );
}
