import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { ActionConfirmation, AssetAction, GameState, TransferPayload } from '../bank.types';
import { projectOptimisticState, reconcileServerState, type PendingOp } from '../optimistic';

const EMPTY_STATE: GameState = { players: [], logs: [], version: 0 };
const DOUBLE_TAP_GUARD_MS = 450;

export const useSocket = (roomId: string, sessionToken: string | null) => {
  const [gameState, setGameState] = useState<GameState>(EMPTY_STATE);
  const [isConnected, setIsConnected] = useState(false);
  const [isBanker, setIsBanker] = useState(false);
  const [bankAvailable, setBankAvailable] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncedRoomId, setSyncedRoomId] = useState<string | null>(null);
  const [actionConfirmation, setActionConfirmation] = useState<ActionConfirmation | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const serverStateRef = useRef<GameState>(EMPTY_STATE);
  const pendingOpsRef = useRef<PendingOp[]>([]);
  const recentActionMapRef = useRef<Map<string, number>>(new Map());

  const showToast = useCallback((confirmation: ActionConfirmation) => {
    setActionConfirmation(confirmation);
  }, []);

  useEffect(() => {
    if (!actionConfirmation) return;
    const duration = actionConfirmation.kind === 'error' ? 3200 : 2200;
    const timeout = window.setTimeout(() => setActionConfirmation(null), duration);
    return () => window.clearTimeout(timeout);
  }, [actionConfirmation]);

  const syncDisplayedState = useCallback(() => {
    setGameState(projectOptimisticState(serverStateRef.current, pendingOpsRef.current));
  }, []);

  const guardDoubleTap = useCallback((signature: string): boolean => {
    const now = Date.now();
    const last = recentActionMapRef.current.get(signature);
    if (last && now - last < DOUBLE_TAP_GUARD_MS) return true;
    recentActionMapRef.current.set(signature, now);
    if (recentActionMapRef.current.size > 32) {
      for (const [key, ts] of recentActionMapRef.current.entries()) {
        if (now - ts > 2000) recentActionMapRef.current.delete(key);
      }
    }
    return false;
  }, []);

  useEffect(() => {
    if (!roomId || !sessionToken) {
      socketRef.current = null;
      serverStateRef.current = EMPTY_STATE;
      pendingOpsRef.current = [];
      setIsConnected(false);
      setIsBanker(false);
      setBankAvailable(false);
      setSyncedRoomId(null);
      setGameState(EMPTY_STATE);
      return;
    }

    serverStateRef.current = EMPTY_STATE;
    pendingOpsRef.current = [];
    setSyncedRoomId(null);

    const client = io({ transports: ['websocket', 'polling'] });
    socketRef.current = client;

    client.on('connect', () => {
      setIsConnected(true);
      client.emit('join_room', { roomId, sessionToken }, (result: { error?: string } = {}) => {
        if (result.error) setError(result.error);
      });
    });
    client.on('disconnect', () => setIsConnected(false));
    client.on('connect_error', () => setIsConnected(false));
    client.on('bank_role', (state: { isBanker: boolean }) => setIsBanker(state.isBanker));
    client.on('bank_available', (state: { available: boolean }) => setBankAvailable(state.available));
    client.on('sync_state', (incoming: GameState) => {
      serverStateRef.current = reconcileServerState(serverStateRef.current, incoming);
      setGameState(projectOptimisticState(serverStateRef.current, pendingOpsRef.current));
      setSyncedRoomId(roomId);
      setError(null);
    });
    client.on('error_message', (message: string) => setError(message));
    client.on('room_ended', () => {
      window.localStorage.removeItem(`banco-imobiliario:room-session:${roomId}`);
      setActionConfirmation(null);
      setError('A partida foi encerrada.');
      setIsConnected(false);
    });

    return () => {
      client.disconnect();
      socketRef.current = null;
      setIsConnected(false);
    };
  }, [roomId, sessionToken]);

  const claimBank = useCallback(() => {
    socketRef.current?.emit('claim_bank', (result: { error?: string } = {}) => {
      if (result.error) {
        setError(result.error);
        showToast({ id: window.crypto.randomUUID(), kind: 'error', message: result.error });
      }
    });
  }, [showToast]);

  const releaseBank = useCallback(() => {
    socketRef.current?.emit('release_bank', (result: { error?: string } = {}) => {
      if (result.error) {
        setError(result.error);
        showToast({ id: window.crypto.randomUUID(), kind: 'error', message: result.error });
      }
    });
  }, [showToast]);

  const transfer = useCallback((payload: TransferPayload) => {
    const client = socketRef.current;
    if (!client?.connected) {
      showToast({ id: window.crypto.randomUUID(), kind: 'error', message: 'Sem conexão com a partida' });
      return;
    }
    const sig = `transfer:${payload.fromId}:${payload.toId}:${payload.amount}`;
    if (guardDoubleTap(sig)) return;

    const clientTxId = payload.clientTxId || window.crypto.randomUUID();
    const currentPlayers = projectOptimisticState(serverStateRef.current, pendingOpsRef.current).players;
    const from = currentPlayers.find((player) => player.id === payload.fromId)?.nickname || 'Origem';
    const to = currentPlayers.find((player) => player.id === payload.toId)?.nickname || 'Destino';

    const op: PendingOp = {
      type: 'transfer',
      clientTxId,
      roomId: payload.partidaId,
      fromId: payload.fromId,
      toId: payload.toId,
      amount: payload.amount,
      createdAt: new Date().toISOString()
    };

    pendingOpsRef.current = [...pendingOpsRef.current, op];
    syncDisplayedState();
    showToast({
      id: clientTxId,
      kind: 'transfer',
      message: `${from} → ${to} · R$ ${payload.amount.toLocaleString('pt-BR')}`,
      amount: payload.amount
    });

    client.emit(
      'exec_transfer',
      { fromId: payload.fromId, toId: payload.toId, amount: payload.amount, clientTxId },
      (result: { error?: string } = {}) => {
        pendingOpsRef.current = pendingOpsRef.current.filter((item) => item.clientTxId !== clientTxId);
        syncDisplayedState();
        if (result.error) {
          setError(result.error);
          showToast({ id: window.crypto.randomUUID(), kind: 'error', message: result.error });
        }
      }
    );
  }, [guardDoubleTap, showToast, syncDisplayedState]);

  const adjustBalance = useCallback((playerId: string, amount: number, label: string) => {
    const client = socketRef.current;
    if (!client?.connected) {
      showToast({ id: window.crypto.randomUUID(), kind: 'error', message: 'Sem conexão com a partida' });
      return;
    }
    const sig = `adjust:${playerId}:${amount}:${label}`;
    if (guardDoubleTap(sig)) return;

    const clientTxId = window.crypto.randomUUID();
    const currentPlayers = projectOptimisticState(serverStateRef.current, pendingOpsRef.current).players;
    const playerName = currentPlayers.find((player) => player.id === playerId)?.nickname || 'Empresário';

    const op: PendingOp = {
      type: 'adjust_balance',
      clientTxId,
      roomId,
      playerId,
      amount,
      label,
      createdAt: new Date().toISOString()
    };

    pendingOpsRef.current = [...pendingOpsRef.current, op];
    syncDisplayedState();

    const shortLabel = label.replace(/ \(Início\)$/, '');
    const sign = amount > 0 ? '+' : '−';
    showToast({
      id: clientTxId,
      kind: amount > 0 ? 'receipt' : 'payment',
      message: `${shortLabel} · ${playerName} ${sign}R$ ${Math.abs(amount).toLocaleString('pt-BR')}`,
      amount: Math.abs(amount)
    });

    client.emit(
      'adjust_balance',
      { playerId, amount, label, clientTxId },
      (result: { error?: string } = {}) => {
        pendingOpsRef.current = pendingOpsRef.current.filter((item) => item.clientTxId !== clientTxId);
        syncDisplayedState();
        if (result.error) {
          setError(result.error);
          showToast({ id: window.crypto.randomUUID(), kind: 'error', message: result.error });
        }
      }
    );
  }, [guardDoubleTap, roomId, showToast, syncDisplayedState]);

  const adjustAssets = useCallback((playerId: string, action: AssetAction, quantity: number, amount: number) => {
    const client = socketRef.current;
    if (!client?.connected) {
      showToast({ id: window.crypto.randomUUID(), kind: 'error', message: 'Sem conexão com a partida' });
      return;
    }
    const sig = `asset:${playerId}:${action}:${quantity}:${amount}`;
    if (guardDoubleTap(sig)) return;

    const clientTxId = window.crypto.randomUUID();
    const currentPlayers = projectOptimisticState(serverStateRef.current, pendingOpsRef.current).players;
    const playerName = currentPlayers.find((player) => player.id === playerId)?.nickname || 'Empresário';

    const op: PendingOp = {
      type: 'adjust_assets',
      clientTxId,
      roomId,
      playerId,
      action,
      quantity,
      amount,
      createdAt: new Date().toISOString()
    };

    pendingOpsRef.current = [...pendingOpsRef.current, op];
    syncDisplayedState();

    const isPurchase = action.startsWith('BUY_');
    const isHouse = action.endsWith('HOUSE');
    const noun = isHouse ? (quantity === 1 ? 'casa' : 'casas') : (quantity === 1 ? 'imóvel' : 'imóveis');
    const sign = isPurchase ? '−' : '+';
    showToast({
      id: clientTxId,
      kind: isPurchase ? 'payment' : 'receipt',
      message: `${isPurchase ? 'Compra' : 'Venda'} (${quantity} ${noun}) · ${playerName} ${sign}R$ ${Math.abs(amount).toLocaleString('pt-BR')}`,
      amount: Math.abs(amount)
    });

    client.emit(
      'adjust_assets',
      { playerId, action, quantity, amount, clientTxId },
      (result: { error?: string } = {}) => {
        pendingOpsRef.current = pendingOpsRef.current.filter((item) => item.clientTxId !== clientTxId);
        syncDisplayedState();
        if (result.error) {
          setError(result.error);
          showToast({ id: window.crypto.randomUUID(), kind: 'error', message: result.error });
        }
      }
    );
  }, [guardDoubleTap, roomId, showToast, syncDisplayedState]);

  return {
    gameState,
    isConnected,
    isBanker,
    bankAvailable,
    error,
    syncedRoomId,
    actionConfirmation,
    transfer,
    adjustBalance,
    adjustAssets,
    claimBank,
    releaseBank
  };
};
