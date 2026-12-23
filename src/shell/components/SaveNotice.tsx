import { useI18n } from '../../core/i18n';
import { CrossIcon } from '../../core/ui/components/icons';

/** Discreet note shown once per session when settings or progress cannot be saved on the device. */
export default function SaveNotice({ onDismiss }: { onDismiss: () => void }) {
  const { t } = useI18n();
  return (
    <div
      role="status"
      className="mb-2 flex items-center gap-2 rounded-button border border-line bg-surface-2 py-1 pr-1 pl-4 text-sm text-ink motion-safe:animate-rise"
    >
      <p className="flex-1">{t('app.saveFailed')}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={t('common.close')}
        className="inline-flex size-10 shrink-0 items-center justify-center rounded-chip text-muted hover:bg-surface hover:text-ink"
      >
        <CrossIcon />
      </button>
    </div>
  );
}
