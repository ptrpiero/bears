import { useEffect, useId, useRef, type ReactNode } from 'react';
import { playNote } from '../audio/engine';
import { INTERVALS, sortIntervalIds, type IntervalId } from '../logic/intervals';
import {
  intervalsForLevel,
  LEVEL_NUMBERS,
  MIN_CUSTOM_INTERVALS,
  resolveIntervals,
  type LevelSetting,
} from '../logic/levels';
import { MODES, type Mode } from '../logic/modes';
import {
  NOTE_DURATION_MAX,
  NOTE_DURATION_MIN,
  type Settings as SettingsT,
  type ThemePreference,
  type Timbre,
} from '../storage';
import { CrossIcon } from './icons';

interface SettingsProps {
  open: boolean;
  settings: SettingsT;
  onChange: (patch: Partial<SettingsT>) => void;
  onClose: () => void;
}

const TIMBRES: readonly { id: Timbre; label: string }[] = [
  { id: 'sine', label: 'Sinusoide' },
  { id: 'triangle', label: 'Triangolare' },
  { id: 'piano', label: 'Pseudo-piano' },
];

const THEMES: readonly { id: ThemePreference; label: string }[] = [
  { id: 'system', label: 'Sistema' },
  { id: 'light', label: 'Chiaro' },
  { id: 'dark', label: 'Scuro' },
];

const LEVEL_OPTIONS: readonly { id: LevelSetting; label: string }[] = [
  ...LEVEL_NUMBERS.map((n) => ({ id: n, label: String(n) })),
  { id: 'custom', label: 'Pers.' },
];

function Fieldset({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {legend}
      </legend>
      {children}
    </fieldset>
  );
}

interface SegmentedProps<T extends string | number> {
  name: string;
  value: T;
  options: readonly { id: T; label: string; ariaLabel?: string }[];
  onChange: (value: T) => void;
}

