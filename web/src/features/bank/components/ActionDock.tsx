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
        className="fixed inset-x-0 bottom-0 z-20 rounded-t-[24px] border-t border-[var(--border)] bg-[var(--bg-surface)] px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-4 [box-shadow:var(--dock-shadow)] md:static md:mt-4 md:rounded-[18px] md:border md:shadow-none"
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13.5px] font-bold text-[var(--text-main)]">Modo somente consulta</p>
            <p className="text-[12px] text-[var(--text-muted)]">
              Você acompanha saldos e movimentações em tempo real.
            </p>
          </div>
          {bankAvailable && (
            <button
              type="button"
              onClick={onClaimBank}
              className="shrink-0 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-[12.5px] font-semibold text-[var(--accent-fg)] transition-colors active:scale-[0.98] hover:bg-[var(--accent-hover)]"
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
      className="fixed inset-x-0 bottom-0 z-20 rounded-t-[24px] border-t border-[var(--border)] bg-[var(--bg-surface)] px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3.5 [box-shadow:var(--dock-shadow)] md:static md:mt-4 md:rounded-[18px] md:border md:px-5 md:pb-5 md:pt-4 md:shadow-none"
    >
      <div className="mx-auto max-w-5xl">
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-[14.5px] font-bold tracking-[-0.01em] text-[var(--text-main)]">
            O que vamos fazer?
          </h2>
          <span className="text-[11.5px] text-[var(--text-soft)]">Escolha a ação primeiro</span>
        </div>

        <div className="grid grid-cols-4 gap-2">
          <button
            type="button"
            disabled={!hasPlayers}
            onClick={() => onSelectSheet({ type: 'BANK_MANUAL', action: 'PAY' })}
            className="flex h-[90px] flex-col items-center justify-center gap-2 rounded-[14px] bg-[var(--bg-subtle)] px-1 text-center text-[11.5px] font-bold leading-tight text-[var(--text-main)] transition-transform active:scale-[0.97] hover:bg-[var(--bg-subtle-hover)] disabled:opacity-45 sm:h-[88px] sm:text-[12.5px]"
          >
            <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[var(--bg-surface)] text-[var(--neg)]">
              <ArrowUp className="h-[18px] w-[18px]" strokeWidth={2.1} aria-hidden="true" />
            </span>
            <span>Pagar ao<br />banco</span>
          </button>

          <button
            type="button"
            disabled={!hasPlayers}
            onClick={() => onSelectSheet({ type: 'BANK_MANUAL', action: 'RECEIVE' })}
            className="flex h-[90px] flex-col items-center justify-center gap-2 rounded-[14px] bg-[var(--bg-subtle)] px-1 text-center text-[11.5px] font-bold leading-tight text-[var(--text-main)] transition-transform active:scale-[0.97] hover:bg-[var(--bg-subtle-hover)] disabled:opacity-45 sm:h-[88px] sm:text-[12.5px]"
          >
            <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[var(--bg-surface)] text-[var(--pos)]">
              <ArrowDown className="h-[18px] w-[18px]" strokeWidth={2.1} aria-hidden="true" />
            </span>
            <span>Receber do<br />banco</span>
          </button>

          <button
            type="button"
            disabled={!hasPlayers}
            onClick={() => onSelectSheet({ type: 'TRANSFER' })}
            className="flex h-[90px] flex-col items-center justify-center gap-2 rounded-[14px] bg-[var(--accent)] px-1 text-center text-[11.5px] font-bold leading-tight text-[var(--accent-fg)] transition-transform active:scale-[0.97] hover:bg-[var(--accent-hover)] disabled:opacity-45 sm:h-[88px] sm:text-[12.5px]"
          >
            <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[var(--accent-icon-bg)] text-white">
              <ArrowLeftRight className="h-[18px] w-[18px]" strokeWidth={2.1} aria-hidden="true" />
            </span>
            <span>Transferir<br />saldo</span>
          </button>

          <button
            type="button"
            disabled={!hasPlayers}
            onClick={() => onSelectSheet({ type: 'ASSETS' })}
            className="flex h-[90px] flex-col items-center justify-center gap-2 rounded-[14px] bg-[var(--bg-subtle)] px-1 text-center text-[11.5px] font-bold leading-tight text-[var(--text-main)] transition-transform active:scale-[0.97] hover:bg-[var(--bg-subtle-hover)] disabled:opacity-45 sm:h-[88px] sm:text-[12.5px]"
          >
            <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[var(--bg-surface)] text-[var(--asset-fg)]">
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
            className="flex h-[58px] flex-col items-center justify-center gap-0.5 rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] text-[12px] font-semibold text-[var(--text-main)] transition-transform active:scale-[0.97] hover:bg-[var(--bg-subtle)] disabled:opacity-45"
          >
            <span>Salário</span>
            <span className="text-[11px] font-bold tabular-nums text-[var(--pos)]">+R$ 2.000</span>
          </button>

          <button
            type="button"
            disabled={!hasPlayers}
            onClick={() => onSelectSheet({ type: 'FIXED', label: 'Imposto de Renda', subtitle: 'Pagamento obrigatório', amount: -2000 })}
            className="flex h-[58px] flex-col items-center justify-center gap-0.5 rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] text-[12px] font-semibold text-[var(--text-main)] transition-transform active:scale-[0.97] hover:bg-[var(--bg-subtle)] disabled:opacity-45"
          >
            <span>Imposto</span>
            <span className="text-[11px] font-bold tabular-nums text-[var(--neg)]">−R$ 2.000</span>
          </button>

          <button
            type="button"
            disabled={!hasPlayers}
            onClick={() => onSelectSheet({ type: 'FIXED', label: 'Restituição IR', subtitle: 'Crédito do banco', amount: 2000 })}
            className="flex h-[58px] flex-col items-center justify-center gap-0.5 rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] text-[12px] font-semibold text-[var(--text-main)] transition-transform active:scale-[0.97] hover:bg-[var(--bg-subtle)] disabled:opacity-45"
          >
            <span>Restituição</span>
            <span className="text-[11px] font-bold tabular-nums text-[var(--pos)]">+R$ 2.000</span>
          </button>

          <button
            type="button"
            disabled={!hasPlayers}
            onClick={() => onSelectSheet({ type: 'FIXED', label: 'Prisão', subtitle: 'Taxa de saída', amount: -500 })}
            className="flex h-[58px] flex-col items-center justify-center gap-0.5 rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] text-[12px] font-semibold text-[var(--text-main)] transition-transform active:scale-[0.97] hover:bg-[var(--bg-subtle)] disabled:opacity-45"
          >
            <span>Prisão</span>
            <span className="text-[11px] font-bold tabular-nums text-[var(--neg)]">−R$ 500</span>
          </button>
        </div>
      </div>
    </section>
  );
});

ActionDock.displayName = 'ActionDock';
