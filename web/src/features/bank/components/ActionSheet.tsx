import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowLeftRight, ArrowUp, Delete, History, Home, Minus, Plus, UserPlus, X } from 'lucide-react';
import type { AssetAction, GameSheetState, Player, TransactionLog } from '../bank.types';
import { BankruptStamp, isBankrupt } from '../bankruptcy';
import type { BaseProfile } from '../../lobby/lobby.types';
import { formatMoney, formatSignedMoney, getInitial, getPlayerTone, parseMoneyInput, parseTransactionLog } from './playerPalette';

interface ActionSheetProps {
  sheet: GameSheetState;
  players: Player[];
  logs: TransactionLog[];
  baseProfiles: BaseProfile[];
  onClose: () => void;
  onAdjustBalance: (playerId: string, amount: number, label: string) => void;
  onTransfer: (fromId: string, toId: string, amount: number) => void;
  onAdjustAssets: (playerId: string, action: AssetAction, quantity: number, amount: number) => void;
  onAddPlayer: (profileId: string) => Promise<void>;
}

const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'del'] as const;

const appendDigit = (current: string, key: string): string => {
  if (key === 'del') return current.slice(0, -1);
  if (key === ',' || key === '.') {
    if (current.includes(',')) return current;
    return current ? `${current},` : '0,';
  }
  if (!/^[0-9]$/.test(key)) return current;
  if (current === '0') return key;
  const [, decimals] = current.split(',');
  if (decimals !== undefined && decimals.length >= 2) return current;
  if (current.length >= 10) return current;
  return current + key;
};

const addIncrement = (current: string, delta: number): string => {
  const parsed = parseMoneyInput(current);
  const base = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  const next = Math.round((base + delta) * 100) / 100;
  return String(next).replace('.', ',');
};

