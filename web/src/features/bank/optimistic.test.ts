import { describe, expect, it } from 'vitest';
import { projectOptimisticState, reconcileServerState, type PendingOp } from './optimistic';
import type { GameState } from './bank.types';

const baseState: GameState = {
  version: 5,
  players: [
    { id: 'p1', partida_id: 'r1', nickname: 'Ana', avatar: 'briefcase', saldo: 25000, is_admin: false },
    { id: 'p2', partida_id: 'r1', nickname: 'Bruno', avatar: 'coins', saldo: 25000, is_admin: false }
  ],
  logs: []
};

describe('optimistic bank state', () => {
  it('aplica ajustes e transferências otimistas em cadeia', () => {
    const ops: PendingOp[] = [
      {
        type: 'adjust_balance',
        clientTxId: 'tx-1',
        roomId: 'r1',
        playerId: 'p1',
        amount: 2000,
        label: 'Salário (Início)',
        createdAt: '2027-01-01T16:00:00.000Z'
      },
      {
        type: 'transfer',
        clientTxId: 'tx-2',
        roomId: 'r1',
        fromId: 'p1',
        toId: 'p2',
        amount: 800,
        createdAt: '2027-01-01T16:00:01.000Z'
      }
    ];

    const projected = projectOptimisticState(baseState, ops);
    expect(projected.players.find((p) => p.id === 'p1')?.saldo).toBe(26200);
    expect(projected.players.find((p) => p.id === 'p2')?.saldo).toBe(25800);
    expect(projected.logs).toHaveLength(2);
    expect(projected.logs[0].mensagem).toContain('Ana ➔ Bruno');
  });

  it('ignora estado atrasado com versão menor que a atual', () => {
    const stale: GameState = { ...baseState, version: 4, players: [] };
    const fresh: GameState = { ...baseState, version: 6 };

    expect(reconcileServerState(baseState, stale)).toBe(baseState);
    expect(reconcileServerState(baseState, fresh)).toBe(fresh);
  });

  it('faz rollback limpo removendo operação rejeitada', () => {
    const op: PendingOp = {
      type: 'adjust_assets',
      clientTxId: 'tx-3',
      roomId: 'r1',
      playerId: 'p2',
      action: 'BUY_PROPERTY',
      quantity: 1,
      amount: 3000,
      createdAt: '2027-01-01T16:00:02.000Z'
    };
    const optimistic = projectOptimisticState(baseState, [op]);
    expect(optimistic.players.find((p) => p.id === 'p2')?.saldo).toBe(22000);

    const rolledBack = projectOptimisticState(baseState, []);
    expect(rolledBack.players.find((p) => p.id === 'p2')?.saldo).toBe(25000);
  });
});
