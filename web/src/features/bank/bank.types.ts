export interface Player {
  id: string;
  partida_id: string;
  nickname: string;
  avatar: string;
  saldo: number;
  is_admin: boolean;
  perfil_base_id?: string;
}

export interface GameState {
  players: Player[];
  logs: TransactionLog[];
  version?: number;
}

export interface TransferPayload {
  fromId: string;
  toId: string;
  amount: number;
  partidaId: string;
  clientTxId?: string;
}

export type AssetAction = 'BUY_HOUSE' | 'SELL_HOUSE' | 'BUY_PROPERTY' | 'SELL_PROPERTY';

export interface TransactionLog {
  id: string;
  partida_id: string;
  mensagem: string;
  criada_em: string;
}

export interface ActionConfirmation {
  id: string;
  kind: 'payment' | 'receipt' | 'transfer' | 'error';
  message: string;
  amount?: number;
}

export type GameSheetState =
  | null
  | { type: 'FIXED'; label: string; subtitle: string; amount: number }
  | { type: 'BANK_MANUAL'; action: 'PAY' | 'RECEIVE' }
  | { type: 'TRANSFER' }
  | { type: 'ASSETS' }
  | { type: 'HISTORY' }
  | { type: 'ADD_PLAYER' };
