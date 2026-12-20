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
 * The big Start circle shared by Training and Degrees (same size, rings and label); with no Web Audio the
 * `role="alert"` message replaces it. Presentational: what starting does is up to the caller.
 */
export default function StartButton({ onStart, buttonRef, onPrepare }: StartButtonProps) {
  const { t } = useI18n();
  if (!isAudioSupported()) {
    return (
      <p role="alert" className="rounded-2xl bg-danger-soft p-4 text-danger-text">
        {t('start.unsupported')}
      </p>
    );
  }
  return (
    <button
      type="button"
      ref={buttonRef}
      onClick={onStart}
      onFocus={onPrepare}
      onPointerEnter={onPrepare}
      className="group relative grid size-44 shrink-0 place-items-center rounded-full outline-offset-8 short-portrait:size-36 tiny-portrait:size-28 short-landscape:size-36 short-landscape:max-[40rem]:size-32"
    >
      <span aria-hidden="true" className="absolute inset-0 rounded-full bg-accent/25 motion-safe:animate-ring" />
      <span
        aria-hidden="true"
        className="absolute inset-0 rounded-full bg-accent/20 [animation-delay:1.2s] motion-safe:animate-ring"
      />
      <span className="relative grid size-full place-items-center rounded-full bg-brand text-accent-ink shadow-xl shadow-accent/30 transition group-hover:brightness-110 group-active:scale-95">
        <span className="flex flex-col items-center gap-1">
          <PlayIcon className="ml-1.5 text-5xl" />
          <span className="font-display text-xl font-bold">{t('start.begin')}</span>
        </span>
      </span>
    </button>
  );
}
