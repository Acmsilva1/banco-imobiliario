import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';

export const appVersion = import.meta.env.VITE_APP_VERSION || 'dev';

export const PwaUpdateNotice = () => {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [updating, setUpdating] = useState(false);
  const reloadAfterControllerChange = useRef(false);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    let registration: ServiceWorkerRegistration | null = null;
    let installingWorker: ServiceWorker | null = null;
    let updateCheck: ReturnType<typeof setInterval> | null = null;
    let cancelled = false;
    let lastUpdateCheck = 0;

    const revealWaitingWorker = () => {
      if (registration?.waiting && navigator.serviceWorker.controller) {
        setUpdateAvailable(true);
      }
    };

    const watchInstallingWorker = () => {
      installingWorker?.removeEventListener('statechange', revealWaitingWorker);
      installingWorker = registration?.installing ?? null;
      installingWorker?.addEventListener('statechange', revealWaitingWorker);
    };

    const reloadAfterUpdate = () => {
      if (!reloadAfterControllerChange.current) return;
      reloadAfterControllerChange.current = false;
      window.location.reload();
    };

    const checkForUpdates = () => {
      if (!registration || document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (lastUpdateCheck && now >= lastUpdateCheck && now - lastUpdateCheck < 60_000) return;
      lastUpdateCheck = now;
      revealWaitingWorker();
      void registration.update().then(revealWaitingWorker).catch(() => undefined);
    };

    const checkOnVisibilityChange = () => {
      if (document.visibilityState === 'visible') checkForUpdates();
    };

    navigator.serviceWorker.addEventListener('controllerchange', reloadAfterUpdate);
    document.addEventListener('visibilitychange', checkOnVisibilityChange);
    window.addEventListener('focus', checkForUpdates);

    void navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then(current => {
      if (cancelled) return;
      registration = current;
      registration.addEventListener('updatefound', watchInstallingWorker);
      watchInstallingWorker();
      revealWaitingWorker();
      checkForUpdates();
      updateCheck = setInterval(checkForUpdates, 5 * 60 * 1000);
    }).catch(() => undefined);

    return () => {
      cancelled = true;
      if (updateCheck) clearInterval(updateCheck);
      document.removeEventListener('visibilitychange', checkOnVisibilityChange);
      window.removeEventListener('focus', checkForUpdates);
      navigator.serviceWorker.removeEventListener('controllerchange', reloadAfterUpdate);
      registration?.removeEventListener('updatefound', watchInstallingWorker);
      installingWorker?.removeEventListener('statechange', revealWaitingWorker);
    };
  }, []);

  if (!updateAvailable) return null;

  const applyUpdate = () => {
    const waitingWorker = navigator.serviceWorker.controller
      ? navigator.serviceWorker.getRegistration().then(reg => reg?.waiting ?? null)
      : Promise.resolve(null);

    setUpdating(true);
    void waitingWorker.then(worker => {
      if (!worker) {
        setUpdateAvailable(false);
        setUpdating(false);
        return;
      }
      reloadAfterControllerChange.current = true;
      worker.postMessage({ type: 'SKIP_WAITING' });
    }).catch(() => setUpdating(false));
  };

  return (
    <section
      className="pwa-update-banner"
      role="status"
      aria-live="polite"
      aria-label="Atualização do aplicativo disponível"
    >
      <p className="pwa-update-copy">
        <strong>Nova versão disponível</strong>
        <span>Atualize para receber as melhorias e novos recursos.</span>
      </p>
      <button type="button" className="pwa-update-action" onClick={applyUpdate} disabled={updating}>
        <RefreshCw aria-hidden="true" className={updating ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
        {updating ? 'Atualizando…' : 'Atualizar agora'}
      </button>
    </section>
  );
};

export const LobbyVersionUpdate = () => (
  <div className="lobby-version">
    <span className="lobby-version__number">v{appVersion}</span>
  </div>
);
