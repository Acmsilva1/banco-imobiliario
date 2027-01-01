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
        <h2 className="text-[14.5px] font-bold tracking-[-0.01em] text-[#17231e]">
          Últimas movimentações
        </h2>
        <button
          type="button"
          onClick={onOpenHistory}
          className="inline-flex items-center gap-0.5 rounded-lg px-1.5 py-1 text-[12px] font-semibold text-[#176348] transition-colors active:scale-[0.98] hover:bg-[#e5efe8]"
        >
          <span>Ver todas{logs.length > 0 ? ` (${logs.length})` : ''}</span>
          <ChevronRight className="h-3.5 w-3.5" strokeWidth={2.3} aria-hidden="true" />
        </button>
      </div>

      <div className="rounded-[15px] border border-[#e3e4d9] bg-white px-3">
        {recent.length === 0 ? (
          <p className="py-4 text-center text-[12.5px] text-[#6d7870]">
            Nenhuma movimentação registrada ainda.
          </p>
        ) : (
          recent.map((tx, index) => (
            <div
              key={tx.id}
              className={`flex h-[39px] items-center gap-2 text-[12px] ${index < recent.length - 1 ? 'border-b border-[#efefe8]' : ''}`}
            >
              <span
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-[7px] ${
                  tx.kind === 'in'
                    ? 'bg-[#e3f2e8] text-[#147348]'
                    : tx.kind === 'out'
                      ? 'bg-[#f8e7e2] text-[#b64b3d]'
                      : 'bg-[#eeeade] text-[#526258]'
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
              <span className="min-w-0 flex-1 truncate font-medium text-[#17231e]">{tx.summary}</span>
              <span className="shrink-0 text-[10.5px] tabular-nums text-[#6f786f]">{tx.timeText}</span>
              {tx.valueText && (
                <span
                  className={`shrink-0 font-bold tabular-nums ${
                    tx.kind === 'in' ? 'text-[#147348]' : tx.kind === 'out' ? 'text-[#b64b3d]' : 'text-[#17231e]'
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
