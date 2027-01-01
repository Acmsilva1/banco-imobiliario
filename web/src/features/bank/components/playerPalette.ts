import type { TransactionLog } from '../bank.types';

const TONES = [
  'bg-[#dceee3] text-[#176348]',
  'bg-[#f7e6cc] text-[#94601d]',
  'bg-[#e2e8f7] text-[#3c5591]',
  'bg-[#f4dfdc] text-[#a0443c]',
  'bg-[#eae2f3] text-[#72508e]',
  'bg-[#d9eeee] text-[#246f70]',
  'bg-[#eeeacb] text-[#756b20]',
  'bg-[#e5e9f5] text-[#3d548c]'
] as const;

export const getPlayerTone = (seed: string): string => {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return TONES[hash % TONES.length];
};

export const getInitial = (nickname: string): string =>
  (nickname.trim().charAt(0) || '?').toLocaleUpperCase('pt-BR');

export const formatMoney = (value: number): string =>
  Math.abs(value).toLocaleString('pt-BR', { maximumFractionDigits: 2 });

export const formatSignedMoney = (value: number): string => {
  if (value < 0) return `−R$ ${formatMoney(value)}`;
  return `R$ ${formatMoney(value)}`;
};

export const parseMoneyInput = (value: string): number => {
  const normalized = value.trim().replace(/\s/g, '');
  if (!normalized) return Number.NaN;
  return Number(normalized.includes(',') ? normalized.replace(/\./g, '').replace(',', '.') : normalized);
};

export interface ParsedTransaction {
  id: string;
  kind: 'in' | 'out' | 'transfer';
  summary: string;
  valueText: string;
  timeText: string;
}

export const parseTransactionLog = (log: TransactionLog): ParsedTransaction => {
  const timeText = new Date(log.criada_em).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit'
  });

  const transferMatch = log.mensagem.match(/^(.+?)\s*➔\s*(.+?):\s*R\$\s*([\d.,]+)$/);
  if (transferMatch) {
    return {
      id: log.id,
      kind: 'transfer',
      summary: `${transferMatch[1]} → ${transferMatch[2]}`,
      valueText: `R$ ${transferMatch[3]}`,
      timeText
    };
  }

  const bankMatch = log.mensagem.match(/^(.+?):\s*(.+?)\s*\(([+-])?([\d.,]+)\)$/);
  if (bankMatch) {
    const rawLabel = bankMatch[1].replace(/ \(Início\)$/, '');
    const player = bankMatch[2];
    const sign = bankMatch[3] || '+';
    const num = bankMatch[4];
    const isIn = sign === '+';
    return {
      id: log.id,
      kind: isIn ? 'in' : 'out',
      summary: `${rawLabel} · ${player}`,
      valueText: `${isIn ? '+' : '−'}R$ ${num}`,
      timeText
    };
  }

  const isPositive = /Salário|Restituição|Recebimento|Venda de/.test(log.mensagem);
  const isNegative = /Imposto|Pagamento|Prisão|Compra de/.test(log.mensagem);
  return {
    id: log.id,
    kind: isPositive ? 'in' : isNegative ? 'out' : 'transfer',
    summary: log.mensagem,
    valueText: '',
    timeText
  };
};
