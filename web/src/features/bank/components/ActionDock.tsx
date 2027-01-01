import { memo } from 'react';
import { ArrowDown, ArrowLeftRight, ArrowUp, Home } from 'lucide-react';
import type { GameSheetState } from '../bank.types';

interface ActionDockProps {
  isBanker: boolean;
  bankAvailable: boolean;
  hasPlayers: boolean;
  onSelectSheet: (sheet: GameSheetState) => void;
  onClaimBank: () => void;
}

export const ActionDock = memo(({
  isBanker,
  bankAvailable,
  hasPlayers,
  onSelectSheet,
  onClaimBank
}: ActionDockProps) => {
  if (!isBanker) {
    return (
      <section
        aria-label="Modo consulta"
        className="fixed inset-x-0 bottom-0 z-20 rounded-t-[24px] border-t border-[#e1e2d7] bg-white px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-4 shadow-[0_-6px_22px_rgba(23,35,30,0.06)] md:static md:mt-4 md:rounded-[18px] md:border md:shadow-none"
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13.5px] font-bold text-[#17231e]">Modo somente consulta</p>
            <p className="text-[12px] text-[#59665e]">
              Você acompanha saldos e movimentações em tempo real.
            </p>
          </div>
          {bankAvailable && (
            <button
              type="button"
              onClick={onClaimBank}
              className="shrink-0 rounded-xl bg-[#123f32] px-4 py-2.5 text-[12.5px] font-semibold text-white transition-colors active:scale-[0.98] hover:bg-[#19503f]"
            >
              Assumir banco
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Ações do banco"
      className="fixed inset-x-0 bottom-0 z-20 rounded-t-[24px] border-t border-[#e1e2d7] bg-white px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3.5 shadow-[0_-6px_22px_rgba(23,35,30,0.06)] md:static md:mt-4 md:rounded-[18px] md:border md:px-5 md:pb-5 md:pt-4 md:shadow-none"
    >
      <div className="mx-auto max-w-5xl">
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-[14.5px] font-bold tracking-[-0.01em] text-[#17231e]">
            O que vamos fazer?
          </h2>
          <span className="text-[11.5px] text-[#627067]">Escolha a ação primeiro</span>
        </div>

        <div className="grid grid-cols-4 gap-2">
          <button
            type="button"
            disabled={!hasPlayers}
            onClick={() => onSelectSheet({ type: 'BANK_MANUAL', action: 'PAY' })}
            className="flex h-[90px] flex-col items-center justify-center gap-2 rounded-[14px] bg-[#f0f1e9] px-1 text-center text-[11.5px] font-bold leading-tight text-[#17231e] transition-transform active:scale-[0.97] hover:bg-[#e7e8dd] disabled:opacity-45 sm:h-[88px] sm:text-[12.5px]"
          >
            <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-white text-[#ad493b]">
              <ArrowUp className="h-[18px] w-[18px]" strokeWidth={2.1} aria-hidden="true" />
            </span>
            <span>Pagar ao<br />banco</span>
          </button>

          <button
            type="button"
            disabled={!hasPlayers}
            onClick={() => onSelectSheet({ type: 'BANK_MANUAL', action: 'RECEIVE' })}
            className="flex h-[90px] flex-col items-center justify-center gap-2 rounded-[14px] bg-[#f0f1e9] px-1 text-center text-[11.5px] font-bold leading-tight text-[#17231e] transition-transform active:scale-[0.97] hover:bg-[#e7e8dd] disabled:opacity-45 sm:h-[88px] sm:text-[12.5px]"
          >
            <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-white text-[#147348]">
              <ArrowDown className="h-[18px] w-[18px]" strokeWidth={2.1} aria-hidden="true" />
            </span>
            <span>Receber do<br />banco</span>
          </button>

          <button
            type="button"
            disabled={!hasPlayers}
            onClick={() => onSelectSheet({ type: 'TRANSFER' })}
            className="flex h-[90px] flex-col items-center justify-center gap-2 rounded-[14px] bg-[#123f32] px-1 text-center text-[11.5px] font-bold leading-tight text-white transition-transform active:scale-[0.97] hover:bg-[#19503f] disabled:opacity-45 sm:h-[88px] sm:text-[12.5px]"
          >
            <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[#2b5949] text-white">
              <ArrowLeftRight className="h-[18px] w-[18px]" strokeWidth={2.1} aria-hidden="true" />
            </span>
            <span>Transferir<br />saldo</span>
          </button>

          <button
            type="button"
            disabled={!hasPlayers}
            onClick={() => onSelectSheet({ type: 'ASSETS' })}
            className="flex h-[90px] flex-col items-center justify-center gap-2 rounded-[14px] bg-[#f0f1e9] px-1 text-center text-[11.5px] font-bold leading-tight text-[#17231e] transition-transform active:scale-[0.97] hover:bg-[#e7e8dd] disabled:opacity-45 sm:h-[88px] sm:text-[12.5px]"
          >
            <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-white text-[#3e5790]">
              <Home className="h-[18px] w-[18px]" strokeWidth={2.1} aria-hidden="true" />
            </span>
            <span>Comprar ou<br />vender</span>
          </button>
        </div>

        <div className="mt-2 grid grid-cols-4 gap-2">
          <button
            type="button"
            disabled={!hasPlayers}
            onClick={() => onSelectSheet({ type: 'FIXED', label: 'Salário (Início)', subtitle: 'Passou pelo início', amount: 2000 })}
            className="flex h-[58px] flex-col items-center justify-center gap-0.5 rounded-[12px] border border-[#e5e6dc] bg-white text-[12px] font-semibold text-[#17231e] transition-transform active:scale-[0.97] hover:bg-[#f6f6f0] disabled:opacity-45"
          >
            <span>Salário</span>
            <span className="text-[11px] font-bold tabular-nums text-[#147348]">+R$ 2.000</span>
          </button>

          <button
            type="button"
            disabled={!hasPlayers}
            onClick={() => onSelectSheet({ type: 'FIXED', label: 'Imposto de Renda', subtitle: 'Pagamento obrigatório', amount: -2000 })}
            className="flex h-[58px] flex-col items-center justify-center gap-0.5 rounded-[12px] border border-[#e5e6dc] bg-white text-[12px] font-semibold text-[#17231e] transition-transform active:scale-[0.97] hover:bg-[#f6f6f0] disabled:opacity-45"
          >
            <span>Imposto</span>
            <span className="text-[11px] font-bold tabular-nums text-[#b64b3d]">−R$ 2.000</span>
          </button>

          <button
            type="button"
            disabled={!hasPlayers}
            onClick={() => onSelectSheet({ type: 'FIXED', label: 'Restituição IR', subtitle: 'Crédito do banco', amount: 2000 })}
            className="flex h-[58px] flex-col items-center justify-center gap-0.5 rounded-[12px] border border-[#e5e6dc] bg-white text-[12px] font-semibold text-[#17231e] transition-transform active:scale-[0.97] hover:bg-[#f6f6f0] disabled:opacity-45"
          >
            <span>Restituição</span>
            <span className="text-[11px] font-bold tabular-nums text-[#147348]">+R$ 2.000</span>
          </button>

          <button
            type="button"
            disabled={!hasPlayers}
            onClick={() => onSelectSheet({ type: 'FIXED', label: 'Prisão', subtitle: 'Taxa de saída', amount: -500 })}
            className="flex h-[58px] flex-col items-center justify-center gap-0.5 rounded-[12px] border border-[#e5e6dc] bg-white text-[12px] font-semibold text-[#17231e] transition-transform active:scale-[0.97] hover:bg-[#f6f6f0] disabled:opacity-45"
          >
            <span>Prisão</span>
            <span className="text-[11px] font-bold tabular-nums text-[#b64b3d]">−R$ 500</span>
          </button>
        </div>
      </div>
    </section>
  );
});

ActionDock.displayName = 'ActionDock';
