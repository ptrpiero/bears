import { useRegisterSW } from 'virtual:pwa-register/react';
import { useI18n } from '../../core/i18n';
import { CrossIcon } from '../../core/ui/components/icons';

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
 * `hidden` (during an exercise) the notice waits. `aboveBar` lifts it over the home tab bar (bottom
 * of the screen: the floating bar's inset and height, 5.5 rem on a phone, 3.75 rem in short landscape).
 */
export default function UpdateNotice({ hidden, aboveBar = false }: { hidden: boolean; aboveBar?: boolean }) {
  const { t } = useI18n();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({ onRegisteredSW: checkOnForeground });
  if (!needRefresh || hidden) return null;

  const offset = aboveBar
    ? 'bottom-[calc(max(env(safe-area-inset-bottom),0.75rem)+5.5rem)] short-landscape:bottom-[calc(max(env(safe-area-inset-bottom),0.25rem)+3.75rem)]'
    : 'bottom-[max(env(safe-area-inset-bottom),1rem)]';
  return (
    <div className={`pointer-events-none fixed inset-x-0 ${offset} z-40 flex justify-center px-4`}>
      <div
        role="status"
        className="pointer-events-auto flex items-center gap-2 rounded-button border border-line bg-surface py-1.5 pr-1.5 pl-4 shadow-lg motion-safe:animate-rise"
      >
        <p className="font-bold">{t('update.available')}</p>
        <button
          type="button"
          onClick={() => void updateServiceWorker(true)}
          className="min-h-11 rounded-chip bg-accent px-4 font-bold text-accent-ink hover:bg-accent-hover"
        >
          {t('update.reload')}
        </button>
        <button
          type="button"
          onClick={() => setNeedRefresh(false)}
          aria-label={t('common.close')}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-chip text-muted hover:bg-surface-2 hover:text-ink"
        >
          <CrossIcon />
        </button>
      </div>
    </div>
  );
}
