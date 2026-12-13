import { useEffect, useRef, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';

const clientBuild = import.meta.env.VITE_APP_BUILD_ID || 'dev';

export const PwaUpdateNotice = () => {
  const [visible, setVisible] = useState(false);
  const waitingWorker = useRef<ServiceWorker | null>(null);
  const reloading = useRef(false);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    let registration: ServiceWorkerRegistration | null = null;

    const showWaitingWorker = (worker: ServiceWorker) => {
      waitingWorker.current = worker;
      setVisible(true);
    };

    const watchForUpdates = (currentRegistration: ServiceWorkerRegistration) => {
      if (currentRegistration.waiting) {
        showWaitingWorker(currentRegistration.waiting);
        return;
      }
      currentRegistration.addEventListener('updatefound', () => {
        const installing = currentRegistration.installing;
        installing?.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            showWaitingWorker(installing);
          }
        });
      });
    };

    const onControllerChange = () => {
      if (reloading.current) return;
      reloading.current = true;
      window.location.reload();
    };

    const checkRemoteBuild = async () => {
      try {
        const response = await fetch('/healthz', { cache: 'no-store' });
        if (!response.ok) return;
        const health = await response.json() as { build?: string };
        if (health.build && health.build !== 'dev' && health.build !== 'local' && health.build !== clientBuild) {
          setVisible(true);
        }
      } catch {
        // A atualização pode ser conferida novamente quando a conexão voltar.
      }
    };

    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    void navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then((currentRegistration) => {
      registration = currentRegistration;
      watchForUpdates(currentRegistration);
    }).catch(() => undefined);

    const checkForUpdate = () => {
      if (document.visibilityState === 'visible') {
        void registration?.update();
        void checkRemoteBuild();
      }
    };
    document.addEventListener('visibilitychange', checkForUpdate);
    const interval = window.setInterval(checkForUpdate, 5 * 60 * 1000);
    void checkRemoteBuild();

    return () => {
      document.removeEventListener('visibilitychange', checkForUpdate);
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      window.clearInterval(interval);
    };
  }, []);

  if (!visible) return null;

  const updateNow = () => {
    if (waitingWorker.current) {
      waitingWorker.current.postMessage({ type: 'SKIP_WAITING' });
      return;
    }
    window.location.reload();
  };

  return (
    <aside className="pwa-update-banner" role="status" aria-live="polite">
      <div className="pwa-update-copy">
        <strong>Nova versão disponível</strong>
        <span>Atualize para usar a versão mais recente do app.</span>
      </div>
      <button type="button" className="pwa-update-action" onClick={updateNow}>
        <RefreshCw aria-hidden="true" className="h-4 w-4" />
        Atualizar agora
      </button>
      <button type="button" className="pwa-update-dismiss" onClick={() => setVisible(false)} aria-label="Atualizar depois">
        <X aria-hidden="true" className="h-4 w-4" />
      </button>
    </aside>
  );
};
