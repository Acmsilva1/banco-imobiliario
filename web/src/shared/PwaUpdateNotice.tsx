import { useEffect, useSyncExternalStore } from 'react';
import { RefreshCw, X } from 'lucide-react';

const clientBuild = import.meta.env.VITE_APP_BUILD_ID || 'dev';
export const appVersion = import.meta.env.VITE_APP_VERSION || 'dev';

type UpdateState = {
  available: boolean;
  checking: boolean;
  applying: boolean;
  dismissed: boolean;
  message: string;
};

let state: UpdateState = { available: false, checking: false, applying: false, dismissed: false, message: '' };
const listeners = new Set<() => void>();
let registration: ServiceWorkerRegistration | null = null;
let registrationPromise: Promise<ServiceWorkerRegistration | null> | null = null;
let lastCheck = 0;
let applyTimer: number | undefined;
let reloading = false;

const setState = (patch: Partial<UpdateState>) => {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const getSnapshot = () => state;

const reloadOnce = () => {
  if (reloading) return;
  reloading = true;
  window.clearTimeout(applyTimer);
  window.location.reload();
};

const watched = new WeakSet<ServiceWorkerRegistration>();
const watchRegistration = (reg: ServiceWorkerRegistration) => {
  registration = reg;
  if (reg.waiting && navigator.serviceWorker.controller) setState({ available: true });
  if (watched.has(reg)) return;
  watched.add(reg);
  reg.addEventListener('updatefound', () => {
    const installing = reg.installing;
    installing?.addEventListener('statechange', () => {
      if (installing.state === 'installed' && navigator.serviceWorker.controller) setState({ available: true });
    });
  });
};

const ensureRegistration = async (): Promise<ServiceWorkerRegistration | null> => {
  if (!('serviceWorker' in navigator)) return null;
  if (registration) return registration;
  if (!registrationPromise) {
    registrationPromise = navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
      .then((reg) => { watchRegistration(reg); return reg; })
      .catch((error: unknown) => { registrationPromise = null; throw error; });
  }
  return registrationPromise;
};

const waitForInstallation = async (reg: ServiceWorkerRegistration): Promise<void> => {
  const worker = reg.installing;
  if (!worker) return;
  await new Promise<void>((resolve) => {
    const done = () => {
      window.clearTimeout(timer);
      worker.removeEventListener('statechange', changed);
      resolve();
    };
    const changed = () => {
      if (['installed', 'activating', 'activated', 'redundant'].includes(worker.state)) done();
    };
    const timer = window.setTimeout(done, 8000);
    worker.addEventListener('statechange', changed);
    changed();
  });
};

const applyUpdate = () => {
  if (state.applying) return;
  setState({ applying: true, message: 'Nova versão pronta! Atualizando...' });
  const waiting = registration?.waiting;
  if (waiting) {
    applyTimer = window.setTimeout(reloadOnce, 4000);
    waiting.postMessage({ type: 'SKIP_WAITING' });
  } else {
    reloadOnce();
  }
};

const checkUpdate = async (manual = false): Promise<void> => {
  if (state.checking || state.applying) return;
  lastCheck = Date.now();
  setState(manual ? { checking: true, message: 'Verificando...' } : { checking: true });
  try {
    const reg = await ensureRegistration();
    await reg?.update();
    if (reg) await waitForInstallation(reg);

    const response = await fetch('/healthz', { cache: 'no-store' });
    if (!response.ok) throw new Error('Não foi possível verificar a versão');
    const health = await response.json() as { build?: string };
    const remoteNewer = Boolean(
      health.build && health.build !== 'dev' && health.build !== 'local' &&
      clientBuild !== 'local' && clientBuild !== 'dev' && health.build !== clientBuild
    );

    const available = Boolean(reg?.waiting) || remoteNewer || state.available;
    setState({ checking: false, available });
    if (available) {
      if (manual) {
        setState({ dismissed: false });
        applyUpdate();
      }
    } else if (manual) {
      setState({ message: 'Já está na versão mais recente (v' + appVersion + ')' });
    }
  } catch {
    const waiting = Boolean(registration?.waiting);
    setState({
      checking: false,
      available: state.available || waiting,
      ...(manual ? {
        message: waiting
          ? 'Nova versão disponível.'
          : 'Não foi possível verificar a atualização. Confira sua conexão e tente novamente.'
      } : {})
    });
  }
};

const throttledCheck = () => {
  if (document.visibilityState !== 'visible') return;
  if (Date.now() - lastCheck < 60_000) return;
  void checkUpdate(false);
};

export const usePwaUpdates = () => useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

export const PwaUpdateNotice = () => {
  const updates = usePwaUpdates();

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    let hadController = Boolean(navigator.serviceWorker.controller);
    const onControllerChange = () => {
      if (!hadController && !state.applying) {
        hadController = true;
        return;
      }
      reloadOnce();
    };

    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    void checkUpdate(false);
    document.addEventListener('visibilitychange', throttledCheck);
    window.addEventListener('focus', throttledCheck);
    const interval = window.setInterval(throttledCheck, 5 * 60 * 1000);

    return () => {
      document.removeEventListener('visibilitychange', throttledCheck);
      window.removeEventListener('focus', throttledCheck);
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (!updates.message || updates.checking || updates.applying) return;
    const timer = window.setTimeout(() => setState({ message: '' }), 5000);
    return () => window.clearTimeout(timer);
  }, [updates.message, updates.checking, updates.applying]);

  if (!updates.available || updates.dismissed) return null;

  return (
    <aside className="pwa-update-banner" role="status" aria-live="polite">
      <div className="pwa-update-copy">
        <strong>Nova versão disponível</strong>
        <span>Atualize para usar a versão mais recente do app.</span>
      </div>
      <button type="button" className="pwa-update-action" onClick={applyUpdate} disabled={updates.applying}>
        <RefreshCw aria-hidden="true" className="h-4 w-4" />
        Atualizar agora
      </button>
      <button type="button" className="pwa-update-dismiss" onClick={() => setState({ dismissed: true })} aria-label="Atualizar depois">
        <X aria-hidden="true" className="h-4 w-4" />
      </button>
    </aside>
  );
};

export const LobbyVersionUpdate = () => {
  const updates = usePwaUpdates();
  return (
    <div className="lobby-version">
      <span className="lobby-version__number">v{appVersion}</span>
      {updates.available ? (
        <button
          type="button"
          className="lobby-version__button lobby-version__button--ready"
          onClick={applyUpdate}
          disabled={updates.applying}
        >
          <RefreshCw aria-hidden="true" className={updates.applying ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
          Atualizar para nova versão
        </button>
      ) : (
        <button
          type="button"
          className="lobby-version__button"
          onClick={() => void checkUpdate(true)}
          disabled={updates.checking || updates.applying}
        >
          <RefreshCw aria-hidden="true" className={updates.checking ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
          {updates.checking ? 'Verificando...' : 'Verificar atualização'}
        </button>
      )}
      {updates.message && !updates.checking && <p className="lobby-version__message" role="status" aria-live="polite">{updates.message}</p>}
    </div>
  );
};
