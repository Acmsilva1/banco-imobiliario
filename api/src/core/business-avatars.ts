import { randomInt } from 'node:crypto';

export const BUSINESS_AVATAR_IDS = [
  'building',
  'briefcase',
  'landmark',
  'property',
  'key',
  'contract',
  'coins',
  'receipt',
  'wallet',
  'portfolio'
] as const;

const businessAvatarSet = new Set<string>(BUSINESS_AVATAR_IDS);

export const isBusinessAvatar = (avatarId: string): boolean => businessAvatarSet.has(avatarId);

export const pickBusinessAvatar = (): string => BUSINESS_AVATAR_IDS[randomInt(BUSINESS_AVATAR_IDS.length)];
