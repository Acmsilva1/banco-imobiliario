import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2 } from 'lucide-react';

interface LobbyActionToastProps {
  message: string | null;
}

export function LobbyActionToast({ message }: LobbyActionToastProps) {
  return (
    <AnimatePresence>
      {message && (
        <motion.div
          key={message}
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: -18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.98 }}
          transition={{ type: 'spring', stiffness: 420, damping: 30 }}
          className="pointer-events-none fixed inset-x-0 top-4 z-[110] mx-auto flex w-[calc(100%-2rem)] max-w-md items-center gap-3 rounded-2xl border border-emerald-400/40 bg-slate-950/95 p-4 text-emerald-100 shadow-[0_16px_50px_rgba(0,0,0,0.55)] backdrop-blur-xl sm:top-6"
        >
          <CheckCircle2 aria-hidden="true" className="h-6 w-6 shrink-0 text-emerald-400" />
          <span className="text-sm font-bold">{message}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
