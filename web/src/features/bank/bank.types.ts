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
}

export interface TransferPayload {
  fromId: string;
  toId: string;
  amount: number;
  partidaId: string;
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
  kind: 'payment' | 'receipt' | 'transfer';
  message: string;
  amount: number;
}
