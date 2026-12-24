import type { ReactNode } from 'react';
import { useI18n } from '../../i18n';
import Modal from './Modal';

/**
 * The one sheet behind the setup chip of a Start screen: everything that decides what will be asked, each choice applied
 * at once. It stays open, as one choice often leads to another, until it is closed. On opening, the choices made
 * are scrolled into view: the first one always, with as many of the next as fit.
 */
export default function SetupSheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <Modal
      open={open}
      variant="sheet"
      title={t('functional.exercise')}
      closeLabel={t('common.close')}
      onClose={onClose}
      onOpen={(dialog) => {
        const chosen = dialog.querySelectorAll('section input:checked');
        for (const input of [...chosen].reverse()) input.closest('label')?.scrollIntoView({ block: 'nearest' });
      }}
    >
      <div className="flex flex-col gap-4 px-4 pt-1 pb-5">{children}</div>
    </Modal>
  );
}
