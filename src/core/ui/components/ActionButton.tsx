import type { ReactNode } from 'react';
import { useI18n } from '../../i18n';
import { firstClick } from './firstClick';
import { buttonClass } from './styles';

/** A secondary action after an answer: an icon and a few words, filled softly while its sound plays. */
export default function ActionButton({ icon, playing = false, disabled = false, label, shortcut, onClick, children }: {
  icon: ReactNode;
  playing?: boolean;
  disabled?: boolean;
  /** The accessible name, when it says more than the visible text (which it must contain). */
  label?: string;
  /** The key that does the same (`aria-keyshortcuts`). */
  shortcut?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={firstClick(onClick)}
      disabled={disabled}
      aria-keyshortcuts={shortcut}
      aria-label={label && playing ? t('exercise.playing', { label }) : label}
      className={`${buttonClass} w-full short-landscape:min-h-11 short-landscape:px-2 short-landscape:max-[40rem]:px-1 short-landscape:max-[40rem]:text-[0.8125rem] ${playing ? 'border-transparent! bg-accent-soft! text-accent-text!' : ''}`}
    >
      <span className="shrink-0 text-[1.375rem] short-landscape:text-lg short-landscape:max-[40rem]:hidden">{icon}</span>
      <span>{children}</span>
      {playing && !label && <span className="sr-only">{t('exercise.playing', { label: '' }).trim()}</span>}
    </button>
  );
}
