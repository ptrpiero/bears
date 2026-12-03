import { isAudioSupported } from '../audio/engine';
import { levelLabel } from '../logic/levels';
import { modeLabel } from '../logic/modes';
import { isIOS } from '../platform';
import type { Settings } from '../storage';
import { InfoIcon } from './icons';

interface StartProps {
  settings: Settings;
  intervalCount: number;
  onStart: () => void;
  onOpenSettings: () => void;
}

const supported = isAudioSupported();
const ios = isIOS();

export default function Start({ settings, intervalCount, onStart, onOpenSettings }: StartProps) {
  return (
    <section aria-labelledby="start-title" className="flex flex-1 flex-col justify-center gap-8 py-6">
      <div className="space-y-3 text-center">
        <h2 id="start-title" className="text-3xl font-extrabold tracking-tight">
          Allena l’orecchio
        </h2>
        <p className="text-slate-600 dark:text-slate-400">
          Ascolta due note e riconosci l’intervallo che le separa.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-800 dark:bg-slate-900">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          <dt className="text-slate-500 dark:text-slate-400">Modalità</dt>
          <dd className="font-medium">{modeLabel(settings.mode)}</dd>
          <dt className="text-slate-500 dark:text-slate-400">Livello</dt>
          <dd className="font-medium">
            {levelLabel(settings.level)} · {intervalCount} intervalli
          </dd>
        </dl>
        <button
          type="button"
          onClick={onOpenSettings}
          className="mt-3 min-h-11 rounded-lg px-1 font-semibold text-indigo-700 underline underline-offset-4 dark:text-indigo-300"
        >
          Modifica impostazioni
        </button>
      </div>

      {supported ? (
        <button
          type="button"
          onClick={onStart}
          className="min-h-16 w-full rounded-2xl bg-indigo-600 px-6 text-xl font-bold text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-700 active:scale-[0.98] dark:bg-indigo-500 dark:hover:bg-indigo-400 dark:text-slate-950"
        >
          Inizia
        </button>
      ) : (
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-800 dark:bg-red-950 dark:text-red-200">
          Questo browser non supporta la Web Audio API: prova con una versione recente di Chrome, Safari o
          Firefox.
        </p>
      )}

      {ios && (
        <p className="flex items-start gap-2 text-sm text-slate-500 dark:text-slate-400">
          <InfoIcon className="mt-0.5 shrink-0" />
          <span>
            Su iPhone e iPad, se non senti nulla, disattiva l’interruttore silenzioso e controlla il
            volume.
          </span>
        </p>
      )}
    </section>
  );
}