function Segmented<T extends string | number>({ name, value, options, onChange }: SegmentedProps<T>) {
  return (
    <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
      {options.map((opt) => {
        const checked = opt.id === value;
        return (
          <label
            key={String(opt.id)}
            className={`flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-lg px-2 text-center text-sm font-semibold has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-indigo-500 ${
              checked
                ? 'bg-white text-indigo-700 shadow dark:bg-slate-950 dark:text-indigo-300'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={checked}
              onChange={() => onChange(opt.id)}
              aria-label={opt.ariaLabel}
            />
            {checked && <span aria-hidden="true" className="mr-1">✓</span>}
            {opt.label}
          </label>
        );
      })}
    </div>
  );
}

export default function Settings({ open, settings, onChange, onClose }: SettingsProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const volumeId = useId();
  const durationId = useId();
  const nameBase = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  const selected = resolveIntervals(settings.level, settings.customIntervals);

  function toggleInterval(id: IntervalId): void {
    const has = selected.includes(id);
    if (has && selected.length <= MIN_CUSTOM_INTERVALS) return;
    const next = has ? selected.filter((x) => x !== id) : [...selected, id];
    const sorted = sortIntervalIds(next);
    // Se la selezione coincide con un livello, torna a quel livello.
    const matching = LEVEL_NUMBERS.find((n) => {
      const lv = sortIntervalIds(intervalsForLevel(n));
      return lv.length === sorted.length && lv.every((x, i) => x === sorted[i]);
    });
    onChange(matching ? { level: matching } : { level: 'custom', customIntervals: sorted });
  }

  function testSound(): void {
    void playNote(60, { volume: settings.volume, duration: settings.noteDuration, timbre: settings.timbre }).catch(
      () => undefined,
    );
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-3xl bg-white p-0 text-slate-900 sm:m-auto sm:max-w-lg sm:rounded-3xl dark:bg-slate-900 dark:text-slate-100"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/95 px-5 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
        <h2 id={titleId} className="text-xl font-bold">
          Impostazioni
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="grid size-12 place-items-center rounded-full text-xl hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Chiudi impostazioni"
        >
          <CrossIcon />
        </button>
      </div>

      <div className="space-y-7 px-5 pt-5 pb-[max(env(safe-area-inset-bottom),1.5rem)]">
        <Fieldset legend="Modalità">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {MODES.map((m) => (
              <ModeOption
                key={m.id}
                name={`${nameBase}-mode`}
                mode={m.id}
                label={m.label}
                checked={settings.mode === m.id}
                onSelect={(mode) => onChange({ mode })}
              />
            ))}
          </div>
        </Fieldset>

        <Fieldset legend="Livello">
          <Segmented
            name={`${nameBase}-level`}
            value={settings.level}
            options={LEVEL_OPTIONS.map((o) => ({
              ...o,
              ariaLabel: o.id === 'custom' ? 'Personalizzato' : `Livello ${o.id}`,
            }))}
            onChange={(level) => onChange({ level })}
          />
        </Fieldset>

        <Fieldset legend={`Intervalli inclusi (${selected.length})`}>
          <div className="grid grid-cols-2 gap-2">
            {INTERVALS.map((interval) => {
              const checked = selected.includes(interval.id);
              const locked = checked && selected.length <= MIN_CUSTOM_INTERVALS;
              return (
                <label
                  key={interval.id}
                  className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-2 px-3 text-sm font-medium has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-indigo-500 ${
                    checked
                      ? 'border-indigo-600 bg-indigo-50 dark:border-indigo-400 dark:bg-indigo-950'
                      : 'border-slate-200 dark:border-slate-700'
                  } ${locked ? 'cursor-not-allowed opacity-70' : ''}`}
                >
                  <input
                    type="checkbox"
                    className="size-5 accent-indigo-600"
                    checked={checked}
                    disabled={locked}
                    onChange={() => toggleInterval(interval.id)}
                  />
                  {interval.name}
                </label>
              );
            })}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Modificare la selezione attiva il livello personalizzato (minimo {MIN_CUSTOM_INTERVALS} intervalli).
          </p>
        </Fieldset>

        <Fieldset legend="Suono">
          <div className="space-y-1">
            <div className="flex justify-between text-sm">
              <label htmlFor={volumeId} className="font-medium">
                Volume
              </label>
              <output htmlFor={volumeId}>{Math.round(settings.volume * 100)}%</output>
            </div>
            <input
              id={volumeId}
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(settings.volume * 100)}
              onChange={(e) => onChange({ volume: Number(e.target.value) / 100 })}
              className="h-11 w-full accent-indigo-600"
            />
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-sm">
              <label htmlFor={durationId} className="font-medium">
                Durata note
              </label>
              <output htmlFor={durationId}>{settings.noteDuration.toFixed(1).replace('.', ',')} s</output>
            </div>
            <input
              id={durationId}
              type="range"
              min={NOTE_DURATION_MIN}
              max={NOTE_DURATION_MAX}
              step={0.1}
              value={settings.noteDuration}
              aria-valuetext={`${settings.noteDuration.toFixed(1).replace('.', ',')} secondi`}
              onChange={(e) => onChange({ noteDuration: Number(e.target.value) })}
              className="h-11 w-full accent-indigo-600"
            />
          </div>
          <p className="pt-1 text-sm font-medium">Timbro</p>
          <Segmented
            name={`${nameBase}-timbre`}
            value={settings.timbre}
            options={TIMBRES}
            onChange={(timbre) => onChange({ timbre })}
          />
          <button
            type="button"
            onClick={testSound}
            className="mt-2 min-h-11 rounded-lg px-1 text-sm font-semibold text-indigo-700 underline underline-offset-4 dark:text-indigo-300"
          >
            Prova il suono
          </button>
        </Fieldset>

        <Fieldset legend="Tema">
          <Segmented
            name={`${nameBase}-theme`}
            value={settings.theme}
            options={THEMES}
            onChange={(theme) => onChange({ theme })}
          />
        </Fieldset>

        <button
          type="button"
          onClick={onClose}
          className="min-h-14 w-full rounded-2xl bg-indigo-600 text-lg font-bold text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:text-slate-950 dark:hover:bg-indigo-400"
        >
          Fatto
        </button>
      </div>
    </dialog>
  );
}

function ModeOption({
  name,
  mode,
  label,
  checked,
  onSelect,
}: {
  name: string;
  mode: Mode;
  label: string;
  checked: boolean;
  onSelect: (mode: Mode) => void;
}) {
  return (
    <label
      className={`flex min-h-11 cursor-pointer items-center justify-center rounded-lg text-sm font-semibold has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-indigo-500 ${
        checked
          ? 'bg-white text-indigo-700 shadow dark:bg-slate-950 dark:text-indigo-300'
          : 'text-slate-600 dark:text-slate-300'
      }`}
    >
      <input type="radio" name={name} className="sr-only" checked={checked} onChange={() => onSelect(mode)} />
      {checked && <span aria-hidden="true" className="mr-1">✓</span>}
      {label}
    </label>
  );
}
