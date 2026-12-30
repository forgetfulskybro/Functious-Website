import type { Platform } from './platform';

export const DEVELOPER_IDS: Record<Platform, string> = {
  fluxer: '1475353737452802219',
  strafe: '2104469431001751552',
};

export function isDeveloper(
  platform: Platform | null | undefined,
  userId: string | number | null | undefined,
): boolean {
  if (!platform || userId == null) return false;
  return DEVELOPER_IDS[platform] === String(userId);
}
