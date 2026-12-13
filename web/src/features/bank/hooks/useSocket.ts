import { useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { ActionConfirmation, AssetAction, GameState, TransferPayload } from '../bank.types';

export const useSocket = (roomId: string, sessionToken: string | null) => {
  const [gameState, setGameState] = useState<GameState>({ players: [], logs: [] });
  const [isConnected, setIsConnected] = useState(false);
  const [isBanker, setIsBanker] = useState(false);
  const [bankAvailable, setBankAvailable] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncedRoomId, setSyncedRoomId] = useState<string | null>(null);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [actionConfirmation, setActionConfirmation] = useState<ActionConfirmation | null>(null);

  useEffect(() => {
    if (!actionConfirmation) return;
    const timeout = window.setTimeout(() => setActionConfirmation(null), 2600);
    return () => window.clearTimeout(timeout);
  }, [actionConfirmation]);

  useEffect(() => {
    if (!roomId || !sessionToken) {
      setIsConnected(false);
      setIsBanker(false);
      setBankAvailable(false);
      setSyncedRoomId(null);
      setGameState({ players: [], logs: [] });
      return;
    }
    setSyncedRoomId(null);
    const client = io({ transports: ['websocket', 'polling'] });
    setSocket(client);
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
    client.on('sync_state', (state: GameState) => { setGameState(state); setSyncedRoomId(roomId); setError(null); });
    client.on('error_message', (message: string) => setError(message));
    client.on('room_ended', () => {
      window.localStorage.removeItem(`banco-imobiliario:room-session:${roomId}`);
      setActionConfirmation(null);
      setError('A partida foi encerrada.');
      setIsConnected(false);
    });
    return () => { client.disconnect(); setSocket(null); setIsConnected(false); };
  }, [roomId, sessionToken]);

  const claimBank = () => socket?.emit('claim_bank', (result: { error?: string } = {}) => {
    if (result.error) setError(result.error);
  });
  const releaseBank = () => socket?.emit('release_bank', (result: { error?: string } = {}) => {
    if (result.error) setError(result.error);
  });
  const transfer = (payload: TransferPayload) => {
    if (!socket?.connected) { setError('Sem conexão com a partida'); return; }
    socket.emit('exec_transfer', { fromId: payload.fromId, toId: payload.toId, amount: payload.amount }, (result: { error?: string } = {}) => {
      if (result.error) setError(result.error);
      else {
        const from = gameState.players.find((player) => player.id === payload.fromId)?.nickname || 'Empresário de origem';
        const to = gameState.players.find((player) => player.id === payload.toId)?.nickname || 'empresário de destino';
        setActionConfirmation({
          id: window.crypto.randomUUID(),
          kind: 'transfer',
          message: `${from} transferiu para ${to}`,
          amount: payload.amount
        });
      }
    });
  };
  const adjustBalance = (playerId: string, amount: number, label: string) => {
    if (!socket?.connected) { setError('Sem conexão com a partida'); return; }
    socket.emit('adjust_balance', { playerId, amount, label }, (result: { error?: string } = {}) => {
      if (result.error) setError(result.error);
      else {
        const playerName = gameState.players.find((player) => player.id === playerId)?.nickname || 'Empresário';
        const action = amount > 0 ? 'recebeu do banco' : 'pagou ao banco';
        setActionConfirmation({
          id: window.crypto.randomUUID(),
          kind: amount > 0 ? 'receipt' : 'payment',
          message: `${playerName} ${action} · ${label}`,
          amount: Math.abs(amount)
        });
      }
    });
  };
  const adjustAssets = (playerId: string, action: AssetAction, quantity: number, amount: number) => {
    if (!socket?.connected) { setError('Sem conexão com a partida'); return; }
    socket.emit('adjust_assets', { playerId, action, quantity, amount }, (result: { error?: string } = {}) => {
      if (result.error) { setError(result.error); return; }
      const playerName = gameState.players.find((player) => player.id === playerId)?.nickname || 'Empresário';
      const asset = action.endsWith('HOUSE')
        ? (quantity === 1 ? 'casa' : 'casas')
        : (quantity === 1 ? 'propriedade' : 'propriedades');
      setActionConfirmation({
        id: window.crypto.randomUUID(),
        kind: amount < 0 ? 'payment' : 'receipt',
        message: `${action.startsWith('BUY_') ? 'Compra' : 'Venda'} de ${quantity} ${asset} · ${playerName}`,
        amount: Math.abs(amount)
      });
    });
  };
  return { gameState, isConnected, isBanker, bankAvailable, error, syncedRoomId, actionConfirmation, transfer, adjustBalance, adjustAssets, claimBank, releaseBank };
};
