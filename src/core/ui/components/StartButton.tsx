import type { RefObject } from 'react';
import { isAudioSupported } from '../../audio/engine';
import { useI18n } from '../../i18n';
import { PlayIcon } from './icons';

interface StartButtonProps {
  onStart: () => void;
  onPrepare?: () => void;
  buttonRef?: RefObject<HTMLButtonElement | null>;
}

/**
 * The big Start circle, the clear centre of the home in both domains, inside its halo; with no Web Audio the
 * `role="alert"` message replaces it. Everything is drawn from one size (`--start`), which each kind of screen sets.
 * Presentational: what starting does is up to the caller.
 */
export default function StartButton({ onStart, buttonRef, onPrepare }: StartButtonProps) {
  const { t } = useI18n();
  const place = 'flex flex-1 items-center justify-center short-landscape:row-span-2 short-landscape:row-start-1 short-landscape:[@media(height<21rem)]:self-start lg:row-span-2 lg:row-start-1 lg:min-h-104 lg:rounded-card lg:border lg:border-line lg:bg-surface lg:p-6 lg:shadow-card';
  if (!isAudioSupported()) {
    return (
      <div className={place}>
        <p role="alert" className="rounded-button bg-danger-soft p-4 text-danger-text">
          {t('start.unsupported')}
        </p>
      </div>
    );
  }
  return (
    <div className={place}>
      <div className="relative grid size-[calc(var(--start)*4/3)] shrink-0 place-items-center [--start:12.375rem] short-portrait:[--start:clamp(8.5rem,100dvh-31.5rem,12.375rem)] tiny-portrait:[--start:7.25rem] short-landscape:[--start:10.5rem] short-landscape:[@media(height<23.5rem)]:[--start:8.25rem] lg:[--start:15rem]">
        <span aria-hidden="true" className="absolute inset-0 rounded-full bg-accent-soft" />
        <span aria-hidden="true" className="absolute inset-[9%] rounded-full border border-accent opacity-35" />
        <span aria-hidden="true" className="absolute inset-[12.5%] rounded-full bg-accent/25 opacity-0 motion-safe:animate-ring" />
        <button
          type="button"
          ref={buttonRef}
          onClick={onStart}
          onFocus={onPrepare}
          onPointerEnter={onPrepare}
          className="relative flex size-(--start) flex-col items-center justify-center rounded-full bg-brand text-accent-ink shadow-main transition hover:brightness-105 active:scale-95"
        >
          <PlayIcon className="ml-[4%] text-[length:calc(var(--start)*0.27)]" />
          <span className="text-[length:calc(var(--start)*0.15)] leading-tight font-extrabold">{t('start.begin')}</span>
        </button>
      </div>
    </div>
  );
}
