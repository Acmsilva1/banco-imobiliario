import type { AssetAction, GameState, TransactionLog } from './bank.types';

export type PendingOp =
  | {
      type: 'transfer';
      clientTxId: string;
      roomId: string;
      fromId: string;
      toId: string;
      amount: number;
      createdAt: string;
    }
  | {
      type: 'adjust_balance';
      clientTxId: string;
      roomId: string;
      playerId: string;
      amount: number;
      label: string;
      createdAt: string;
    }
  | {
      type: 'adjust_assets';
      clientTxId: string;
      roomId: string;
      playerId: string;
      action: AssetAction;
      quantity: number;
      amount: number;
      createdAt: string;
    };

export const reconcileServerState = (current: GameState, incoming: GameState): GameState => {
  const currentVersion = current.version ?? 0;
  const incomingVersion = incoming.version ?? 0;
  if (incomingVersion > 0 && currentVersion > 0 && incomingVersion < currentVersion) {
    return current;
  }
  return incoming;
};

export const applyPendingOp = (state: GameState, op: PendingOp): GameState => {
  if (op.type === 'transfer') {
    const fromPlayer = state.players.find((p) => p.id === op.fromId);
    const toPlayer = state.players.find((p) => p.id === op.toId);
    if (!fromPlayer || !toPlayer || fromPlayer.id === toPlayer.id) return state;
    if (!Number.isFinite(op.amount) || op.amount <= 0 || fromPlayer.saldo < op.amount) return state;

    const players = state.players.map((p) => {
      if (p.id === op.fromId) return { ...p, saldo: p.saldo - op.amount };
      if (p.id === op.toId) return { ...p, saldo: p.saldo + op.amount };
      return p;
    });
    const log: TransactionLog = {
      id: `opt-${op.clientTxId}`,
      partida_id: op.roomId,
      mensagem: `${fromPlayer.nickname} ➔ ${toPlayer.nickname}: R$ ${op.amount.toLocaleString('pt-BR')}`,
      criada_em: op.createdAt
    };
    return { ...state, players, logs: [log, ...state.logs].slice(0, 50) };
  }

  if (op.type === 'adjust_balance') {
    const player = state.players.find((p) => p.id === op.playerId);
    if (!player || !Number.isFinite(op.amount) || op.amount === 0) return state;
    const players = state.players.map((p) =>
      p.id === op.playerId ? { ...p, saldo: p.saldo + op.amount } : p
    );
    const label = op.label.trim().slice(0, 80) || 'Ajuste do banco';
    const log: TransactionLog = {
      id: `opt-${op.clientTxId}`,
      partida_id: op.roomId,
      mensagem: `${label}: ${player.nickname} (${op.amount > 0 ? '+' : ''}${op.amount.toLocaleString('pt-BR')})`,
      criada_em: op.createdAt
    };
    return { ...state, players, logs: [log, ...state.logs].slice(0, 50) };
  }

  const player = state.players.find((p) => p.id === op.playerId);
  if (!player || !Number.isFinite(op.amount) || op.amount === 0) return state;
  const isPurchase = op.action.startsWith('BUY_');
  const isHouse = op.action.endsWith('HOUSE');
  const signedAmount = Math.abs(op.amount) * (isPurchase ? -1 : 1);
  const players = state.players.map((p) =>
    p.id === op.playerId ? { ...p, saldo: p.saldo + signedAmount } : p
  );
  const assetLabel = isHouse
    ? (op.quantity === 1 ? 'casa' : 'casas')
    : (op.quantity === 1 ? 'propriedade' : 'propriedades');
  const actionLabel = isPurchase ? 'Compra' : 'Venda';
  const log: TransactionLog = {
    id: `opt-${op.clientTxId}`,
    partida_id: op.roomId,
    mensagem: `${actionLabel} de ${op.quantity} ${assetLabel}: ${player.nickname} (${signedAmount > 0 ? '+' : ''}${signedAmount.toLocaleString('pt-BR')})`,
    criada_em: op.createdAt
  };
  return { ...state, players, logs: [log, ...state.logs].slice(0, 50) };
};

export const projectOptimisticState = (serverState: GameState, pending: PendingOp[]): GameState =>
  pending.reduce((acc, op) => applyPendingOp(acc, op), serverState);
