import { memo } from 'react';
import { Landmark, LogOut } from 'lucide-react';

interface GameHeaderProps {
  roomName: string;
  isConnected: boolean;
  isBanker: boolean;
  bankAvailable: boolean;
  onClaimBank: () => void;
  onReleaseBank: () => void;
  onExit: () => void;
}

export const GameHeader = memo(({
  roomName,
  isConnected,
  isBanker,
  bankAvailable,
  onClaimBank,
  onReleaseBank,
  onExit
}: GameHeaderProps) => (
  <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2 px-4 pb-2 pt-3 sm:px-6 sm:pt-4">
    <div className="flex min-w-0 items-center gap-2.5">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#123f32] text-[#e7f5b8]">
        <Landmark className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <h1 className="truncate text-[17px] font-bold leading-tight tracking-[-0.02em] text-[#17231e]">
          {roomName}
        </h1>
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11.5px] font-medium text-[#59665e]">
          <span className="inline-flex items-center gap-1">
            <span
              className={`inline-block h-1.5 w-1.5 rounded-full ${isConnected ? 'bg-[#24865b]' : 'bg-amber-500'}`}
              aria-hidden="true"
            />
            {isConnected ? 'Online' : 'Reconectando'}
          </span>
          <span aria-hidden="true">·</span>
          {isBanker ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#dceee3] px-2 py-0.5 text-[10.5px] font-semibold text-[#123f32]">
              Você é o banco
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-[#e7e8de] px-2 py-0.5 text-[10.5px] font-semibold text-[#536057]">
              Somente consulta
            </span>
          )}
        </div>
      </div>
    </div>

    <div className="flex shrink-0 items-center gap-1.5">
      {isBanker ? (
        <button
          type="button"
          onClick={onReleaseBank}
          className="h-8 rounded-[10px] border border-[#d6d8cc] bg-white px-2.5 text-[11.5px] font-semibold text-[#3f4f45] transition-colors active:scale-[0.98] hover:bg-[#efefe8]"
        >
          Liberar banco
        </button>
      ) : bankAvailable ? (
        <button
          type="button"
          onClick={onClaimBank}
          className="h-8 rounded-[10px] bg-[#123f32] px-2.5 text-[11.5px] font-semibold text-white transition-colors active:scale-[0.98] hover:bg-[#19503f]"
        >
          Assumir banco
        </button>
      ) : null}
      <button
        type="button"
        onClick={onExit}
        aria-label="Sair da sala"
        className="inline-flex h-8 items-center gap-1 rounded-[10px] bg-[#e7e8de] px-2.5 text-[12px] font-semibold text-[#4d5c52] transition-colors active:scale-[0.98] hover:bg-[#dcddd1]"
      >
        <span>Sair</span>
        <LogOut className="h-3.5 w-3.5" strokeWidth={2.1} aria-hidden="true" />
      </button>
    </div>
  </header>
));

GameHeader.displayName = 'GameHeader';