export const ActionSheet = memo(({
  sheet,
  players,
  logs,
  baseProfiles,
  onClose,
  onAdjustBalance,
  onTransfer,
  onAdjustAssets,
  onAddPlayer
}: ActionSheetProps) => {
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>('');
  const [fromId, setFromId] = useState<string>('');
  const [toId, setToId] = useState<string>('');
  const [pickingOrigin, setPickingOrigin] = useState(true);
  const [amountInput, setAmountInput] = useState('');
  const [assetAction, setAssetAction] = useState<AssetAction>('BUY_PROPERTY');
  const [assetQty, setAssetQty] = useState(1);
  const [addingProfileId, setAddingProfileId] = useState<string | null>(null);

  const sortedPlayers = useMemo(
    () => [...players].sort((left, right) => left.nickname.localeCompare(right.nickname)),
    [players]
  );

  useEffect(() => {
    if (!sheet) return;
    setAmountInput('');
    setAssetQty(1);
    setAssetAction('BUY_PROPERTY');
    setAddingProfileId(null);
    setSelectedPlayerId('');
    setFromId('');
    setToId('');
    setPickingOrigin(true);
  }, [sheet]);

  const parsedAmount = parseMoneyInput(amountInput);
  const validAmount = Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0;

  const selectedPlayer = useMemo(
    () => sortedPlayers.find((p) => p.id === selectedPlayerId) ?? null,
    [sortedPlayers, selectedPlayerId]
  );
  const fromPlayer = useMemo(
    () => sortedPlayers.find((p) => p.id === fromId) ?? null,
    [sortedPlayers, fromId]
  );
  const toPlayer = useMemo(
    () => sortedPlayers.find((p) => p.id === toId) ?? null,
    [sortedPlayers, toId]
  );

  const isInsufficientTransfer = Boolean(
    sheet?.type === 'TRANSFER' && fromPlayer && validAmount > fromPlayer.saldo
  );

  const canConfirmManual = Boolean(sheet?.type === 'BANK_MANUAL' && selectedPlayer && validAmount > 0);
  const canConfirmTransfer = Boolean(
    sheet?.type === 'TRANSFER' && fromPlayer && toPlayer && fromPlayer.id !== toPlayer.id && validAmount > 0 && !isInsufficientTransfer
  );
  const canConfirmAsset = Boolean(sheet?.type === 'ASSETS' && selectedPlayer && assetQty >= 1 && validAmount > 0);

  const handleConfirm = useCallback(() => {
    if (!sheet) return;
    if (sheet.type === 'BANK_MANUAL' && canConfirmManual && selectedPlayer) {
      const signed = sheet.action === 'PAY' ? -validAmount : validAmount;
      const label = sheet.action === 'PAY' ? 'Pagamento ao Banco' : 'Recebimento do Banco';
      onAdjustBalance(selectedPlayer.id, signed, label);
      onClose();
      return;
    }
    if (sheet.type === 'TRANSFER' && canConfirmTransfer && fromPlayer && toPlayer) {
      onTransfer(fromPlayer.id, toPlayer.id, validAmount);
      onClose();
      return;
    }
    if (sheet.type === 'ASSETS' && canConfirmAsset && selectedPlayer) {
      const isPurchase = assetAction.startsWith('BUY_');
      onAdjustAssets(selectedPlayer.id, assetAction, assetQty, isPurchase ? -validAmount : validAmount);
      onClose();
    }
  }, [
    sheet,
    canConfirmManual,
    canConfirmTransfer,
    canConfirmAsset,
    selectedPlayer,
    fromPlayer,
    toPlayer,
    validAmount,
    assetAction,
    assetQty,
    onAdjustBalance,
    onTransfer,
    onAdjustAssets,
    onClose
  ]);

  useEffect(() => {
    if (!sheet) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (sheet.type === 'BANK_MANUAL' || sheet.type === 'TRANSFER' || sheet.type === 'ASSETS') {
        if (/^[0-9,.]$/.test(event.key)) {
          event.preventDefault();
          setAmountInput((prev) => appendDigit(prev, event.key));
        } else if (event.key === 'Backspace') {
          event.preventDefault();
          setAmountInput((prev) => appendDigit(prev, 'del'));
        } else if (event.key === 'Enter') {
          event.preventDefault();
          handleConfirm();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sheet, onClose, handleConfirm]);

  const parsedHistory = useMemo(
    () => (sheet?.type === 'HISTORY' ? logs.map(parseTransactionLog) : []),
    [sheet, logs]
  );

  const availableProfiles = useMemo(
    () => baseProfiles.filter((profile) => !players.some((player) => player.perfil_base_id === profile.id)),
    [baseProfiles, players]
  );

  if (!sheet) return null;

  const renderKeypadAndIncrements = () => (
    <>
      <div className="mt-2 grid grid-cols-4 gap-1.5">
        <button type="button" onClick={() => setAmountInput((v) => addIncrement(v, 100))} className="h-8 rounded-[9px] bg-[var(--bg-inc)] text-[12px] font-semibold text-[var(--bg-inc-fg)] active:scale-[0.97]">+100</button>
        <button type="button" onClick={() => setAmountInput((v) => addIncrement(v, 500))} className="h-8 rounded-[9px] bg-[var(--bg-inc)] text-[12px] font-semibold text-[var(--bg-inc-fg)] active:scale-[0.97]">+500</button>
        <button type="button" onClick={() => setAmountInput((v) => addIncrement(v, 1000))} className="h-8 rounded-[9px] bg-[var(--bg-inc)] text-[12px] font-semibold text-[var(--bg-inc-fg)] active:scale-[0.97]">+1.000</button>
        <button type="button" onClick={() => setAmountInput('')} className="h-8 rounded-[9px] bg-[var(--bg-pill)] text-[12px] font-semibold text-[var(--text-muted)] active:scale-[0.97]">Limpar</button>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {KEYPAD_KEYS.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setAmountInput((prev) => appendDigit(prev, key))}
            aria-label={key === 'del' ? 'Apagar dígito' : key}
            className="grid h-10 place-items-center rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] text-[17px] font-semibold text-[var(--text-main)] active:scale-[0.97] active:bg-[var(--bg-subtle)]"
          >
            {key === 'del' ? <Delete className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" /> : key}
          </button>
        ))}
      </div>
    </>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-4">
      <div
        className="overlay-enter fixed inset-0 bg-[var(--overlay)]"
        onClick={onClose}
        aria-hidden="true"
      />

      <section
        role="dialog"
        aria-modal="true"
        className="sheet-enter relative z-10 max-h-[92dvh] w-full overflow-y-auto overscroll-contain rounded-t-[26px] bg-[var(--bg-sheet)] px-4 pb-[max(18px,env(safe-area-inset-bottom))] pt-2.5 text-[var(--text-main)] shadow-[0_-12px_35px_rgba(0,0,0,0.18)] md:max-w-[440px] md:rounded-[24px] md:pb-5 md:pt-4"
      >
        <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-[var(--handle)] md:hidden" aria-hidden="true" />

        {sheet.type === 'FIXED' && (
          <>
            <div className="flex items-center gap-3">
              <div
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-[13px] ${
                  sheet.amount > 0 ? 'bg-[var(--pos-bg)] text-[var(--pos)]' : 'bg-[var(--neg-bg)] text-[var(--neg)]'
                }`}
              >
                {sheet.amount > 0 ? <ArrowDown className="h-5 w-5" /> : <ArrowUp className="h-5 w-5" />}
              </div>
              <div className="min-w-0">
                <p className="text-[12.5px] font-semibold text-[var(--text-muted)]">
                  {sheet.label.replace(/ \(Início\)$/, '')} · {sheet.amount > 0 ? 'Receber do banco' : 'Pagar ao banco'}
                </p>
                <h3 className="text-[22px] font-bold leading-tight tracking-[-0.03em]">
                  Qual empresário?
                </h3>
              </div>
              <button type="button" onClick={onClose} aria-label="Fechar" className="ml-auto grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--bg-pill)] text-[var(--text-muted)]">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="my-4 flex items-center justify-between rounded-[15px] bg-[var(--accent)] px-4 py-3.5 text-white">
              <div>
                <p className="text-[11.5px] text-[#c4d9ce]">Valor fixo</p>
                <strong className="mt-0.5 block text-[14.5px] font-bold">{sheet.subtitle}</strong>
              </div>
              <b className="text-[24px] font-bold tracking-[-0.03em] tabular-nums">
                {sheet.amount > 0 ? `+R$ ${formatMoney(sheet.amount)}` : `−R$ ${formatMoney(sheet.amount)}`}
              </b>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {sortedPlayers.map((player) => (
                <button
                  key={player.id}
                  type="button"
                  onClick={() => {
                    onAdjustBalance(player.id, sheet.amount, sheet.label);
                    onClose();
                  }}
                  className={'flex h-16 items-center gap-2.5 rounded-[14px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-left transition-transform active:scale-[0.97] hover:border-[var(--accent)]' + (isBankrupt(player.saldo) ? ' player-bankrupt rounded-[14px]' : '')}
                >
                  <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-[10px] text-[13px] font-bold ${getPlayerTone(player.id)}`}>
                    {getInitial(player.nickname)}
                  </span>
                  <div className="min-w-0">
                    {isBankrupt(player.saldo) ? (
                        <div className="bankrupt-heading">
                          <p className="truncate text-[14px] font-bold leading-tight bankrupt-name">{player.nickname}</p>
                          <BankruptStamp compact />
                        </div>
                      ) : (
                        <p className="truncate text-[14px] font-bold leading-tight text-[var(--text-main)]">{player.nickname}</p>
                      )}
                    <p className="truncate text-[11.5px] font-medium tabular-nums text-[var(--text-soft)]">
                      {formatSignedMoney(player.saldo)}
                    </p>
                  </div>
                </button>
              ))}
            </div>

            <p className="mt-3 text-center text-[12px] text-[var(--text-soft)]">
              Toque no empresário para {sheet.amount > 0 ? 'creditar' : 'debitar'} R$ {formatMoney(sheet.amount)}.
            </p>
            <button type="button" onClick={onClose} className="mt-3 h-11 w-full rounded-[13px] bg-[var(--bg-pill)] text-[14px] font-semibold text-[var(--text-main)]">
              Cancelar
            </button>
          </>
        )}

        {sheet.type === 'BANK_MANUAL' && (
          <>
            <div className="flex items-center gap-3">
              <div
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-[13px] ${
                  sheet.action === 'RECEIVE' ? 'bg-[var(--pos-bg)] text-[var(--pos)]' : 'bg-[var(--neg-bg)] text-[var(--neg)]'
                }`}
              >
                {sheet.action === 'RECEIVE' ? <ArrowDown className="h-5 w-5" /> : <ArrowUp className="h-5 w-5" />}
              </div>
              <div className="min-w-0">
                <p className="text-[12px] font-semibold text-[var(--text-muted)]">1. Empresário → 2. Valor</p>
                <h3 className="text-[21px] font-bold leading-tight tracking-[-0.03em]">
                  {sheet.action === 'PAY' ? 'Pagar ao banco' : 'Receber do banco'}
                </h3>
              </div>
              <button type="button" onClick={onClose} aria-label="Fechar" className="ml-auto grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--bg-pill)] text-[var(--text-muted)]">
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mb-1.5 mt-3.5 text-[12px] font-semibold text-[var(--text-muted)]">Qual empresário?</p>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
              {sortedPlayers.map((player) => {
                const active = player.id === selectedPlayerId;
                return (
                  <button
                    key={player.id}
                    type="button"
                    onClick={() => setSelectedPlayerId(player.id)}
                    className={`flex h-9 items-center justify-center gap-1.5 rounded-[10px] border px-2 text-[12px] font-semibold transition-colors ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                        : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-main)] hover:border-[#b7beb3]'
                    }`}
                  >
                    <span className={isBankrupt(player.saldo) ? 'truncate max-w-full bankrupt-name' : 'truncate'}>{player.nickname}</span>

                    {isBankrupt(player.saldo) && <BankruptStamp compact />}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex h-[58px] items-center justify-between rounded-[14px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5">
              <strong className="text-[26px] font-bold tracking-[-0.03em] tabular-nums">
                <span className="mr-1 text-[15px] font-medium text-[var(--text-muted)]">R$</span>
                {amountInput || '0'}
              </strong>
              <div className="text-right text-[11px] leading-snug text-[var(--text-soft)]">
                {selectedPlayer ? (
                  <>
                    <span>Saldo de {selectedPlayer.nickname} após</span>
                    <b className="block text-[12.5px] tabular-nums text-[var(--text-main)]">
                      {formatSignedMoney(
                        selectedPlayer.saldo + (sheet.action === 'PAY' ? -validAmount : validAmount)
                      )}
                    </b>
                  </>
                ) : (
                  <span>Escolha o empresário acima</span>
                )}
              </div>
            </div>

            {renderKeypadAndIncrements()}

            <button
              type="button"
              disabled={!canConfirmManual}
              onClick={handleConfirm}
              className="mt-3 h-12 w-full rounded-[14px] bg-[var(--accent)] text-[14px] font-bold text-white transition-transform active:scale-[0.98] disabled:opacity-40"
            >
              {selectedPlayer && validAmount > 0
                ? `${sheet.action === 'PAY' ? 'Debitar' : 'Creditar'} R$ ${formatMoney(validAmount)} · ${selectedPlayer.nickname}`
                : 'Confirmar operação'}
            </button>
          </>
        )}

        {sheet.type === 'TRANSFER' && (
          <>
            <div className="flex items-center gap-3">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[13px] bg-[var(--pos-bg)] text-[var(--pos)]">
                <ArrowLeftRight className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[12px] font-semibold text-[var(--text-muted)]">1. Origem → 2. Destino → 3. Valor</p>
                <h3 className="text-[21px] font-bold leading-tight tracking-[-0.03em]">Transferir saldo</h3>
              </div>
              <button type="button" onClick={onClose} aria-label="Fechar" className="ml-auto grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--bg-pill)] text-[var(--text-muted)]">
                <X className="h-4 w-4" />
              </button>
            </div>

            {fromPlayer && !pickingOrigin ? (
              <div className="mt-3.5 flex items-center gap-2.5 rounded-[13px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2">
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-[9px] text-[12px] font-bold ${getPlayerTone(fromPlayer.id)}`}>
                  {getInitial(fromPlayer.nickname)}
                </span>
                <div className="min-w-0">
                  <span className="block text-[11px] text-[var(--text-soft)]">Quem paga</span>
                  <b className="block truncate text-[13.5px] font-bold tabular-nums">
                    {fromPlayer.nickname} · {formatSignedMoney(fromPlayer.saldo)}
                  </b>
                </div>
                <button
                  type="button"
                  onClick={() => setPickingOrigin(true)}
                  className="ml-auto text-[12px] font-bold text-[var(--pos)]"
                >
                  Trocar
                </button>
              </div>
            ) : (
              <>
                <p className="mb-1.5 mt-3.5 text-[12px] font-semibold text-[var(--text-muted)]">Quem paga?</p>
                <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                  {sortedPlayers.map((player) => {
                    const active = player.id === fromId;
                    return (
                      <button
                        key={player.id}
                        type="button"
                        onClick={() => {
                          setFromId(player.id);
                          if (toId === player.id) setToId('');
                          setPickingOrigin(false);
                        }}
                        className={`flex h-9 items-center justify-center rounded-[10px] border px-2 text-[12px] font-semibold ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                            : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-main)]'
                        }`}
                      >
                        <span className={isBankrupt(player.saldo) ? 'truncate max-w-full bankrupt-name' : 'truncate'}>{player.nickname}</span>

                        {isBankrupt(player.saldo) && <BankruptStamp compact />}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            <p className="mb-1.5 mt-3 text-[12px] font-semibold text-[var(--text-muted)]">Quem recebe?</p>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
              {sortedPlayers
                .filter((player) => player.id !== fromId)
                .map((player) => {
                  const active = player.id === toId;
                  return (
                    <button
                      key={player.id}
                      type="button"
                      onClick={() => setToId(player.id)}
                      className={`flex h-9 items-center justify-center rounded-[10px] border px-2 text-[12px] font-semibold ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                          : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-main)]'
                      }`}
                    >
                      <span className={isBankrupt(player.saldo) ? 'truncate max-w-full bankrupt-name' : 'truncate'}>{player.nickname}</span>

                      {isBankrupt(player.saldo) && <BankruptStamp compact />}
                    </button>
                  );
                })}
            </div>

            <div className="mt-3 flex h-[58px] items-center justify-between rounded-[14px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5">
              <strong className="text-[26px] font-bold tracking-[-0.03em] tabular-nums">
                <span className="mr-1 text-[15px] font-medium text-[var(--text-muted)]">R$</span>
                {amountInput || '0'}
              </strong>
              <div className="text-right text-[11px] leading-snug text-[var(--text-soft)]">
                {fromPlayer ? (
                  isInsufficientTransfer ? (
                    <b className="text-[var(--neg)]">Saldo insuficiente</b>
                  ) : (
                    <>
                      <span>Saldo de {fromPlayer.nickname} após envio</span>
                      <b className="block text-[12.5px] tabular-nums text-[var(--text-main)]">
                        {formatSignedMoney(fromPlayer.saldo - validAmount)}
                      </b>
                    </>
                  )
                ) : (
                  <span>Escolha quem paga</span>
                )}
              </div>
            </div>

            {renderKeypadAndIncrements()}

            <button
              type="button"
              disabled={!canConfirmTransfer}
              onClick={handleConfirm}
              className="mt-3 h-12 w-full rounded-[14px] bg-[var(--accent)] text-[14px] font-bold text-white transition-transform active:scale-[0.98] disabled:opacity-40"
            >
              {fromPlayer && toPlayer && validAmount > 0
                ? `Transferir R$ ${formatMoney(validAmount)} para ${toPlayer.nickname}`
                : 'Efetuar transferência'}
            </button>
          </>
        )}

        {sheet.type === 'ASSETS' && (
          <>
            <div className="flex items-center gap-3">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[13px] bg-[var(--asset-bg)] text-[var(--asset-fg)]">
                <Home className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[12px] font-semibold text-[var(--text-muted)]">Casas e propriedades</p>
                <h3 className="text-[21px] font-bold leading-tight tracking-[-0.03em]">Imóveis</h3>
              </div>
              <button type="button" onClick={onClose} aria-label="Fechar" className="ml-auto grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--bg-pill)] text-[var(--text-muted)]">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-1.5">
              {(
                [
                  ['BUY_PROPERTY', 'Comprar imóvel'],
                  ['SELL_PROPERTY', 'Vender imóvel'],
                  ['BUY_HOUSE', 'Comprar casa'],
                  ['SELL_HOUSE', 'Vender casa']
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setAssetAction(value)}
                  className={`h-9 rounded-[10px] border text-[12px] font-semibold ${
                    assetAction === value
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                      : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-main)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <p className="mb-1.5 mt-3 text-[12px] font-semibold text-[var(--text-muted)]">Qual empresário?</p>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
              {sortedPlayers.map((player) => {
                const active = player.id === selectedPlayerId;
                return (
                  <button
                    key={player.id}
                    type="button"
                    onClick={() => setSelectedPlayerId(player.id)}
                    className={`flex h-9 items-center justify-center rounded-[10px] border px-2 text-[12px] font-semibold ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                        : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-main)]'
                    }`}
                  >
                    <span className={isBankrupt(player.saldo) ? 'truncate max-w-full bankrupt-name' : 'truncate'}>{player.nickname}</span>

                    {isBankrupt(player.saldo) && <BankruptStamp compact />}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex items-center justify-between rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2">
              <span className="text-[12.5px] font-semibold text-[var(--text-muted)]">Quantidade</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAssetQty((q) => Math.max(1, q - 1))}
                  aria-label="Diminuir quantidade"
                  className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--bg-pill)] text-[var(--text-main)]"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-8 text-center text-[15px] font-bold tabular-nums">{assetQty}</span>
                <button
                  type="button"
                  onClick={() => setAssetQty((q) => Math.min(99, q + 1))}
                  aria-label="Aumentar quantidade"
                  className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--bg-pill)] text-[var(--text-main)]"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-2.5 flex h-[56px] items-center justify-between rounded-[14px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5">
              <strong className="text-[25px] font-bold tracking-[-0.03em] tabular-nums">
                <span className="mr-1 text-[15px] font-medium text-[var(--text-muted)]">R$</span>
                {amountInput || '0'}
              </strong>
              <div className="text-right text-[11px] leading-snug text-[var(--text-soft)]">
                {selectedPlayer ? (
                  <>
                    <span>Saldo de {selectedPlayer.nickname} após</span>
                    <b className="block text-[12.5px] tabular-nums text-[var(--text-main)]">
                      {formatSignedMoney(
                        selectedPlayer.saldo + (assetAction.startsWith('BUY_') ? -validAmount : validAmount)
                      )}
                    </b>
                  </>
                ) : (
                  <span>Valor total da operação</span>
                )}
              </div>
            </div>

            {renderKeypadAndIncrements()}

            <p className="mt-2 text-center text-[11px] text-[var(--text-soft)]">
              Movimenta apenas o saldo; quantidades ficam registradas no histórico.
            </p>

            <button
              type="button"
              disabled={!canConfirmAsset}
              onClick={handleConfirm}
              className="mt-2.5 h-12 w-full rounded-[14px] bg-[var(--accent)] text-[14px] font-bold text-white transition-transform active:scale-[0.98] disabled:opacity-40"
            >
              {assetAction.startsWith('BUY_') ? 'Confirmar compra' : 'Confirmar venda'}
            </button>
          </>
        )}

        {sheet.type === 'HISTORY' && (
          <>
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-[var(--bg-inc)] text-[var(--accent-soft-fg)]">
                <History className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[12px] font-semibold text-[var(--text-muted)]">Registro completo</p>
                <h3 className="text-[20px] font-bold leading-tight tracking-[-0.02em]">
                  Movimentações ({logs.length})
                </h3>
              </div>
              <button type="button" onClick={onClose} aria-label="Fechar" className="ml-auto grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--bg-pill)] text-[var(--text-muted)]">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 max-h-[58dvh] overflow-y-auto rounded-[15px] border border-[var(--border)] bg-[var(--bg-surface)] px-3">
              {parsedHistory.length === 0 ? (
                <p className="py-8 text-center text-[13px] text-[var(--text-soft)]">
                  Nenhuma movimentação registrada nesta partida.
                </p>
              ) : (
                parsedHistory.map((tx, index) => (
                  <div
                    key={tx.id}
                    className={`flex min-h-[44px] items-center gap-2.5 py-2 text-[12.5px] ${
                      index < parsedHistory.length - 1 ? 'border-b border-[var(--border-soft)]' : ''
                    }`}
                  >
                    <span
                      className={`grid h-6 w-6 shrink-0 place-items-center rounded-[7px] ${
                        tx.kind === 'in'
                          ? 'bg-[var(--pos-bg)] text-[var(--pos)]'
                          : tx.kind === 'out'
                            ? 'bg-[var(--neg-bg)] text-[var(--neg)]'
                            : 'bg-[var(--transfer-bg)] text-[var(--text-muted)]'
                      }`}
                    >
                      {tx.kind === 'in' ? (
                        <ArrowDown className="h-3.5 w-3.5" />
                      ) : tx.kind === 'out' ? (
                        <ArrowUp className="h-3.5 w-3.5" />
                      ) : (
                        <ArrowLeftRight className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1 font-medium text-[var(--text-main)]">{tx.summary}</span>
                    <span className="shrink-0 text-[11px] tabular-nums text-[var(--text-soft)]">{tx.timeText}</span>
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

            <button type="button" onClick={onClose} className="mt-4 h-11 w-full rounded-[13px] bg-[var(--bg-pill)] text-[14px] font-semibold text-[var(--text-main)]">
              Fechar
            </button>
          </>
        )}

        {sheet.type === 'ADD_PLAYER' && (
          <>
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-[var(--pos-bg)] text-[var(--pos)]">
                <UserPlus className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[12px] font-semibold text-[var(--text-muted)]">Saldo inicial de R$ 25.000</p>
                <h3 className="text-[20px] font-bold leading-tight tracking-[-0.02em]">Adicionar empresário</h3>
              </div>
              <button type="button" onClick={onClose} aria-label="Fechar" className="ml-auto grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--bg-pill)] text-[var(--text-muted)]">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 max-h-[52dvh] space-y-2 overflow-y-auto">
              {availableProfiles.map((profile) => (
                <button
                  key={profile.id}
                  type="button"
                  disabled={players.length >= 8 || addingProfileId !== null}
                  onClick={async () => {
                    setAddingProfileId(profile.id);
                    try {
                      await onAddPlayer(profile.id);
                      onClose();
                    } finally {
                      setAddingProfileId(null);
                    }
                  }}
                  className="flex w-full items-center justify-between rounded-[14px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-3 text-left transition-transform active:scale-[0.98] hover:border-[var(--accent)] disabled:opacity-45"
                >
                  <span className="flex items-center gap-2.5">
                    <span className={`grid h-8 w-8 place-items-center rounded-[10px] text-[13px] font-bold ${getPlayerTone(profile.id)}`}>
                      {getInitial(profile.nickname)}
                    </span>
                    <span className="text-[14px] font-bold text-[var(--text-main)]">{profile.nickname}</span>
                  </span>
                  <span className="text-[12px] font-bold tabular-nums text-[var(--pos)]">
                    {addingProfileId === profile.id ? 'Entrando...' : '+ R$ 25.000'}
                  </span>
                </button>
              ))}
              {availableProfiles.length === 0 && (
                <p className="rounded-[14px] border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 text-center text-[13px] text-[var(--text-muted)]">
                  Todos os empresários salvos já estão nesta partida.
                </p>
              )}
            </div>

            <button type="button" onClick={onClose} className="mt-4 h-11 w-full rounded-[13px] bg-[var(--bg-pill)] text-[14px] font-semibold text-[var(--text-main)]">
              Fechar
            </button>
          </>
        )}
      </section>
    </div>
  );
});

ActionSheet.displayName = 'ActionSheet';
