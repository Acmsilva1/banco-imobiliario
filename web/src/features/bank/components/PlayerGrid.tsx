import { memo, useMemo } from 'react';
import { Plus } from 'lucide-react';
import type { Player } from '../bank.types';
import { BankruptStamp, isBankrupt } from '../bankruptcy';
import { formatSignedMoney, getInitial, getPlayerTone } from './playerPalette';

interface PlayerGridProps {
  players: Player[];
  onOpenAddPlayer: () => void;
}

export const PlayerGrid = memo(({ players, onOpenAddPlayer }: PlayerGridProps) => {
  const sortedPlayers = useMemo(
    () => [...players].sort((left, right) => right.saldo - left.saldo || left.nickname.localeCompare(right.nickname)),
    [players]
  );

  return (
    <section aria-label="Empresários da partida">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-[14.5px] font-bold tracking-[-0.01em] text-[var(--text-main)]">
          <span>Empresários</span>
          <span className="rounded-full bg-[var(--bg-badge)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
            {players.length}
          </span>
        </h2>
        <button
          type="button"
          onClick={onOpenAddPlayer}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12.5px] font-semibold text-[var(--pos)] transition-colors active:scale-[0.98] hover:bg-[var(--pos-bg)]"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden="true" />
          <span>Adicionar</span>
        </button>
      </div>

      {sortedPlayers.length === 0 ? (
        <div className="rounded-[15px] border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-6 text-center">
          <p className="text-[13px] font-medium text-[var(--text-muted)]">
            Adicione empresários salvos para começar. Cada um entra com R$ 25.000.
          </p>
          <button
            type="button"
            onClick={onOpenAddPlayer}
            className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-[12.5px] font-semibold text-[var(--accent-fg)] active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Adicionar empresário
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 overflow-hidden rounded-[15px] border border-[var(--border)] bg-[var(--bg-surface)] md:grid-cols-3 lg:grid-cols-4">
          {sortedPlayers.map((player) => (
            <div
              key={player.id}
              className={'flex min-w-0 items-center gap-2.5 border-b border-r border-[var(--border-soft)] px-3 py-2.5' + (isBankrupt(player.saldo) ? ' player-bankrupt' : '')}
            >
              <span
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-[10px] text-[12px] font-bold ${getPlayerTone(player.id)}`}
                aria-hidden="true"
                data-bankrupt={isBankrupt(player.saldo) || undefined}
              >
                {getInitial(player.nickname)}
              </span>
              <div className="min-w-0">
                {isBankrupt(player.saldo) ? (
                  <div className="bankrupt-heading">
                    <p className="truncate text-[12px] font-medium leading-tight bankrupt-name" title={player.nickname}>
                      {player.nickname}
                    </p>
                    <BankruptStamp />
                  </div>
                ) : (
                  <p className="truncate text-[12px] font-medium leading-tight text-[var(--text-muted)]">
                    {player.nickname}
                  </p>
                )}
                <p
                  className={`truncate text-[14.5px] font-bold leading-snug tracking-[-0.02em] tabular-nums ${
                    player.saldo < 0 ? 'text-[var(--neg)]' : 'text-[var(--text-main)]'
                  }`}
                >
                  {formatSignedMoney(player.saldo)}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
});

PlayerGrid.displayName = 'PlayerGrid';
