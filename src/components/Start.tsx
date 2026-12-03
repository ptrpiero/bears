import { isAudioSupported } from '../audio/engine';
import { levelLabel } from '../logic/levels';
import { modeLabel } from '../logic/modes';
import { isIOS } from '../platform';
import type { Settings } from '../storage';
import { InfoIcon, PlayIcon } from './icons';
import { ModeIcon } from './ModeIcon';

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
    <section
      aria-labelledby="start-title"
      className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-10 py-8 text-center"
    >
      <div className="space-y-3">
        <p className="text-sm font-semibold tracking-widest text-accent-text uppercase">Ear training</p>
        <h2 id="start-title" className="font-display text-4xl font-extrabold tracking-tight text-balance sm:text-5xl">
          Allena l’orecchio
        </h2>
        <p className="text-balance text-muted">Ascolta due note e riconosci l’intervallo che le separa.</p>
      </div>

      {supported ? (
        <button
          type="button"
          onClick={onStart}
          className="group relative grid size-44 place-items-center rounded-full outline-offset-8"
        >
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-accent/25 motion-safe:animate-ring"
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-accent/20 [animation-delay:1.2s] motion-safe:animate-ring"
          />
          <span className="relative grid size-full place-items-center rounded-full bg-accent text-accent-ink shadow-xl shadow-accent/30 transition group-hover:bg-accent-hover group-active:scale-95">
            <span className="flex flex-col items-center gap-1">
              <PlayIcon className="ml-1.5 text-5xl" />
              <span className="font-display text-xl font-bold">Inizia</span>
            </span>
          </span>
        </button>
      ) : (
        <p role="alert" className="rounded-2xl bg-danger-soft p-4 text-danger-text">
          Questo browser non supporta la Web Audio API: prova con una versione recente di Chrome, Safari o
          Firefox.
        </p>
      )}

      <div className="flex w-full flex-col items-center gap-3">
        <div className="flex flex-wrap justify-center gap-2" aria-label="Impostazioni attuali">
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold transition-colors hover:border-accent"
          >
            <ModeIcon mode={settings.mode} className="text-accent-text" />
            {modeLabel(settings.mode)}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold transition-colors hover:border-accent"
          >
            {levelLabel(settings.level)}
            <span className="text-muted">· {intervalCount} intervalli</span>
          </button>
        </div>
        <p className="text-xs text-muted">Tocca per cambiare modalità o livello</p>
      </div>

      {ios && (
        <p className="flex items-start gap-2 text-left text-sm text-muted">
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
