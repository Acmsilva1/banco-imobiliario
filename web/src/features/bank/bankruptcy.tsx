export const isBankrupt = (saldo: number): boolean => saldo <= 0;

export const BankruptStamp = ({ compact = false }: { compact?: boolean }) => (
  <span
    className={compact ? 'bankrupt-stamp bankrupt-stamp--compact' : 'bankrupt-stamp'}
    title="Falido: saldo igual ou menor que zero"
  >
    FALIDO
  </span>
);
