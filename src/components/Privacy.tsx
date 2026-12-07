import { useEffect, useId, useRef } from 'react';
import { useI18n } from '../i18n';
import { CrossIcon } from './icons';

/** Points of the privacy notice, in reading order (keys `privacy.<id>` in translations.ts). */
const POINTS = ['none', 'storage', 'mic', 'hosting', 'analytics'] as const;

/** Public repository of the app: the notice's last point, so readers know where it comes from. */
export const SOURCE_URL = 'https://github.com/ptrpiero/bears';

/**
 * Short privacy notice, opened from Settings above it. Legal text is the one accepted exception to the
 * "no didactic descriptions" rule.
 */
export default function Privacy({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-sm overflow-y-auto overscroll-contain rounded-3xl bg-bg p-0 text-ink open:motion-safe:animate-sheet"
    >
      <div className="flex items-center justify-between gap-2 py-2 pr-2 pl-5">
        <h2 id={titleId} className="font-display text-xl font-bold">
          {t('privacy.title')}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="grid size-12 shrink-0 place-items-center rounded-full text-xl text-muted hover:bg-surface-2 hover:text-ink"
          aria-label={t('privacy.close')}
        >
          <CrossIcon />
        </button>
      </div>
      <ul className="list-disc space-y-2 pr-5 pb-5 pl-9 text-sm text-pretty marker:text-muted">
        {POINTS.map((id) => (
          <li key={id}>{t(`privacy.${id}`, { reset: t('stats.reset') })}</li>
        ))}
        <li>
          {t('privacy.source')}{' '}
          <a
            href={SOURCE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold [overflow-wrap:anywhere] text-accent-text underline underline-offset-2"
          >
            {SOURCE_URL.replace('https://', '')}
          </a>
        </li>
      </ul>
    </dialog>
  );
}
