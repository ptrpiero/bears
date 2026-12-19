import { useI18n } from '../../core/i18n';
import Modal from '../../core/ui/components/Modal';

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

  return (
    <Modal
      open={open}
      variant="dialog"
      title={t('privacy.title')}
      closeLabel={t('privacy.close')}
      onClose={onClose}
      className="max-h-[85dvh] max-w-sm overflow-y-auto overscroll-contain p-0"
    >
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
    </Modal>
  );
}
