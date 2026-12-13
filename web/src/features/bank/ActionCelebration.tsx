import { AnimatePresence, motion } from 'framer-motion';
import type { ActionConfirmation } from './bank.types';

interface ActionCelebrationProps {
  confirmation: ActionConfirmation | null;
}

export function ActionCelebration({ confirmation }: ActionCelebrationProps) {
  const amount = confirmation?.amount ?? 0;
  const coinsOnly = amount <= 2000;
  const pieces = Array.from({ length: coinsOnly ? 7 : 12 }, (_, index) => ({
    id: index,
    symbol: coinsOnly || index % 3 !== 0 ? '🪙' : '💵',
    left: 8 + ((index * 29) % 84),
    drift: ((index % 5) - 2) * 16,
    rotation: ((index % 3) - 1) * 90,
    delay: (index % 6) * 0.045
  }));
  const title = confirmation?.kind === 'receipt'
    ? 'Recebimento confirmado'
    : confirmation?.kind === 'payment'
      ? 'Pagamento confirmado'
      : 'Transferência concluída';
  const accent = confirmation?.kind === 'payment'
    ? 'border-rose-400/40 text-rose-100'
    : 'border-emerald-400/40 text-emerald-100';
  const formattedAmount = amount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  return (
    <AnimatePresence>
      {confirmation && (
        <motion.div
          key={confirmation.id}
          className="pointer-events-none fixed inset-0 z-[80] flex items-end justify-center overflow-hidden px-4 pb-8 sm:pb-10"
          aria-live="polite"
          aria-atomic="true"
        >
          {pieces.map((piece) => (
            <motion.span
              key={`${confirmation.id}-${piece.id}`}
              aria-hidden="true"
              className="absolute bottom-24 select-none text-2xl drop-shadow-lg sm:text-3xl"
              style={{ left: `${piece.left}%` }}
              initial={{ opacity: 0, y: 12, x: 0, rotate: 0, scale: 0.45 }}
              animate={{
                opacity: [0, 1, 0],
                y: [12, -72 - (piece.id % 4) * 16, -155 - (piece.id % 3) * 18],
                x: [0, piece.drift, piece.drift * 1.8],
                rotate: [0, piece.rotation, piece.rotation * 1.5],
                scale: [0.45, 1, 0.65]
              }}
              transition={{ duration: 1.35, delay: piece.delay, ease: 'easeOut' }}
            >
              {piece.symbol}
            </motion.span>
          ))}

          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className={`relative flex w-full max-w-md items-center gap-3 rounded-2xl border bg-slate-950/95 p-3 shadow-[0_16px_50px_rgba(0,0,0,0.55)] backdrop-blur-xl sm:gap-4 sm:p-4 ${accent}`}
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10 text-xl" aria-hidden="true">
              {confirmation.kind === 'payment' ? '💸' : confirmation.kind === 'receipt' ? '💰' : '🔁'}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[9px] font-black uppercase tracking-[0.18em] text-white/65">{title}</span>
              <span className="block truncate text-xs font-bold text-white sm:text-sm">{confirmation.message}</span>
            </span>
            <span className="shrink-0 text-sm font-black tabular-nums sm:text-base">{formattedAmount}</span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
