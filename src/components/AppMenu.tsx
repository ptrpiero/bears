import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import type { Settings } from '../storage';
import { THEME_CHOICES, type EffectiveTheme } from '../theme';
import { useInstallPrompt } from '../useInstallPrompt';
import { DownloadIcon, SunIcon } from './icons';

interface AppMenuProps {
  /** Tema effettivo (risolto dal sistema se la preferenza è 'system'). */
  theme: EffectiveTheme;
  onChange: (patch: Partial<Settings>) => void;
}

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

/** Scelta del tema chiaro/scuro. */
export default function AppMenu({ theme, onChange }: AppMenuProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const name = useId();
  const { canInstall, install } = useInstallPrompt();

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
    // Il focus esce dal menu (Tab): chiudilo. Non usare onBlur sul contenitore: su Safari/iOS
    // i controlli non ricevono il focus al tocco, quindi il blur del pulsante chiudeva il menu
    // prima che la scelta venisse registrata.
    function onFocusIn(e: FocusEvent): void {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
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
          className="absolute right-0 z-30 mt-1 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-line bg-surface p-4 shadow-xl"
        >
          <Group
            legend={t('settings.theme')}
            name={name}
            value={theme}
            options={THEME_CHOICES.map((id) => ({ id, label: t(`theme.${id}`) }))}
            onChange={(next) => onChange({ theme: next })}
          />
          {canInstall && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                void install();
              }}
              className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-surface-2 px-2 text-sm font-semibold text-accent-text transition hover:text-ink"
            >
              <DownloadIcon />
              {t('appMenu.install')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
