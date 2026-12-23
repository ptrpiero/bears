import type { ReactNode, Ref } from 'react';
import { useI18n } from '../../i18n';
import Waveform from './Waveform';

/**
 * The big round button that plays the question, inside its halo: found without looking. The caller's `className` sets the
 * halo's size (`--play`) for each kind of screen and the button follows. While the question sounds it shows the waveform.
 */
export default function PlayStage({ label, icon, playing, onClick, buttonRef, shortcut, className }: {
  label: string;
  icon: ReactNode;
  playing: boolean;
  onClick: () => void;
  buttonRef?: Ref<HTMLButtonElement>;
  /** The key that does the same (`aria-keyshortcuts`). */
  shortcut?: string;
  className: string;
}) {
  const { t } = useI18n();
  return (
    <div className={`relative grid size-(--play) shrink-0 place-items-center ${className}`}>
      <span aria-hidden="true" className="absolute inset-0 rounded-full bg-accent-soft" />
      {playing && <span aria-hidden="true" className="absolute inset-[15%] rounded-full bg-accent/25 opacity-0 motion-safe:animate-ring" />}
      <button
        ref={buttonRef}
        type="button"
        onClick={onClick}
        aria-keyshortcuts={shortcut}
        aria-label={playing ? t('exercise.playing', { label }) : label}
        className="relative grid size-[70%] place-items-center rounded-full bg-brand text-[length:calc(var(--play)*0.27)] text-accent-ink shadow-main transition hover:brightness-105 active:scale-95"
      >
        {playing ? <Waveform /> : icon}
      </button>
    </div>
  );
}
