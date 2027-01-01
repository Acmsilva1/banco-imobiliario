export interface Player {
  id: string;
  partida_id: string;
  nickname: string;
  avatar: string;
  saldo: number;
  is_admin: boolean;
  perfil_base_id?: string;
}

export interface Room {
  id: string;
  nome: string;
  codigo_sala: string;
  status: 'LOBBY' | 'EM_CURSO' | 'FINALIZADA';
  capital_inicial: number;
  players_count: number;
}

export interface Transaction {
  id: string;
  partida_id: string;
  mensagem: string;
  criada_em: string;
  ator_id: string | null;
}

export interface GameStatePayload {
  players: Player[];
  logs: Transaction[];
  version: number;
}

export interface TransferPayload {
  fromId: string;
  toId: string;
  amount: number;
  partidaId: string;
  clientTxId?: string;
}

export interface AdjustmentPayload {
  playerId: string;
  amount: number;
  label: string;
  partidaId: string;
  clientTxId?: string;
}

export type AssetAction = 'BUY_HOUSE' | 'SELL_HOUSE' | 'BUY_PROPERTY' | 'SELL_PROPERTY';

export interface AssetAdjustmentPayload {
  playerId: string;
  action: AssetAction;
  quantity: number;
  amount: number;
  partidaId: string;
  clientTxId?: string;
}
