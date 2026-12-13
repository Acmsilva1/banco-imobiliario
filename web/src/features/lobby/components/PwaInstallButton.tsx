import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const isAppInstalled = () => {
  const standalone = window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return standalone || iosStandalone;
};

const getInstallInstructions = () => {
  const isAppleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isAppleMobile) return 'No Safari, toque em Compartilhar e escolha “Adicionar à Tela de Início”.';
  if (/Android/i.test(navigator.userAgent)) return 'Abra o menu do navegador e toque em “Instalar app” ou “Adicionar à tela inicial”.';
  return 'No Chrome ou Edge, abra o menu do navegador e escolha “Instalar Banco Imobiliário”.';
};

export const PwaInstallButton = () => {
  const [installed, setInstalled] = useState(false);
  const [instructionsOpen, setInstructionsOpen] = useState(false);
  const [instructions, setInstructions] = useState('');
  const [nativePromptAvailable, setNativePromptAvailable] = useState(false);
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);

  useEffect(() => {
    setInstalled(isAppInstalled());
    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      const installEvent = event as InstallPromptEvent;
      setPromptEvent(installEvent);
      setNativePromptAvailable(true);
    };
    const onAppInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
      setNativePromptAvailable(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  if (installed) return null;

  const handleInstall = async () => {
    if (!promptEvent) {
      setInstructions(getInstallInstructions());
      setInstructionsOpen(true);
      return;
    }

    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    setPromptEvent(null);
    setNativePromptAvailable(false);
    if (choice.outcome === 'accepted') setInstalled(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleInstall()}
        className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-amber-100 shadow-md backdrop-blur-sm transition-all hover:border-amber-300/50 hover:bg-amber-500/20 hover:text-white sm:rounded-2xl sm:px-4 sm:py-2.5 sm:text-xs md:px-4 md:py-2"
        aria-label={nativePromptAvailable ? 'Instalar o app' : 'Ver como instalar o app'}
      >
        <Download aria-hidden="true" className="h-4 w-4" />
        Instalar app
      </button>

      {instructionsOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4" onClick={() => setInstructionsOpen(false)}>
          <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-sm" aria-hidden="true" />
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-title"
            className="relative w-full max-w-sm rounded-2xl border border-blue-500/30 bg-slate-900 p-5 shadow-2xl sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setInstructionsOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
              aria-label="Fechar instruções"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-blue-400/25 bg-blue-500/10 text-blue-300">
              <Download aria-hidden="true" className="h-5 w-5" />
            </div>
            <h2 id="pwa-install-title" className="pr-8 text-lg font-black text-white">Instalar Banco Imobiliário</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">{instructions}</p>
            <p className="mt-3 text-xs leading-relaxed text-slate-500">Depois de instalado, o app abre em uma janela própria pela tela inicial ou pelo menu de aplicativos.</p>
            <button
              type="button"
              onClick={() => setInstructionsOpen(false)}
              className="mt-5 w-full rounded-xl border border-slate-700 bg-slate-950 py-3 text-xs font-black uppercase tracking-widest text-slate-200 transition hover:border-blue-500/40 hover:text-white"
            >
              Entendi
            </button>
          </section>
        </div>
      )}
    </>
  );
};
