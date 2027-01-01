import { memo, useMemo } from 'react';
import { ArrowDown, ArrowLeftRight, ArrowUp, ChevronRight } from 'lucide-react';
import type { TransactionLog } from '../bank.types';
import { parseTransactionLog } from './playerPalette';

interface RecentTransactionsProps {
  logs: TransactionLog[];
  onOpenHistory: () => void;
}

export const RecentTransactions = memo(({ logs, onOpenHistory }: RecentTransactionsProps) => {
  const recent = useMemo(() => logs.slice(0, 3).map(parseTransactionLog), [logs]);

  return (
    <section aria-label="Últimas movimentações" className="mt-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-[14.5px] font-bold tracking-[-0.01em] text-[var(--text-main)]">
          Últimas movimentações
        </h2>
        <button
          type="button"
          onClick={onOpenHistory}
          className="inline-flex items-center gap-0.5 rounded-lg px-1.5 py-1 text-[12px] font-semibold text-[var(--pos)] transition-colors active:scale-[0.98] hover:bg-[var(--pos-bg)]"
        >
          <span>Ver todas{logs.length > 0 ? ` (${logs.length})` : ''}</span>
          <ChevronRight className="h-3.5 w-3.5" strokeWidth={2.3} aria-hidden="true" />
        </button>
      </div>

      <div className="rounded-[15px] border border-[var(--border)] bg-[var(--bg-surface)] px-3">
        {recent.length === 0 ? (
          <p className="py-4 text-center text-[12.5px] text-[var(--text-soft)]">
            Nenhuma movimentação registrada ainda.
          </p>
        ) : (
          recent.map((tx, index) => (
            <div
              key={tx.id}
              className={`flex h-[39px] items-center gap-2 text-[12px] ${index < recent.length - 1 ? 'border-b border-[var(--border-soft)]' : ''}`}
            >
              <span
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-[7px] ${
                  tx.kind === 'in'
                    ? 'bg-[var(--pos-bg)] text-[var(--pos)]'
                    : tx.kind === 'out'
                      ? 'bg-[var(--neg-bg)] text-[var(--neg)]'
                      : 'bg-[var(--transfer-bg)] text-[var(--transfer-fg)]'
                }`}
                aria-hidden="true"
              >
                {tx.kind === 'in' ? (
                  <ArrowDown className="h-3.5 w-3.5" strokeWidth={2.3} />
                ) : tx.kind === 'out' ? (
                  <ArrowUp className="h-3.5 w-3.5" strokeWidth={2.3} />
                ) : (
                  <ArrowLeftRight className="h-3.5 w-3.5" strokeWidth={2.2} />
                )}
              </span>
              <span className="min-w-0 flex-1 truncate font-medium text-[var(--text-main)]">{tx.summary}</span>
              <span className="shrink-0 text-[10.5px] tabular-nums text-[var(--text-soft)]">{tx.timeText}</span>
              {tx.valueText && (
                <span
                  className={`shrink-0 font-bold tabular-nums ${
                    tx.kind === 'in' ? 'text-[var(--pos)]' : tx.kind === 'out' ? 'text-[var(--neg)]' : 'text-[var(--text-main)]'
                  }`}
                >
                  {tx.valueText}
                </span>
              )}
            </div>
          ))
        )}
      </div>
    </section>
  );
});

RecentTransactions.displayName = 'RecentTransactions';
