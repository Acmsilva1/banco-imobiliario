import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ServerSelection } from './features/lobby/components/ServerSelection';
import { useSocket } from './features/bank/hooks/useSocket';
import { ActionCelebration } from './features/bank/ActionCelebration';
import { useLobbyData } from './features/lobby/hooks/useLobbyData';
import { BusinessAvatar } from './shared/BusinessAvatar';
import { PwaUpdateNotice } from './shared/PwaUpdateNotice';
import { LoadingSplash } from './shared/LoadingSplash';
import { LobbyActionToast } from './shared/LobbyActionToast';
import type { AssetAction } from './features/bank/bank.types';
import { Wallet, ArrowRightLeft, History, AlertCircle, X, Trash2, Plus, Minus, Banknote, ShieldAlert, Receipt, RotateCcw, Home, Building2, ChevronDown } from 'lucide-react';

type Screen = 'LOBBY' | 'GAME';
type MobileActionGroup = 'BANK' | 'ASSETS';
const roomSessionStorageKey = (roomId: string) => `banco-imobiliario:room-session:${roomId}`;

const getRoomSessionId = (roomId: string): string => {
  const key = roomSessionStorageKey(roomId);
  const existing = window.localStorage.getItem(key);
  if (existing && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(existing)) return existing;
  const sessionId = window.crypto.randomUUID();
  window.localStorage.setItem(key, sessionId);
  return sessionId;
};

const parseMoneyInput = (value: string): number => {
  const normalized = value.trim().replace(/\s/g, '');
  if (!normalized) return Number.NaN;
  return Number(normalized.includes(',') ? normalized.replace(/\./g, '').replace(',', '.') : normalized);
};

