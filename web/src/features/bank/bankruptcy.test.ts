import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { isBankrupt } from './bankruptcy';
import { PlayerGrid } from './components/PlayerGrid';
import { projectOptimisticState, type PendingOp } from './optimistic';
import type { GameState } from './bank.types';

const state: GameState = {
  players: [
    { id: 'p1', partida_id: 'r1', nickname: 'Ana', avatar: 'briefcase', saldo: 1000, is_admin: false },
    { id: 'p2', partida_id: 'r1', nickname: 'Bruno', avatar: 'coins', saldo: 25000, is_admin: false }
  ],
  logs: []
};

const adjust = (amount: number): PendingOp => ({
  type: 'adjust_balance',
  clientTxId: 'bankruptcy-' + amount,
  roomId: 'r1',
  playerId: 'p1',
  amount,
  label: 'Ajuste',
  createdAt: '2027-01-01T16:00:00.000Z'
});

const render = (current: GameState) =>
  renderToStaticMarkup(createElement(PlayerGrid, { players: current.players, onOpenAddPlayer: () => undefined }));

describe('falência visual', () => {
  it('reconhece somente saldos zerados ou negativos', () => {
    expect(isBankrupt(0)).toBe(true);
    expect(isBankrupt(-100)).toBe(true);
    expect(isBankrupt(0.01)).toBe(false);
    expect(isBankrupt(25000)).toBe(false);
  });

  it('mostra e remove o carimbo conforme o saldo otimista', () => {
    expect(render(state)).not.toContain('FALIDO');

    const bankrupt = projectOptimisticState(state, [adjust(-1000)]);
    const markup = render(bankrupt);
    expect(markup).toContain('FALIDO');
    expect(markup.match(/class="bankrupt-stamp"/g)).toHaveLength(1);

    const restored = projectOptimisticState(bankrupt, [adjust(500)]);
    expect(render(restored)).not.toContain('FALIDO');
    expect(render(projectOptimisticState(state, []))).not.toContain('FALIDO');
  });
});
