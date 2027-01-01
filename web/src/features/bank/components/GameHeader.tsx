import { memo } from 'react';
import { Landmark, LogOut, Moon, Sun } from 'lucide-react';
import type { AppTheme } from '../../../shared/useTheme';

interface GameHeaderProps {
  roomName: string;
  isConnected: boolean;
  isBanker: boolean;
  bankAvailable: boolean;
  theme: AppTheme;
  onToggleTheme: () => void;
  onClaimBank: () => void;
  onReleaseBank: () => void;
  onExit: () => void;
}

export const GameHeader = memo(({
  roomName,
  isConnected,
  isBanker,
  bankAvailable,
  theme,
  onToggleTheme,
  onClaimBank,
  onReleaseBank,
  onExit
}: GameHeaderProps) => (
  <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2 px-4 pb-2 pt-3 sm:px-6 sm:pt-4">
    <div className="flex min-w-0 items-center gap-2.5">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--accent)] text-[var(--accent-logo-fg)]">
        <Landmark className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <h1 className="truncate text-[17px] font-bold leading-tight tracking-[-0.02em] text-[var(--text-main)]">
          {roomName}
        </h1>
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11.5px] font-medium text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1">
            <span
              className={`inline-block h-1.5 w-1.5 rounded-full ${isConnected ? 'bg-[#24865b]' : 'bg-amber-500'}`}
              aria-hidden="true"
            />
            {isConnected ? 'Online' : 'Reconectando'}
          </span>
          <span aria-hidden="true">·</span>
          {isBanker ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft-bg)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--accent-soft-fg)]">
              Você é o banco
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-[var(--bg-pill)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--text-muted)]">
              Somente consulta
            </span>
          )}
        </div>
      </div>
    </div>

    <div className="flex shrink-0 items-center gap-1.5">
      <button
        type="button"
        onClick={onToggleTheme}
        aria-label={theme === 'dark' ? 'Mudar para modo claro' : 'Mudar para modo escuro'}
        title={theme === 'dark' ? 'Modo claro' : 'Modo escuro'}
        className="grid h-8 w-8 place-items-center rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-main)] transition-colors active:scale-[0.97] hover:bg-[var(--bg-subtle)]"
      >
        {theme === 'dark' ? (
          <Sun className="h-4 w-4 text-amber-300" strokeWidth={2.1} aria-hidden="true" />
        ) : (
          <Moon className="h-4 w-4 text-[#425047]" strokeWidth={2.1} aria-hidden="true" />
        )}
      </button>
      {isBanker ? (
        <button
          type="button"
          onClick={onReleaseBank}
          className="h-8 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-[11.5px] font-semibold text-[var(--text-main)] transition-colors active:scale-[0.98] hover:bg-[var(--bg-subtle)]"
        >
          Liberar banco
        </button>
      ) : bankAvailable ? (
        <button
          type="button"
          onClick={onClaimBank}
          className="h-8 rounded-[10px] bg-[var(--accent)] px-2.5 text-[11.5px] font-semibold text-[var(--accent-fg)] transition-colors active:scale-[0.98] hover:bg-[var(--accent-hover)]"
        >
          Assumir banco
        </button>
      ) : null}
      <button
        type="button"
        onClick={onExit}
        aria-label="Sair da sala"
        className="inline-flex h-8 items-center gap-1 rounded-[10px] bg-[var(--bg-pill)] px-2.5 text-[12px] font-semibold text-[var(--text-muted)] transition-colors active:scale-[0.98] hover:bg-[var(--bg-pill-hover)]"
      >
        <span className="hidden xs:inline sm:inline">Sair</span>
        <LogOut className="h-3.5 w-3.5" strokeWidth={2.1} aria-hidden="true" />
      </button>
    </div>
  </header>
));

GameHeader.displayName = 'GameHeader';