export default function App() {
  const startupStartedAt = useRef(Date.now());
  const roomEntryStartedAt = useRef(0);
  const [startupReady, setStartupReady] = useState(false);
  const [isEnteringRoom, setIsEnteringRoom] = useState(false);
  const [screen, setScreen] = useState<Screen>('LOBBY');
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [roomToken, setRoomToken] = useState<string | null>(null);
  const [isAddPlayerModalOpen, setIsAddPlayerModalOpen] = useState(false);
  const [selectedSenderId, setSelectedSenderId] = useState<string | null>(null);
  const [selectedBankPlayerId, setSelectedBankPlayerId] = useState<string | null>(null);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [transferAmount, setTransferAmount] = useState<string>('');
  const [selectedRecipientId, setSelectedRecipientId] = useState<string | null>(null);

  const [isBankModalOpen, setIsBankModalOpen] = useState(false);
  const [bankActionType, setBankActionType] = useState<'PAY' | 'RECEIVE'>('PAY');
  const [bankAmount, setBankAmount] = useState<string>('');
  const [assetModalAction, setAssetModalAction] = useState<AssetAction | null>(null);
  const [assetQuantity, setAssetQuantity] = useState('1');
  const [assetAmount, setAssetAmount] = useState('');
  const [mobileActionGroup, setMobileActionGroup] = useState<MobileActionGroup>('BANK');

  // Modais custom
  const [isCreateRoomModalOpen, setIsCreateRoomModalOpen] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [isDeletingRoom, setIsDeletingRoom] = useState(false);
  const [deleteRoomError, setDeleteRoomError] = useState<string | null>(null);
  const [uiError, setUiError] = useState<string | null>(null);
  const [lobbyConfirmation, setLobbyConfirmation] = useState<string | null>(null);

  // Empresários salvos da família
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
  } = useLobbyData();

  const { gameState, isConnected, isBanker, bankAvailable, error, syncedRoomId, actionConfirmation, transfer, adjustBalance, adjustAssets, claimBank, releaseBank } = useSocket(selectedRoomId || '', roomToken);

  useEffect(() => {
    if (isInitialLoading) return;
    const remaining = Math.max(0, 2000 - (Date.now() - startupStartedAt.current));
    const timer = window.setTimeout(() => setStartupReady(true), remaining);
    return () => window.clearTimeout(timer);
  }, [isInitialLoading]);

  useEffect(() => {
    if (!selectedRoomId || syncedRoomId !== selectedRoomId || !isEnteringRoom) return;
    const remaining = Math.max(0, 2000 - (Date.now() - roomEntryStartedAt.current));
    const timer = window.setTimeout(() => setIsEnteringRoom(false), remaining);
    return () => window.clearTimeout(timer);
  }, [selectedRoomId, syncedRoomId, isEnteringRoom]);

  useEffect(() => {
    if (!lobbyConfirmation) return;
    const timer = window.setTimeout(() => setLobbyConfirmation(null), 2600);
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

  const handleCreateRoom = () => setIsCreateRoomModalOpen(true);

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

  const handleDeleteRoom = (roomId: string) => {
    setDeleteRoomError(null);
    setDeleteConfirmId(roomId);
  };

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


  const handleJoinRoom = async (roomId: string) => {
    roomEntryStartedAt.current = Date.now();
    setIsEnteringRoom(true);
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
  };

  const handleAddPlayer = async (profileId: string) => {
    if (!selectedRoomId || !roomToken) return;
    try {
      const response = await fetch(`/api/rooms/${selectedRoomId}/players`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${roomToken}` },
        body: JSON.stringify({ profileId })
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Falha ao adicionar empresário');
      setSelectedBankPlayerId(body.id);
      setIsAddPlayerModalOpen(false);
    } catch (err) { setUiError(err instanceof Error ? err.message : 'Falha ao adicionar empresário'); }
  };


  useEffect(() => {
    if (!uiError) return;
    const timeout = window.setTimeout(() => setUiError(null), 4000);
    return () => window.clearTimeout(timeout);
  }, [uiError]);

  const effectiveError = uiError || lobbyError || error;
  const selectedBankPlayer = gameState.players.find((player) => player.id === selectedBankPlayerId) ?? null;

  useEffect(() => {
    if (!gameState.players.some((player) => player.id === selectedBankPlayerId)) {
      setSelectedBankPlayerId(gameState.players[0]?.id ?? null);
    }
  }, [gameState.players, selectedBankPlayerId]);

  const handleTransfer = (amount: number) => {
    if (!isBanker || !selectedSenderId || !selectedRecipientId || !selectedRoomId) return;
    transfer({ fromId: selectedSenderId, toId: selectedRecipientId, amount, partidaId: selectedRoomId });
    setTransferAmount('');
    setIsTransferModalOpen(false);
  };

  const handleBankAction = (amount: number, label: string) => {
    if (!isBanker) { setUiError('Somente quem controla o banco pode movimentar valores.'); return; }
    if (!selectedBankPlayerId) { setUiError('Adicione um empresário à partida antes de movimentar dinheiro.'); return; }
    adjustBalance(selectedBankPlayerId, amount, label);
    setBankAmount('');
    setIsBankModalOpen(false);
  };

  const openAssetModal = (action: AssetAction) => {
    setAssetModalAction(action);
    setAssetQuantity('1');
    setAssetAmount('');
  };

  const isAssetPurchase = assetModalAction?.startsWith('BUY_') ?? false;
  const assetTitle = assetModalAction === 'BUY_HOUSE' ? 'Comprar casas'
    : assetModalAction === 'SELL_HOUSE' ? 'Vender casas'
      : assetModalAction === 'BUY_PROPERTY' ? 'Comprar propriedades'
        : 'Vender propriedades';
  const parsedAssetQuantity = Number(assetQuantity);
  const parsedAssetAmount = parseMoneyInput(assetAmount);
  const changeAssetQuantity = (delta: number) => setAssetQuantity((current) => {
    const parsed = Number.parseInt(current, 10);
    const quantity = Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
    return String(Math.max(1, Math.min(Number.MAX_SAFE_INTEGER, quantity + delta)));
  });
  const canSubmitAssetAction = Boolean(
    assetModalAction && selectedBankPlayerId &&
    Number.isSafeInteger(parsedAssetQuantity) && parsedAssetQuantity > 0 &&
    Number.isFinite(parsedAssetAmount) && parsedAssetAmount > 0
  );

  const handleAssetAction = () => {
    if (!assetModalAction || !selectedBankPlayerId || !canSubmitAssetAction) return;
    adjustAssets(selectedBankPlayerId, assetModalAction, parsedAssetQuantity, isAssetPurchase ? -parsedAssetAmount : parsedAssetAmount);
    setAssetModalAction(null);
    setAssetQuantity('1');
    setAssetAmount('');
  };

  const renderQuickActions = () => (
    <div className="grid grid-cols-2 gap-1.5 md:grid-cols-4">
      <button onClick={() => handleBankAction(2000, 'Salário (Início)')} className="rounded-lg border border-green-900/40 bg-slate-950 p-2 text-[8px] font-black uppercase leading-tight tracking-wide text-green-400 transition-all hover:border-green-500/50 hover:bg-green-900/20 sm:rounded-xl sm:text-[10px]">
        <span className="flex items-center justify-center gap-1"><Banknote className="h-3.5 w-3.5 shrink-0" /> + SALÁRIO</span>
      </button>
      <button onClick={() => handleBankAction(-2000, 'Imposto de Renda')} className="rounded-lg border border-orange-900/40 bg-slate-950 p-2 text-[8px] font-black uppercase leading-tight tracking-wide text-orange-400 transition-all hover:border-orange-500/50 hover:bg-orange-900/20 sm:rounded-xl sm:text-[10px]">
        <span className="flex items-center justify-center gap-1"><Receipt className="h-3.5 w-3.5 shrink-0" /> - IMPOSTO</span>
      </button>
      <button onClick={() => handleBankAction(2000, 'Restituição IR')} className="rounded-lg border border-emerald-900/40 bg-slate-950 p-2 text-[8px] font-black uppercase leading-tight tracking-wide text-emerald-300 transition-all hover:border-emerald-500/50 hover:bg-emerald-900/20 sm:rounded-xl sm:text-[10px]">
        <span className="flex items-center justify-center gap-1"><RotateCcw className="h-3.5 w-3.5 shrink-0" /> + RESTITUIÇÃO</span>
      </button>
      <button onClick={() => handleBankAction(-500, 'Prisão')} className="flex items-center justify-center gap-1 rounded-lg border border-amber-600/30 bg-amber-600/10 p-2 text-[8px] font-black uppercase tracking-wide text-amber-300 transition-all hover:border-amber-500/60 hover:bg-amber-600/20 sm:rounded-xl sm:text-[10px] md:text-[9px] lg:whitespace-nowrap" title="Debitar R$ 500 do empresário selecionado">
        <ShieldAlert className="h-3.5 w-3.5 shrink-0" /> PRISÃO · −R$ 500
      </button>
    </div>
  );

  const renderAssetActions = () => (
    <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
      <button onClick={() => openAssetModal('BUY_HOUSE')} className="flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-rose-600/30 bg-rose-600/10 p-2 text-[8px] font-black uppercase tracking-wide text-rose-300 transition-all hover:border-rose-500/60 hover:bg-rose-600/20 sm:rounded-xl sm:text-[10px]">
        <Home className="h-3.5 w-3.5 shrink-0" /> Comprar casa
      </button>
      <button onClick={() => openAssetModal('SELL_HOUSE')} className="flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-emerald-600/30 bg-emerald-600/10 p-2 text-[8px] font-black uppercase tracking-wide text-emerald-300 transition-all hover:border-emerald-500/60 hover:bg-emerald-600/20 sm:rounded-xl sm:text-[10px]">
        <Home className="h-3.5 w-3.5 shrink-0" /> Vender casa
      </button>
      <button onClick={() => openAssetModal('BUY_PROPERTY')} className="flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-rose-600/30 bg-rose-600/10 p-2 text-[8px] font-black uppercase tracking-wide text-rose-300 transition-all hover:border-rose-500/60 hover:bg-rose-600/20 sm:rounded-xl sm:text-[10px]">
        <Building2 className="h-3.5 w-3.5 shrink-0" /> Comprar propriedade
      </button>
      <button onClick={() => openAssetModal('SELL_PROPERTY')} className="flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-emerald-600/30 bg-emerald-600/10 p-2 text-[8px] font-black uppercase tracking-wide text-emerald-300 transition-all hover:border-emerald-500/60 hover:bg-emerald-600/20 sm:rounded-xl sm:text-[10px]">
        <Building2 className="h-3.5 w-3.5 shrink-0" /> Vender propriedade
      </button>
    </div>
  );

  const renderManualBankActions = () => (
    <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
      <button onClick={() => { setBankActionType('RECEIVE'); setIsBankModalOpen(true); }} className="flex items-center justify-center gap-1 rounded-lg border border-blue-600/30 bg-blue-600/10 p-2.5 text-[8px] font-black uppercase leading-tight tracking-wide text-blue-400 transition-all hover:border-blue-500 hover:bg-blue-600/20 sm:gap-2 sm:rounded-xl sm:p-3 sm:text-[10px]">
        <Plus className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" /> RECEBER VALOR
      </button>
      <button onClick={() => { setBankActionType('PAY'); setIsBankModalOpen(true); }} className="flex items-center justify-center gap-1 rounded-lg border border-red-600/30 bg-red-600/10 p-2.5 text-[8px] font-black uppercase leading-tight tracking-wide text-red-500 transition-all hover:border-red-500 hover:bg-red-600/20 sm:gap-2 sm:rounded-xl sm:p-3 sm:text-[10px]">
        <Trash2 className="h-3.5 w-3.5 shrink-0 rotate-45 sm:h-4 sm:w-4" /> PAGAR VALOR
      </button>
    </div>
  );

  return (
    <div className="min-h-dvh overflow-x-hidden bg-[#020617] text-slate-100 md:min-h-screen">
      <PwaUpdateNotice />
      <LobbyActionToast message={lobbyConfirmation} />
      {(!startupReady || isEnteringRoom) && (
        <LoadingSplash message={isEnteringRoom ? 'Conectando e sincronizando os empresários…' : 'Carregando salas e empresários…'} />
      )}
      <AnimatePresence mode="wait">
        {screen === 'LOBBY' && (
          <motion.div key="lobby" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <ServerSelection
              rooms={rooms}
              onCreateRoom={handleCreateRoom}
              onJoinRoom={handleJoinRoom}
              onDeleteRoom={handleDeleteRoom}
              onOpenFamilyManager={() => setIsFamilyModalOpen(true)}
            />
          </motion.div>
        )}

        {screen === 'GAME' && (
          <motion.div
            key="game"
            initial={{ opacity: 0, scale: 1.1 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative min-h-dvh overflow-hidden p-2.5 sm:p-4 md:min-h-0 md:p-6 lg:p-8"
          >
            <div className="game-money-bg" aria-hidden="true">
              <span className="floating-note note-style-a" style={{ left: '4%', top: '10%', animationDelay: '0s', animationDuration: '12s' }}>💵</span>
              <span className="floating-note note-style-b" style={{ left: '18%', top: '78%', animationDelay: '1.2s', animationDuration: '14s' }}>💴</span>
              <span className="floating-note note-style-c" style={{ left: '33%', top: '22%', animationDelay: '2.6s', animationDuration: '13s' }}>💶</span>
              <span className="floating-note note-style-a" style={{ left: '47%', top: '70%', animationDelay: '0.8s', animationDuration: '15s' }}>💵</span>
              <span className="floating-note note-style-b" style={{ left: '62%', top: '16%', animationDelay: '3s', animationDuration: '12.5s' }}>💷</span>
              <span className="floating-note note-style-c" style={{ left: '76%', top: '64%', animationDelay: '1.8s', animationDuration: '14.5s' }}>💵</span>
              <span className="floating-note note-style-a" style={{ left: '88%', top: '30%', animationDelay: '2.2s', animationDuration: '13.5s' }}>💴</span>
              <span className="floating-note note-style-b" style={{ left: '12%', top: '46%', animationDelay: '3.6s', animationDuration: '16s' }}>💶</span>
              <span className="floating-note note-style-c" style={{ left: '56%', top: '44%', animationDelay: '4.1s', animationDuration: '12.8s' }}>💵</span>
              <span className="floating-note note-style-a" style={{ left: '70%', top: '84%', animationDelay: '2.9s', animationDuration: '15.2s' }}>💷</span>

              <span className="moving-coin coin-path-a" style={{ top: '18%', animationDelay: '0s', animationDuration: '11s' }}>🪙</span>
              <span className="moving-coin coin-path-b" style={{ top: '32%', animationDelay: '1.7s', animationDuration: '13s' }}>🪙</span>
              <span className="moving-coin coin-path-c" style={{ top: '52%', animationDelay: '0.9s', animationDuration: '12s' }}>🪙</span>
              <span className="moving-coin coin-path-a" style={{ top: '68%', animationDelay: '2.6s', animationDuration: '14s' }}>🪙</span>
              <span className="moving-coin coin-path-b" style={{ top: '82%', animationDelay: '3.2s', animationDuration: '10.5s' }}>🪙</span>
            </div>
            <header className="relative z-10 mx-auto mb-2.5 grid w-full max-w-[1600px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 rounded-2xl border border-slate-800/60 bg-slate-900/70 p-2 shadow-lg shadow-slate-950/20 backdrop-blur-xl sm:mb-4 sm:gap-3 sm:rounded-3xl sm:p-3 lg:px-4 md:w-[98vw]">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="shrink-0 rounded-xl bg-blue-600 p-2 shadow-[0_0_15px_rgba(37,99,235,0.4)]"><Wallet className="h-5 w-5" /></span>
                <div className="min-w-0">
                  <h1 className="text-sm font-black tracking-tight sm:text-lg">BANCO <span className="text-blue-400 italic">DIGITAL</span></h1>
                  <p className="truncate text-[10px] font-bold text-slate-400 sm:text-xs" title={rooms.find((room) => room.id === selectedRoomId)?.nome || 'Banco compartilhado'}>
                    {rooms.find((room) => room.id === selectedRoomId)?.nome || 'Banco compartilhado'} · {gameState.players.length} empresários
                  </p>
                </div>
              </div>
              <span className={`justify-self-end whitespace-nowrap rounded-full border px-2 py-1 text-[8px] font-black uppercase tracking-wide sm:text-[9px] ${isConnected ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-amber-500/30 bg-amber-500/10 text-amber-200'}`}>
                {isConnected ? '● Online' : '○ Reconectando'}
              </span>

              <div className="col-span-2 grid grid-cols-3 gap-1.5 sm:flex sm:items-center sm:justify-end sm:gap-2">
                {isBanker ? (
                  <button onClick={releaseBank} className="min-h-9 rounded-lg border border-amber-500/30 bg-amber-500/10 px-1.5 py-2 text-[8px] font-black uppercase leading-tight text-amber-200 hover:bg-amber-500/20 sm:rounded-xl sm:px-3 sm:text-[10px]">Liberar banco</button>
                ) : bankAvailable ? (
                  <button onClick={claimBank} className="min-h-9 rounded-lg border border-blue-500/40 bg-blue-600/20 px-1.5 py-2 text-[8px] font-black uppercase leading-tight text-blue-200 hover:bg-blue-600/40 sm:rounded-xl sm:px-3 sm:text-[10px]">Assumir banco</button>
                ) : (
                  <span className="flex min-h-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-950/60 px-1.5 py-2 text-center text-[8px] font-black uppercase leading-tight text-slate-400 sm:rounded-xl sm:px-3 sm:text-[9px]">Somente consulta</span>
                )}
                <button onClick={() => setIsAddPlayerModalOpen(true)} className="flex min-h-9 items-center justify-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-2 text-emerald-300 hover:bg-emerald-500/20 sm:rounded-xl sm:gap-2 sm:px-3" title="Adicionar empresário salvo">
                  <Plus className="h-4 w-4" /><span className="text-[8px] font-black uppercase sm:text-[10px]">Adicionar</span>
                </button>
                  <button
                    onClick={() => {

                      setScreen('LOBBY');
                      setIsEnteringRoom(false);
                      setSelectedRoomId(null);
                      setRoomToken(null);
                    }}
                    className="flex min-h-9 items-center justify-center rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-red-400 transition-all hover:border-red-500 hover:bg-red-500/20 hover:text-red-300 sm:rounded-xl sm:p-2.5 md:gap-2 md:px-3"
                    title="Sair da Sala"
                  >
                    <X className="h-5 w-5 shrink-0" strokeWidth={2.5} aria-hidden />
                    <span className="font-black uppercase text-[8px] sm:text-[10px]">Sair</span>
                  </button>
              </div>
            </header>

            {effectiveError && (
              <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="mx-auto mb-4 flex max-w-4xl items-center gap-3 rounded-2xl border border-red-500/50 bg-red-500/10 p-3 text-red-400 lg:max-w-5xl lg:p-4">
                <AlertCircle className="w-5 h-5" />
                <span className="font-bold uppercase text-xs tracking-widest">{effectiveError}</span>
              </motion.div>
            )}

            <main className="relative z-10 mx-auto grid w-full max-w-[1600px] grid-cols-1 items-start gap-2.5 px-0 pb-3 sm:gap-3 sm:px-1 md:grid-cols-2 md:gap-4 md:w-[98vw]">
                {/* 1. Empresários e saldos da partida */}
                <section className="min-w-0 md:col-span-2" aria-label="Empresários e saldos da partida">
                  <h2 className="mb-2 flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.18em] text-slate-400 sm:mb-3">
                    <Wallet className="h-4 w-4 text-blue-400" /> Empresários da partida
                    <span className="rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-[9px] text-slate-500">{gameState.players.length}</span>
                  </h2>
                  <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3 xl:grid-cols-4">
                  {[...gameState.players]
                    .sort((a, b) => b.saldo - a.saldo)
                    .map(p => (
                      <div key={p.id} className="bento-card group flex min-w-0 items-center justify-between gap-1 border-slate-800/50 bg-slate-900/40 p-2 transition-all hover:border-blue-500/30 sm:p-3">
                        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-950 text-base sm:h-9 sm:w-9 sm:text-lg">
                            <BusinessAvatar avatarId={p.avatar} className="h-5 w-5 sm:h-5 sm:w-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="mb-0.5 truncate text-[8px] font-black uppercase tracking-wide text-slate-500 sm:text-[9px]">
                              {p.nickname}
                            </p>
                            <p className="truncate text-xs font-black leading-none tracking-tight text-white sm:text-sm">R$ {p.saldo.toLocaleString()}</p>
                          </div>
                        </div>
                        {isBanker && <button onClick={() => { setSelectedSenderId(p.id); setSelectedRecipientId(null); setTransferAmount(''); setIsTransferModalOpen(true); }} className="shrink-0 rounded-lg border border-slate-800 bg-slate-950 p-2 transition-all group-hover:border-blue-500 group-hover:bg-blue-600" title="Movimentar saldo entre jogadores" aria-label={`Transferir saldo de ${p.nickname}`}>
                          <ArrowRightLeft className="h-3.5 w-3.5" />
                        </button>}
                      </div>
                    ))}
                  {gameState.players.length === 0 && <p className="col-span-full rounded-2xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-400">Adicione empresários salvos para iniciar esta partida. Cada empresário começa com R$ 25.000.</p>}
                  </div>
                </section>

                {/* 2. Painel de Ações do Banco */}
                <div className="bento-card border-slate-800/50 bg-slate-900/60 p-3 sm:p-4 md:col-span-2">
                  <h3 className="mb-2 flex items-center gap-2 text-[9px] font-black uppercase tracking-widest text-blue-500 sm:mb-3 sm:text-[10px]">
                    <Wallet className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> Banco
                  </h3>
                  {isBanker ? <div className="space-y-2 sm:space-y-2.5">
                    <div className="mx-auto w-full max-w-xl">
                      <label htmlFor="bank-player-select" className="mb-1.5 block text-center text-[9px] font-black uppercase tracking-[0.16em] text-slate-400">Empresário para as ações do banco</label>
                      <div className="relative">
                        <select id="bank-player-select" value={selectedBankPlayerId || ''} onChange={(event) => setSelectedBankPlayerId(event.target.value || null)} className="w-full appearance-none rounded-2xl border border-blue-500/25 bg-slate-950 px-4 py-3 pr-11 text-center text-sm font-bold text-white shadow-inner shadow-slate-950/60 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20">
                          <option value="">Selecione um empresário</option>
                          {gameState.players.map((player) => <option key={player.id} value={player.id}>{player.nickname}</option>)}
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-blue-300" aria-hidden="true" />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 md:hidden">
                      <button onClick={() => setMobileActionGroup('BANK')} aria-pressed={mobileActionGroup === 'BANK'} className={`rounded-lg border p-2 text-[9px] font-black uppercase tracking-wide transition-all ${mobileActionGroup === 'BANK' ? 'border-blue-500/50 bg-blue-600/20 text-blue-200' : 'border-slate-700 bg-slate-950 text-slate-400'}`}>
                        Banco
                      </button>
                      <button onClick={() => setMobileActionGroup('ASSETS')} aria-pressed={mobileActionGroup === 'ASSETS'} className={`rounded-lg border p-2 text-[9px] font-black uppercase tracking-wide transition-all ${mobileActionGroup === 'ASSETS' ? 'border-blue-500/50 bg-blue-600/20 text-blue-200' : 'border-slate-700 bg-slate-950 text-slate-400'}`}>
                        Imóveis
                      </button>
                    </div>
                    <div className="space-y-2 md:hidden">
                      {mobileActionGroup === 'BANK' ? <>{renderQuickActions()}{renderManualBankActions()}</> : renderAssetActions()}
                    </div>
                    <div className="hidden gap-4 md:grid md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] xl:gap-6">
                      <section className="min-w-0 space-y-2">
                        <h4 className="text-[9px] font-black uppercase tracking-widest text-slate-500">Banco</h4>
                        {renderQuickActions()}
                        {renderManualBankActions()}
                      </section>
                      <section className="min-w-0 space-y-2 border-l border-slate-700/70 pl-4 xl:pl-6">
                        <h4 className="text-[9px] font-black uppercase tracking-widest text-slate-500">Imóveis</h4>
                        {renderAssetActions()}
                      </section>
                    </div>
                  </div> : <p className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-sm text-slate-400">Você acompanha os saldos e as transações em tempo real. Somente a pessoa no controle do banco pode movimentar valores.</p>}
                </div>

                {/* 3. Registro de Ações */}
                <div className="bento-card relative flex max-h-[170px] flex-col overflow-hidden border-slate-800/50 bg-slate-900/40 p-3 sm:max-h-[220px] sm:p-4 md:col-span-2">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/5 rounded-full blur-3xl pointer-events-none" />

                  <div className="relative z-10 mb-2 flex items-center gap-2 text-blue-500">
                    <History className="h-4 w-4" />
                    <h3 className="text-[9px] font-black uppercase tracking-[0.2em]">Registro de Ações</h3>
                  </div>

                  <div className="custom-scrollbar relative z-10 flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto pr-1 sm:gap-2">
                    <AnimatePresence initial={false}>
                      {gameState.logs.map((log) => {
                        const isPositive = /Salário|Restituição|Recebimento|Venda de/.test(log.mensagem);
                        const isNegative = /Imposto|Pagamento|Prisão|Compra de| ➔ /.test(log.mensagem);

                        const colorStyle = isPositive
                          ? 'border-l-green-500/70 bg-gradient-to-r from-green-500/10 to-transparent text-green-300'
                          : isNegative
                            ? 'border-l-red-500/70 bg-gradient-to-r from-red-500/10 to-transparent text-red-300'
                            : 'border-l-blue-500/70 bg-gradient-to-r from-blue-500/10 to-transparent text-blue-300';

                        const dotColor = isPositive ? 'bg-green-400 shadow-[0_0_8px_rgba(74,222,128,0.8)]' : isNegative ? 'bg-red-400 shadow-[0_0_8px_rgba(248,113,113,0.8)]' : 'bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.8)]';

                        return (
                          <motion.div
                            key={log.id}
                            layout
                            initial={{ opacity: 0, x: 20, scale: 0.95 }}
                            animate={{ opacity: 1, x: 0, scale: 1 }}
                            transition={{ type: 'spring', stiffness: 200, damping: 20 }}
                            className={`border-l-4 rounded-r-lg border-y border-r border-y-slate-800/30 border-r-slate-800/30 p-2 backdrop-blur-sm shadow-sm sm:rounded-xl sm:p-3 ${colorStyle}`}
                          >
                            <div className="flex justify-between items-center mb-1.5">
                              <span className="text-[9px] text-slate-500 font-black tracking-widest">{new Date(log.criada_em).toLocaleTimeString()}</span>
                              <div className={`w-1.5 h-1.5 rounded-full animate-pulse ${dotColor}`} />
                            </div>
                            <p className="text-xs font-bold leading-relaxed tracking-tight">{log.mensagem}</p>
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </div>
                </div>
              </main>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {isTransferModalOpen && isBanker && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsTransferModalOpen(false)} className="absolute inset-0 bg-slate-950/90 backdrop-blur-md" />
            <motion.div initial={{ scale: 0.9, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0, y: 20 }} className="relative w-full max-w-sm bento-card bg-slate-900 border-blue-500/50 shadow-[0_0_50px_rgba(37,99,235,0.2)]">
              <h3 className="text-2xl font-black mb-6 uppercase tracking-tighter">Enviar <span className="text-blue-500">Saldo</span></h3>
              <div className="space-y-6">
                <div>
                  <label className="block text-[10px] font-black text-blue-400 uppercase tracking-widest mb-2">Origem</label>
                  <select value={selectedSenderId || ''} onChange={(e) => { setSelectedSenderId(e.target.value); if (e.target.value === selectedRecipientId) setSelectedRecipientId(null); }} className="mb-3 w-full bg-slate-950 border-2 border-slate-800 p-4 rounded-xl text-white font-bold outline-none focus:border-blue-600 transition-all">
                    <option value="">Selecione quem paga</option>
                    {gameState.players.map((player) => <option key={player.id} value={player.id}>{player.nickname} · R$ {player.saldo.toLocaleString()}</option>)}
                  </select>
                  <label className="block text-[10px] font-black text-blue-400 uppercase tracking-widest mb-2">Destinatário</label>
                  <select value={selectedRecipientId || ''} onChange={(e) => setSelectedRecipientId(e.target.value)} className="w-full bg-slate-950 border-2 border-slate-800 p-4 rounded-xl text-white font-bold outline-none focus:border-blue-600 transition-all">
                    <option value="">Selecione um empresário</option>
                    {gameState.players.filter(p => p.id !== selectedSenderId).map(p => (
                      <option key={p.id} value={p.id}>{p.nickname}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-black text-blue-400 uppercase tracking-widest mb-2">Quantidade de Créditos</label>
                  <input type="text" inputMode="decimal" value={transferAmount} onChange={(e) => setTransferAmount(e.target.value)} placeholder="0,00" className="w-full bg-slate-950 border-2 border-slate-800 p-5 rounded-2xl text-3xl font-black text-white outline-none focus:border-blue-600 transition-all text-center" />
                </div>
                <button onClick={() => { const val = parseMoneyInput(transferAmount); if (Number.isFinite(val) && val > 0 && selectedSenderId && selectedRecipientId) handleTransfer(val); }} className="w-full btn-primary py-5 text-lg font-black uppercase tracking-widest shadow-[0_10px_20px_rgba(37,99,235,0.3)]">
                  EFETUAR TRANSFERÊNCIA
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {isBankModalOpen && isBanker && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsBankModalOpen(false)} className="absolute inset-0 bg-slate-950/90 backdrop-blur-md" />
            <motion.div initial={{ scale: 0.9, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0, y: 20 }} className={`relative w-full max-w-sm bento-card bg-slate-900 border shadow-[0_0_50px_rgba(0,0,0,0.5)] ${bankActionType === 'PAY' ? 'border-red-500/50' : 'border-blue-500/50'}`}>
              <h3 className="text-2xl font-black mb-6 uppercase tracking-tighter">
                {bankActionType === 'PAY' ? 'Pagar ao Banco' : 'Receber do Banco'}
              </h3>
              <div className="space-y-6">
                <div>
                  <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-slate-400">Empresário</label>
                  <select value={selectedBankPlayerId || ''} onChange={(event) => setSelectedBankPlayerId(event.target.value || null)} className="w-full rounded-xl border-2 border-slate-800 bg-slate-950 p-4 font-bold text-white outline-none focus:border-blue-600">
                    <option value="">Selecione quem {bankActionType === 'PAY' ? 'vai pagar' : 'vai receber'}</option>
                    {gameState.players.map((player) => <option key={player.id} value={player.id}>{player.nickname} · R$ {player.saldo.toLocaleString()}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Valor da Transação</label>
                  <input type="text" inputMode="decimal" value={bankAmount} onChange={(e) => setBankAmount(e.target.value)} placeholder="0,00" className={`w-full bg-slate-950 border-2 border-slate-800 p-5 rounded-2xl text-3xl font-black outline-none transition-all text-center ${bankActionType === 'PAY' ? 'text-red-400 focus:border-red-600' : 'text-blue-400 focus:border-blue-600'}`} />
                </div>
                <button disabled={!selectedBankPlayerId || !Number.isFinite(parseMoneyInput(bankAmount)) || parseMoneyInput(bankAmount) <= 0} onClick={() => {
                  const val = parseMoneyInput(bankAmount);
                  if (val > 0) {
                    if (bankActionType === 'PAY') handleBankAction(-val, 'Pagamento ao Banco');
                    else handleBankAction(val, 'Recebimento do Banco');
                  }
                }} className={`w-full py-5 rounded-xl text-lg font-black uppercase tracking-widest text-white transition-all disabled:cursor-not-allowed disabled:opacity-40 ${bankActionType === 'PAY' ? 'bg-red-600 hover:bg-red-500 shadow-[0_10px_20px_rgba(220,38,38,0.3)]' : 'bg-blue-600 hover:bg-blue-500 shadow-[0_10px_20px_rgba(37,99,235,0.3)]'}`}>
                  CONFIRMAR
                </button>
              </div>
            </motion.div>
          </div>
        )}
        {assetModalAction && isBanker && (
          <div className="fixed inset-0 z-[55] flex items-center justify-center overflow-y-auto p-3 sm:p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setAssetModalAction(null)} className="absolute inset-0 bg-slate-950/90 backdrop-blur-md" />
            <motion.div initial={{ scale: 0.94, opacity: 0, y: 12 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.96, opacity: 0, y: 8 }} className="relative my-auto w-full max-w-sm rounded-2xl border border-blue-500/30 bg-slate-900 p-4 shadow-2xl sm:rounded-3xl sm:p-6">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-black uppercase tracking-tight text-white sm:text-xl">{assetTitle}</h3>
                  <p className="mt-1 text-[11px] text-slate-400">
                    A ação movimenta apenas o saldo; quantidades de casas, hotéis e propriedades são controladas no tabuleiro.
                  </p>
                </div>
                <button type="button" onClick={() => setAssetModalAction(null)} aria-label="Fechar modal" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"><X className="h-5 w-5" /></button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="mb-1.5 block text-[9px] font-black uppercase tracking-widest text-slate-400">Empresário</label>
                  <select value={selectedBankPlayerId || ''} onChange={(event) => setSelectedBankPlayerId(event.target.value || null)} className="w-full rounded-xl border-2 border-slate-800 bg-slate-950 p-3 text-sm font-bold text-white outline-none focus:border-blue-600">
                    <option value="">Selecione um empresário</option>
                    {gameState.players.map((player) => <option key={player.id} value={player.id}>{player.nickname}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-[9px] font-black uppercase tracking-widest text-slate-400">Quantidade</label>
                  <div className="flex items-stretch gap-2">
                    <button type="button" onClick={() => changeAssetQuantity(-1)} aria-label="Diminuir quantidade" className="flex w-12 shrink-0 items-center justify-center rounded-xl border-2 border-slate-800 bg-slate-950 text-slate-300 transition hover:border-blue-600 hover:text-white active:scale-95">
                      <Minus className="h-4 w-4" />
                    </button>
                    <input type="number" min={1} step={1} value={assetQuantity} onChange={(event) => setAssetQuantity(event.target.value)} className="min-w-0 flex-1 rounded-xl border-2 border-slate-800 bg-slate-950 p-3 text-center text-lg font-black text-white outline-none focus:border-blue-600" />
                    <button type="button" onClick={() => changeAssetQuantity(1)} aria-label="Aumentar quantidade" className="flex w-12 shrink-0 items-center justify-center rounded-xl border-2 border-slate-800 bg-slate-950 text-slate-300 transition hover:border-blue-600 hover:text-white active:scale-95">
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-[9px] font-black uppercase tracking-widest text-slate-400">Valor total</label>
                  <input type="text" inputMode="decimal" value={assetAmount} onChange={(event) => setAssetAmount(event.target.value)} placeholder="0,00" className={`w-full rounded-xl border-2 border-slate-800 bg-slate-950 p-3 text-lg font-black outline-none focus:border-blue-600 ${isAssetPurchase ? 'text-rose-300' : 'text-emerald-300'}`} />
                  <p className="mt-1.5 text-[10px] text-slate-500">Digite o total sem sinal. A compra debita e a venda credita. A quantidade fica apenas no registro; o app não controla o tabuleiro.</p>
                </div>
                <button disabled={!canSubmitAssetAction} onClick={handleAssetAction} className={`w-full rounded-xl py-3 text-xs font-black uppercase tracking-widest text-white transition-all disabled:cursor-not-allowed disabled:opacity-40 ${isAssetPurchase ? 'bg-rose-600 hover:bg-rose-500' : 'bg-emerald-600 hover:bg-emerald-500'}`}>
                  Confirmar {isAssetPurchase ? 'compra' : 'venda'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: Adicionar empresário salvo à partida */}
      <AnimatePresence>
        {isAddPlayerModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsAddPlayerModalOpen(false)} className="absolute inset-0 bg-slate-950/90 backdrop-blur-md" />
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="relative w-full max-w-md rounded-3xl border border-emerald-500/30 bg-slate-900 p-6 shadow-2xl">
              <h3 className="mb-2 text-xl font-black uppercase tracking-tight text-white">Adicionar empresário</h3>
              <p className="mb-5 text-xs text-slate-400">O empresário entra com o saldo inicial padrão de R$ 25.000.</p>
              <div className="max-h-[55vh] space-y-2 overflow-y-auto">
                {baseProfiles.filter((profile) => !gameState.players.some((player) => player.perfil_base_id === profile.id)).map((profile) => (
                  <button key={profile.id} onClick={() => void handleAddPlayer(profile.id)} disabled={gameState.players.length >= 8} className="flex w-full items-center justify-between rounded-xl border border-slate-700 bg-slate-950 p-4 text-left hover:border-emerald-500/60 disabled:opacity-40">
                    <span className="flex min-w-0 items-center gap-2 font-bold text-white"><BusinessAvatar avatarId={profile.avatar} className="h-4 w-4 shrink-0" /><span className="truncate">{profile.nickname}</span></span><span className="text-xs font-black text-emerald-300">+ R$ 25.000</span>
                  </button>
                ))}
                {baseProfiles.filter((profile) => !gameState.players.some((player) => player.perfil_base_id === profile.id)).length === 0 && <p className="p-5 text-center text-sm text-slate-400">Todos os empresários salvos já estão nesta partida.</p>}
              </div>
              <button onClick={() => setIsAddPlayerModalOpen(false)} className="mt-5 w-full rounded-xl border border-slate-700 py-3 text-xs font-black uppercase tracking-widest text-slate-300">Fechar</button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: Criar Sala */}
      <AnimatePresence>
        {isCreateRoomModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setIsCreateRoomModalOpen(false)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-xl"
            />
            <motion.div
              initial={{ scale: 0.85, opacity: 0, y: 30 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.85, opacity: 0, y: 30 }}
              transition={{ type: 'spring', stiffness: 260, damping: 22 }}
              className="relative w-full max-w-md rounded-3xl border border-blue-500/30 bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950/40 p-8 shadow-[0_0_80px_rgba(37,99,235,0.15)]"
            >
              {/* Glow de fundo decorativo */}
              <div className="absolute -top-10 -right-10 w-48 h-48 rounded-full bg-blue-600/10 blur-3xl pointer-events-none" />

              <div className="flex items-center gap-3 mb-8">
                <div className="w-12 h-12 rounded-2xl bg-blue-600 flex items-center justify-center shadow-[0_0_20px_rgba(37,99,235,0.5)]">
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
                </div>
                <div>
                  <h3 className="text-xl font-black tracking-tighter text-white">Nova Sala</h3>
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Configure sua partida</p>
                </div>
              </div>

              <div className="space-y-6 relative z-10">
                <div>
                  <label className="block text-[10px] font-black text-blue-400 uppercase tracking-widest mb-3">Nome da Sala</label>
                  <input
                    autoFocus
                    type="text"
                    value={newRoomName}
                    onChange={(e) => setNewRoomName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && confirmCreateRoom()}
                    placeholder="Ex: Familia Silva, Turma do Rolê..."
                    className="w-full bg-slate-950/80 border-2 border-slate-700 focus:border-blue-500 p-4 rounded-2xl text-lg font-bold text-white placeholder:text-slate-600 outline-none transition-all"
                  />
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => setIsCreateRoomModalOpen(false)}
                    className="flex-1 py-4 rounded-2xl border-2 border-slate-700 hover:border-slate-500 text-slate-400 hover:text-white font-black uppercase tracking-widest transition-all text-sm"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={confirmCreateRoom}
                    disabled={!newRoomName.trim()}
                    className="flex-1 py-4 rounded-2xl bg-blue-600 hover:bg-blue-500 disabled:opacity-30 disabled:cursor-not-allowed text-white font-black uppercase tracking-widest transition-all text-sm shadow-[0_0_20px_rgba(37,99,235,0.4)]"
                  >
                    Criar Sala 🚀
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: Confirmar Exclusão */}
      <AnimatePresence>
        {deleteConfirmId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => { if (!isDeletingRoom) setDeleteConfirmId(null); }}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-xl"
            />
            <motion.div
              initial={{ scale: 0.85, opacity: 0, y: 30 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.85, opacity: 0, y: 30 }}
              transition={{ type: 'spring', stiffness: 260, damping: 22 }}
              className="relative w-full max-w-sm rounded-3xl border border-red-500/30 bg-gradient-to-br from-slate-900 via-slate-900 to-red-950/30 p-8 shadow-[0_0_80px_rgba(220,38,38,0.1)]"
            >
              <div className="absolute -top-10 -right-10 w-48 h-48 rounded-full bg-red-600/10 blur-3xl pointer-events-none" />

              <div className="flex items-center gap-3 mb-6 relative z-10">
                <div className="w-12 h-12 rounded-2xl bg-red-500/20 border border-red-500/30 flex items-center justify-center">
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M8 7V5a2 2 0 012-2h4a2 2 0 012 2v2" /></svg>
                </div>
                <div>
                  <h3 className="text-xl font-black tracking-tighter text-white">Encerrar partida?</h3>
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Esta ação é irreversível</p>
                </div>
              </div>

              <p className="text-slate-400 text-sm mb-8 relative z-10 leading-relaxed">
                Os empresários e os logs desta partida serão <span className="text-red-400 font-bold">apagados permanentemente</span>. Os empresários salvos continuarão disponíveis para as próximas partidas.
              </p>

              {deleteRoomError && <p role="alert" className="relative z-10 mb-5 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm font-bold text-red-300">{deleteRoomError}</p>}

              <div className="flex gap-3 relative z-10">
                <button
                  onClick={() => { if (!isDeletingRoom) setDeleteConfirmId(null); }}
                  disabled={isDeletingRoom}
                  className="flex-1 py-4 rounded-2xl border-2 border-slate-700 hover:border-slate-500 text-slate-400 hover:text-white font-black uppercase tracking-widest transition-all text-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  onClick={confirmDeleteRoom}
                  disabled={isDeletingRoom}
                  className="flex-1 py-4 rounded-2xl bg-red-600 hover:bg-red-500 text-white font-black uppercase tracking-widest transition-all text-sm shadow-[0_0_20px_rgba(220,38,38,0.3)] disabled:cursor-wait disabled:opacity-60"
                >
                  {isDeletingRoom ? 'Excluindo...' : 'Finalizar partida'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Modal: Gerenciar Família */}
      <AnimatePresence>
        {isFamilyModalOpen && (
          <div className="fixed inset-0 z-[60] flex w-full max-w-[100dvw] items-center justify-center overflow-x-hidden overflow-y-auto overscroll-contain p-3 sm:p-4">
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setIsFamilyModalOpen(false)}
              className="absolute inset-0 bg-slate-950/90 backdrop-blur-xl"
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="bento-card relative max-h-[90dvh] w-full min-w-0 max-w-2xl overflow-x-hidden overflow-y-auto overscroll-contain rounded-2xl border-blue-500/30 bg-slate-900 p-4 sm:p-6 md:p-8"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-blue-600/10 blur-3xl md:-right-20 md:-top-20 md:h-64 md:w-64" />

              <div className="relative z-10 mb-6 flex min-w-0 items-start justify-between gap-3 sm:mb-8">
                <div className="min-w-0 flex-1 pr-1">
                  <h3 className="text-lg font-black uppercase leading-tight tracking-tighter text-white sm:text-xl md:text-2xl">
                    Jogadores da <span className="text-blue-500">Família</span>
                  </h3>
                  <p className="mt-1 text-[9px] font-bold uppercase tracking-widest text-slate-500 sm:text-[10px]">Empresários salvos para acesso rápido</p>
                </div>
                <button type="button" onClick={() => setIsFamilyModalOpen(false)} className="shrink-0 rounded-lg p-1 text-slate-500 transition-colors hover:bg-white/10 hover:text-white" aria-label="Fechar">
                  <X className="h-6 w-6" strokeWidth={2.25} aria-hidden />
                </button>
              </div>

              <div className="relative z-10 grid min-w-0 grid-cols-1 gap-6 md:grid-cols-2 md:gap-8">
                {/* Formulário Novo Empresário */}
                <div className="min-w-0 space-y-5 rounded-2xl border border-slate-800 bg-slate-950/50 p-4 sm:space-y-6 sm:rounded-3xl sm:p-6">
                  <h4 className="text-xs font-black text-blue-400 uppercase tracking-widest">Adicionar Novo Empresário</h4>
                  <div>
                    <label className="block text-[10px] text-slate-600 font-bold uppercase mb-2">Nickname</label>
                    <input
                      type="text"
                      value={newProfileName}
                      onChange={(e) => setNewProfileName(e.target.value)}
                      placeholder="Nome do jogador..."
                      className="w-full bg-slate-900 border-2 border-slate-800 p-3 rounded-xl text-white outline-none focus:border-blue-600 transition-all"
                    />
                  </div>
                  <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-blue-500/20 bg-blue-500/10">
                      <BusinessAvatar avatarId="briefcase" className="h-5 w-5" />
                    </span>
                    <span className="text-xs leading-relaxed text-slate-400">Um ícone profissional de negócios será escolhido automaticamente para cada empresário.</span>
                  </div>
                  <button
                    onClick={handleAddProfile}
                    className="w-full py-4 bg-blue-600 hover:bg-blue-500 text-white font-black uppercase text-xs tracking-widest rounded-xl transition-all shadow-[0_10px_20px_rgba(37,99,235,0.3)]"
                  >
                    Salvar Empresário
                  </button>
                </div>

                {/* Lista de Empresários */}
                <div className="custom-scrollbar min-w-0 space-y-3 overflow-x-hidden overflow-y-auto pr-1 sm:space-y-4 sm:pr-2 md:max-h-[400px]">
                  <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 sm:text-xs">Empresários Cadastrados ({baseProfiles.length})</h4>
                  {baseProfiles.map(profile => (
                    <div key={profile.id} className="group flex min-w-0 items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/50 p-3 transition-all hover:border-blue-500/30 sm:p-4">
                      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-950"><BusinessAvatar avatarId={profile.avatar} className="h-5 w-5 sm:h-6 sm:w-6" /></span>
                        <span className="min-w-0 truncate font-bold text-slate-200">{profile.nickname}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteProfile(profile.id)}
                        className="shrink-0 p-2 text-slate-600 opacity-100 transition-all hover:text-red-500 group-hover:text-red-400 md:opacity-0 md:group-hover:opacity-100"
                        aria-label={`Remover ${profile.nickname}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  {baseProfiles.length === 0 && (
                    <p className="text-center text-slate-600 text-xs py-10 italic">Nenhum empresário cadastrado ainda.</p>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <ActionCelebration confirmation={actionConfirmation} />
    </div>
  );
}
