export type Platform = 'fluxer' | 'strafe';

export const PLATFORM_COOKIE = 'functious_platform';
export const OAUTH_PLATFORM_COOKIE = 'functious_oauth_platform';

export const FLUXER_CLIENT_ID =
  process.env.NEXT_PUBLIC_FLUXER_CLIENT_ID ?? '1475548817821799084';
export const STRAFE_CLIENT_ID =
  process.env.NEXT_PUBLIC_STRAFE_CLIENT_ID ?? '2122580774258941952';

export const FLUXER_INVITE_URL =
  `https://web.fluxer.app/oauth2/authorize?client_id=${FLUXER_CLIENT_ID}&scope=bot&permissions=13510799704222800`;

export const STRAFE_INVITE_URL =
  `https://app.strafe.chat/oauth2/authorize?client_id=${STRAFE_CLIENT_ID}&scope=bot&permissions=13510799704222800`;

export const STRAFE_INSTANCE =
  process.env.NEXT_PUBLIC_STRAFE_INSTANCE ?? 'app.strafe.chat';
export const STRAFE_WEB = `https://${STRAFE_INSTANCE}`;
export const STRAFE_API = `${STRAFE_WEB}/api`;

export const PLATFORMS: Platform[] = ['fluxer', 'strafe'];

export function normalizePlatform(value: unknown): Platform | null {
  return value === 'fluxer' || value === 'strafe' ? value : null;
}

export function isPlatform(value: unknown): value is Platform {
  return value === 'fluxer' || value === 'strafe';
}

export function platformLabel(platform: Platform): string {
  return platform === 'fluxer' ? 'Fluxer' : 'Strafe';
}

export function platformTerms(platform: Platform) {
  return platform === 'strafe'
    ? {
        noun: 'space',
        plural: 'spaces',
        Noun: 'Space',
        Plural: 'Spaces',
        dashboard: 'Space Dashboard',
      }
    : {
        noun: 'community',
        plural: 'communities',
        Noun: 'Community',
        Plural: 'Communities',
        dashboard: 'Community Dashboard',
      };
}

export function platformInviteUrl(platform: Platform, guildId?: string | null): string {
  if (platform === 'strafe') {
    const base = STRAFE_INVITE_URL;
    return guildId ? `${base}&space_id=${encodeURIComponent(guildId)}` : base;
  }

  const base = FLUXER_INVITE_URL;
  return guildId ? `${base}&guild_id=${encodeURIComponent(guildId)}` : base;
}

export function platformSupportInviteUrl(platform: Platform): string {
  return platform === 'strafe'
    ? 'https://strafe.chat/invite/functious'
    : 'https://fluxer.gg/functious';
}

export function platformBotWsUrl(platform: Platform): string | null {
  if (platform === 'strafe') {
    return (
      process.env.NEXT_PUBLIC_STRAFE_BOT_WS_URL ??
      process.env.NEXT_PUBLIC_STRAFE_WS_URL ??
      null
    );
  }

  return process.env.NEXT_PUBLIC_BOT_WS_URL ?? null;
}

export function readPlatformCookie(): Platform {
  if (typeof document === 'undefined') return 'fluxer';
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${PLATFORM_COOKIE}=(fluxer|strafe)(?:;|$)`),
  );
  return normalizePlatform(match?.[1]) ?? 'fluxer';
}

export function platformAvatarUrl(
  platform: Platform,
  userId: string,
  avatar: string | null | undefined,
): string | null {
  if (avatar && /^https?:\/\//i.test(avatar)) return avatar;
  if (platform === 'strafe') return null;
  if (!avatar) {
    try {
      const index = Number(BigInt(userId) >> BigInt(22)) % 6;
      return `https://fluxerstatic.com/avatars/${index}.png`;
    } catch {
      return null;
    }
  }
  const ext = avatar.startsWith('a_') ? 'gif' : 'png';
  return `https://fluxerusercontent.com/avatars/${userId}/${avatar}.${ext}?size=64`;
}

export function platformGuildIconUrl(
  platform: Platform,
  guildId: string,
  icon: string | null | undefined,
): string | null {
  if (!icon) return null;
  if (/^https?:\/\//i.test(icon)) return icon;
  if (platform === 'strafe') return null;
  const ext = icon.startsWith('a_') ? 'gif' : 'png';
  return `https://fluxerusercontent.com/icons/${guildId}/${icon}.${ext}?size=64`;
}
