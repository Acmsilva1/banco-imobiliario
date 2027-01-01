import { memo } from 'react';
import { AlertCircle, Check } from 'lucide-react';
import type { ActionConfirmation } from '../bank.types';

interface TopToastProps {
  confirmation: ActionConfirmation | null;
}

export const TopToast = memo(({ confirmation }: TopToastProps) => {
  if (!confirmation) return null;

  const isError = confirmation.kind === 'error';

  return (
    <div
      key={confirmation.id}
      role="status"
      aria-live="polite"
      className="toast-enter pointer-events-none fixed left-1/2 top-3 z-[75] flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-[0_6px_20px_rgba(20,45,32,0.14)]"
      style={{
        backgroundColor: isError ? '#fef2f2' : '#ffffff',
        borderColor: isError ? '#fecaca' : '#cfe4d6',
        color: isError ? '#991b1b' : '#174c37'
      }}
    >
      <span
        className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full"
        style={{
          backgroundColor: isError ? '#fee2e2' : '#d9f2e3',
          color: isError ? '#b91c1c' : '#147348'
        }}
        aria-hidden="true"
      >
        {isError ? <AlertCircle className="h-3 w-3" strokeWidth={2.6} /> : <Check className="h-3 w-3" strokeWidth={3} />}
      </span>
      <span className="truncate">{confirmation.message}</span>
    </div>
  );
});

TopToast.displayName = 'TopToast';
