import { useCallback, useEffect, useState } from 'react';
import { ServerSelection } from './features/lobby/components/ServerSelection';
import { useSocket } from './features/bank/hooks/useSocket';
import { useLobbyData } from './features/lobby/hooks/useLobbyData';
import { BusinessAvatar } from './shared/BusinessAvatar';
import { PwaUpdateNotice } from './shared/PwaUpdateNotice';
import { LoadingSplash } from './shared/LoadingSplash';
import { LobbyActionToast } from './shared/LobbyActionToast';
import { GameHeader } from './features/bank/components/GameHeader';
import { PlayerGrid } from './features/bank/components/PlayerGrid';
import { RecentTransactions } from './features/bank/components/RecentTransactions';
import { ActionDock } from './features/bank/components/ActionDock';
import { ActionSheet } from './features/bank/components/ActionSheet';
import { TopToast } from './features/bank/components/TopToast';
import type { ActionConfirmation, AssetAction, GameSheetState } from './features/bank/bank.types';
import { Trash2, X } from 'lucide-react';
import { useTheme } from './shared/useTheme';

type Screen = 'LOBBY' | 'GAME';
const roomSessionStorageKey = (roomId: string) => `banco-imobiliario:room-session:${roomId}`;

const getRoomSessionId = (roomId: string): string => {
  const key = roomSessionStorageKey(roomId);
  const existing = window.localStorage.getItem(key);
  if (existing && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(existing)) return existing;
  const sessionId = window.crypto.randomUUID();
  window.localStorage.setItem(key, sessionId);
  return sessionId;
};

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const [isEnteringRoom, setIsEnteringRoom] = useState(false);
  const [screen, setScreen] = useState<Screen>('LOBBY');
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [roomToken, setRoomToken] = useState<string | null>(null);
  const [activeSheet, setActiveSheet] = useState<GameSheetState>(null);

  const [isCreateRoomModalOpen, setIsCreateRoomModalOpen] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [isDeletingRoom, setIsDeletingRoom] = useState(false);
  const [deleteRoomError, setDeleteRoomError] = useState<string | null>(null);
  const [uiError, setUiError] = useState<string | null>(null);
  const [lobbyConfirmation, setLobbyConfirmation] = useState<string | null>(null);

  const [isFamilyModalOpen, setIsFamilyModalOpen] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');

  const {
    rooms,
    baseProfiles,
    isInitialLoading,
    error: lobbyError,
    createRoom,
    deleteRoom,
    createBaseProfile,
    deleteBaseProfile
  } = useLobbyData(screen === 'LOBBY');

  const {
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
  } = useSocket(selectedRoomId || '', roomToken);

  useEffect(() => {
    if (selectedRoomId && syncedRoomId === selectedRoomId && isEnteringRoom) {
      setIsEnteringRoom(false);
    }
  }, [selectedRoomId, syncedRoomId, isEnteringRoom]);

  useEffect(() => {
    if (!lobbyConfirmation) return;
    const timer = window.setTimeout(() => setLobbyConfirmation(null), 2400);
    return () => window.clearTimeout(timer);
  }, [lobbyConfirmation]);

  useEffect(() => {
    if (!isEnteringRoom) return;
    const timeout = window.setTimeout(() => {
      setIsEnteringRoom(false);
      setUiError('A conexão com a sala está demorando. Confira sua internet e tente entrar novamente.');
    }, 15000);
    return () => window.clearTimeout(timeout);
  }, [isEnteringRoom]);

  useEffect(() => {
    if (!uiError) return;
    const timeout = window.setTimeout(() => setUiError(null), 3500);
    return () => window.clearTimeout(timeout);
  }, [uiError]);

  const handleCreateRoom = useCallback(() => setIsCreateRoomModalOpen(true), []);

  const confirmCreateRoom = async () => {
    if (!newRoomName.trim()) return;
    try {
      await createRoom(newRoomName);
      setLobbyConfirmation(`Sala “${newRoomName.trim()}” criada com sucesso`);
      setNewRoomName('');
      setIsCreateRoomModalOpen(false);
    } catch (err) {
      setUiError(err instanceof Error ? err.message : 'Falha ao criar sala');
    }
  };

  const handleDeleteRoom = useCallback((roomId: string) => {
    setDeleteRoomError(null);
    setDeleteConfirmId(roomId);
  }, []);

  const confirmDeleteRoom = async () => {
    if (!deleteConfirmId || isDeletingRoom) return;
    setIsDeletingRoom(true);
    setDeleteRoomError(null);
    try {
      await deleteRoom(deleteConfirmId);
      setLobbyConfirmation('Sala excluída com sucesso');
      setDeleteConfirmId(null);
    } catch (err) {
      setDeleteRoomError(err instanceof Error ? err.message : 'Falha ao remover sala');
    } finally {
      setIsDeletingRoom(false);
    }
  };

  const handleAddProfile = async () => {
    if (!newProfileName.trim()) return;
    try {
      await createBaseProfile(newProfileName);
      setLobbyConfirmation(`Empresário “${newProfileName.trim()}” criado com sucesso`);
      setNewProfileName('');
      setIsFamilyModalOpen(false);
    } catch (err) {
      setUiError(err instanceof Error ? err.message : 'Falha ao criar empresário');
    }
  };

  const handleDeleteProfile = async (id: string) => {
    try {
      await deleteBaseProfile(id);
      setLobbyConfirmation('Empresário excluído com sucesso');
    } catch (err) {
      setUiError(err instanceof Error ? err.message : 'Falha ao remover empresário');
    }
  };

  const handleJoinRoom = useCallback(async (roomId: string) => {
    setIsEnteringRoom(true);
    setActiveSheet(null);
    try {
      const sessionId = getRoomSessionId(roomId);
      const response = await fetch(`/api/rooms/${roomId}/sessions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionId })
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Falha ao entrar na sala');
      setSelectedRoomId(roomId);
      setRoomToken(body.token);
      setScreen('GAME');
    } catch (err) {
      setIsEnteringRoom(false);
      setUiError(err instanceof Error ? err.message : 'Falha ao entrar na sala');
    }
  }, []);

  const handleAddPlayer = useCallback(async (profileId: string) => {
    if (!selectedRoomId || !roomToken) return;
    try {
      const response = await fetch(`/api/rooms/${selectedRoomId}/players`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${roomToken}` },
        body: JSON.stringify({ profileId })
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Falha ao adicionar empresário');
    } catch (err) {
      setUiError(err instanceof Error ? err.message : 'Falha ao adicionar empresário');
    }
  }, [selectedRoomId, roomToken]);

  const handleExitRoom = useCallback(() => {
    setActiveSheet(null);
    setScreen('LOBBY');
    setIsEnteringRoom(false);
    setSelectedRoomId(null);
    setRoomToken(null);
  }, []);

  const handleTransfer = useCallback((fromId: string, toId: string, amount: number) => {
    if (!isBanker || !selectedRoomId) return;
    transfer({ fromId, toId, amount, partidaId: selectedRoomId });
  }, [isBanker, selectedRoomId, transfer]);

  const handleAdjustBalance = useCallback((playerId: string, amount: number, label: string) => {
    if (!isBanker) {
      setUiError('Somente quem controla o banco pode movimentar valores.');
      return;
    }
    adjustBalance(playerId, amount, label);
  }, [isBanker, adjustBalance]);

  const handleAdjustAssets = useCallback((playerId: string, action: AssetAction, quantity: number, amount: number) => {
    if (!isBanker) {
      setUiError('Somente quem controla o banco pode movimentar valores.');
      return;
    }
    adjustAssets(playerId, action, quantity, amount);
  }, [isBanker, adjustAssets]);

  const handleOpenAddPlayer = useCallback(() => setActiveSheet({ type: 'ADD_PLAYER' }), []);
  const handleOpenHistory = useCallback(() => setActiveSheet({ type: 'HISTORY' }), []);
  const handleCloseSheet = useCallback(() => setActiveSheet(null), []);

  const effectiveError = uiError || lobbyError || error;
  const topToastConfirmation: ActionConfirmation | null = actionConfirmation
    ?? (effectiveError && screen === 'GAME'
      ? { id: `err-${effectiveError}`, kind: 'error', message: effectiveError }
      : null);

  const currentRoomName = rooms.find((room) => room.id === selectedRoomId)?.nome || 'Banco Digital';

  return (
    <div className={`min-h-dvh overflow-x-hidden ${screen === 'GAME' ? 'bg-[var(--bg-app)] text-[var(--text-main)]' : 'bg-[#020617] text-slate-100'}`}>
      <PwaUpdateNotice />
      <LobbyActionToast message={lobbyConfirmation} />

      {(isInitialLoading || isEnteringRoom) && (
        <LoadingSplash message={isEnteringRoom ? 'Conectando e sincronizando os empresários…' : 'Carregando salas e empresários…'} />
      )}

      {screen === 'LOBBY' && (
        <div className="screen-enter">
          <ServerSelection
            rooms={rooms}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            onDeleteRoom={handleDeleteRoom}
            onOpenFamilyManager={() => setIsFamilyModalOpen(true)}
            theme={theme}
            onToggleTheme={toggleTheme}
          />
        </div>
      )}

      {screen === 'GAME' && (
        <div className="screen-enter min-h-dvh bg-[var(--bg-app)] text-[var(--text-main)] [font-variant-numeric:tabular-nums]">
          <TopToast confirmation={topToastConfirmation} />

          <GameHeader
            roomName={currentRoomName}
            isConnected={isConnected}
            isBanker={isBanker}
            bankAvailable={bankAvailable}
            theme={theme}
            onToggleTheme={toggleTheme}
            onClaimBank={claimBank}
            onReleaseBank={releaseBank}
            onExit={handleExitRoom}
          />

          <main className={`mx-auto w-full max-w-5xl px-4 pt-2 sm:px-6 ${isBanker ? 'pb-[268px] md:pb-8' : 'pb-[110px] md:pb-8'}`}>
            <PlayerGrid players={gameState.players} onOpenAddPlayer={handleOpenAddPlayer} />
            <RecentTransactions logs={gameState.logs} onOpenHistory={handleOpenHistory} />
            <ActionDock
              isBanker={isBanker}
              bankAvailable={bankAvailable}
              hasPlayers={gameState.players.length > 0}
              onSelectSheet={setActiveSheet}
              onClaimBank={claimBank}
            />
          </main>

          <ActionSheet
            sheet={activeSheet}
            players={gameState.players}
            logs={gameState.logs}
            baseProfiles={baseProfiles}
            onClose={handleCloseSheet}
            onAdjustBalance={handleAdjustBalance}
            onTransfer={handleTransfer}
            onAdjustAssets={handleAdjustAssets}
            onAddPlayer={handleAddPlayer}
          />
        </div>
      )}

      {isCreateRoomModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setIsCreateRoomModalOpen(false)} className="overlay-enter absolute inset-0 bg-slate-950/80" />
          <div className="sheet-enter relative w-full max-w-md rounded-3xl border border-blue-500/30 bg-slate-900 p-7 shadow-2xl">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600 text-white">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
              </div>
              <div>
                <h3 className="text-xl font-black tracking-tighter text-white">Nova Sala</h3>
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Configure sua partida</p>
              </div>
            </div>

            <div className="space-y-5">
              <div>
                <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-blue-400">Nome da Sala</label>
                <input
                  autoFocus
                  type="text"
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && void confirmCreateRoom()}
                  placeholder="Ex: Família Silva, Turma do Rolê..."
                  className="w-full rounded-2xl border-2 border-slate-700 bg-slate-950 p-3.5 text-base font-bold text-white outline-none placeholder:text-slate-600 focus:border-blue-500"
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsCreateRoomModalOpen(false)}
                  className="flex-1 rounded-2xl border-2 border-slate-700 py-3.5 text-sm font-black uppercase tracking-widest text-slate-300 hover:border-slate-500 hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => void confirmCreateRoom()}
                  disabled={!newRoomName.trim()}
                  className="flex-1 rounded-2xl bg-blue-600 py-3.5 text-sm font-black uppercase tracking-widest text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  Criar Sala
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => { if (!isDeletingRoom) setDeleteConfirmId(null); }} className="overlay-enter absolute inset-0 bg-slate-950/80" />
          <div className="sheet-enter relative w-full max-w-sm rounded-3xl border border-red-500/30 bg-slate-900 p-7 shadow-2xl">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-red-500/30 bg-red-500/20">
                <Trash2 className="h-5 w-5 text-red-400" />
              </div>
              <div>
                <h3 className="text-xl font-black tracking-tighter text-white">Encerrar partida?</h3>
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Esta ação é irreversível</p>
              </div>
            </div>

            <p className="mb-6 text-sm leading-relaxed text-slate-300">
              Os empresários e os logs desta partida serão <span className="font-bold text-red-400">apagados permanentemente</span>. Os empresários salvos continuarão disponíveis para as próximas partidas.
            </p>

            {deleteRoomError && <p role="alert" className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm font-bold text-red-300">{deleteRoomError}</p>}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => { if (!isDeletingRoom) setDeleteConfirmId(null); }}
                disabled={isDeletingRoom}
                className="flex-1 rounded-2xl border-2 border-slate-700 py-3.5 text-sm font-black uppercase tracking-widest text-slate-300 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void confirmDeleteRoom()}
                disabled={isDeletingRoom}
                className="flex-1 rounded-2xl bg-red-600 py-3.5 text-sm font-black uppercase tracking-widest text-white hover:bg-red-500 disabled:opacity-60"
              >
                {isDeletingRoom ? 'Excluindo...' : 'Finalizar partida'}
              </button>
            </div>
          </div>
        </div>
      )}

      {isFamilyModalOpen && (
        <div className="fixed inset-0 z-[60] flex w-full max-w-[100dvw] items-center justify-center overflow-y-auto overscroll-contain p-3 sm:p-4">
          <div onClick={() => setIsFamilyModalOpen(false)} className="overlay-enter absolute inset-0 bg-slate-950/85" />
          <div
            className="sheet-enter relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-2xl border border-blue-500/30 bg-slate-900 p-5 sm:p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-6 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-xl font-black uppercase tracking-tighter text-white sm:text-2xl">
                  Jogadores da <span className="text-blue-500">Família</span>
                </h3>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">Empresários salvos para acesso rápido</p>
              </div>
              <button type="button" onClick={() => setIsFamilyModalOpen(false)} className="rounded-xl border border-slate-700 bg-slate-800 p-2 text-slate-300 hover:text-white" aria-label="Fechar">
                <X className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-950 p-4">
                <h4 className="text-xs font-black uppercase tracking-widest text-blue-400">Adicionar Novo Empresário</h4>
                <div>
                  <label className="mb-1.5 block text-[10px] font-black uppercase tracking-widest text-slate-400">Nickname</label>
                  <input
                    type="text"
                    value={newProfileName}
                    onChange={(e) => setNewProfileName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && void handleAddProfile()}
                    placeholder="Nome do jogador..."
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm font-bold text-white outline-none focus:border-blue-500"
                  />
                </div>
                <div className="flex items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-900/70 p-2.5 text-xs text-slate-400">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-950">
                    <BusinessAvatar avatarId="briefcase" className="h-4 w-4" />
                  </span>
                  <span>Um ícone profissional de negócios será escolhido automaticamente para cada empresário.</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleAddProfile()}
                  disabled={!newProfileName.trim()}
                  className="w-full rounded-xl bg-blue-600 py-3 text-xs font-black uppercase tracking-widest text-white hover:bg-blue-500 disabled:opacity-40"
                >
                  Salvar Empresário
                </button>
              </div>

              <div className="space-y-2.5">
                <h4 className="text-xs font-black uppercase tracking-widest text-slate-400">Empresários Cadastrados ({baseProfiles.length})</h4>
                <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                  {baseProfiles.map((profile) => (
                    <div key={profile.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-3 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <span className="grid h-8 w-8 place-items-center rounded-lg bg-slate-900">
                          <BusinessAvatar avatarId={profile.avatar} className="h-4 w-4" />
                        </span>
                        <span className="text-sm font-bold text-white">{profile.nickname}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeleteProfile(profile.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-500/10 hover:text-red-400"
                        aria-label={`Remover ${profile.nickname}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                  {baseProfiles.length === 0 && (
                    <p className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-sm text-slate-400">Nenhum empresário cadastrado ainda.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
