import { TopToast } from './components/TopToast';
import type { ActionConfirmation } from './bank.types';

interface ActionCelebrationProps {
  confirmation: ActionConfirmation | null;
}

export function ActionCelebration({ confirmation }: ActionCelebrationProps) {
  return <TopToast confirmation={confirmation} />;
}
