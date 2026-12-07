import { useRegisterSW } from 'virtual:pwa-register/react';
import { useI18n } from '../i18n';
import { CrossIcon } from './icons';

/** Checks for a new version when the app comes back to the foreground (an installed app may stay open for days). */
function checkOnForeground(_url: string, registration: ServiceWorkerRegistration | undefined): void {
  if (!registration) return;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') registration.update().catch(() => {});
  });
}

/**
 * Registers the service worker and, once a new version is installed and waiting, offers to reload.
 * The new version takes over only on that tap, so a running exercise is never interrupted; while
 * `hidden` (during an exercise) the notice waits.
 */
export default function UpdateNotice({ hidden }: { hidden: boolean }) {
  const { t } = useI18n();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({ onRegisteredSW: checkOnForeground });
  if (!needRefresh || hidden) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[max(env(safe-area-inset-bottom),1rem)] z-40 flex justify-center px-4">
      <div
        role="status"
        className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-line bg-surface py-1.5 pr-1.5 pl-4 shadow-lg motion-safe:animate-rise"
      >
        <p className="font-medium">{t('update.available')}</p>
        <button
          type="button"
          onClick={() => void updateServiceWorker(true)}
          className="min-h-11 rounded-xl bg-accent px-4 font-semibold text-accent-ink hover:bg-accent-hover"
        >
          {t('update.reload')}
        </button>
        <button
          type="button"
          onClick={() => setNeedRefresh(false)}
          aria-label={t('common.close')}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-muted hover:bg-surface-2 hover:text-ink"
        >
          <CrossIcon />
        </button>
      </div>
    </div>
  );
}
