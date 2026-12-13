import { Building, Building2, Briefcase, Coins, FileText, Home, KeyRound, Landmark, Receipt, Wallet, type LucideIcon } from 'lucide-react';

const avatars: Record<string, { Icon: LucideIcon; tone: string }> = {
  building: { Icon: Building2, tone: 'text-sky-300' },
  briefcase: { Icon: Briefcase, tone: 'text-blue-300' },
  landmark: { Icon: Landmark, tone: 'text-amber-300' },
  property: { Icon: Home, tone: 'text-emerald-300' },
  key: { Icon: KeyRound, tone: 'text-yellow-300' },
  contract: { Icon: FileText, tone: 'text-indigo-300' },
  coins: { Icon: Coins, tone: 'text-amber-300' },
  receipt: { Icon: Receipt, tone: 'text-rose-300' },
  wallet: { Icon: Wallet, tone: 'text-teal-300' },
  portfolio: { Icon: Building, tone: 'text-violet-300' }
};

interface BusinessAvatarProps {
  avatarId: string;
  className?: string;
}

export const BusinessAvatar = ({ avatarId, className = 'h-5 w-5' }: BusinessAvatarProps) => {
  const { Icon, tone } = avatars[avatarId] ?? avatars.briefcase;
  return <Icon aria-hidden="true" className={`${tone} ${className}`} strokeWidth={1.8} />;
};
