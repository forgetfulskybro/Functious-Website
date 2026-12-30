import { cookies } from 'next/headers';
import { getSession } from './auth';
import {
  normalizePlatform,
  PLATFORM_COOKIE,
  type Platform,
} from './platform';

export interface BotApiConfig {
  platform: Platform;
  url: string;
  key: string;
  wsUrl: string | null;
}

export function getBotApiConfigFor(platform: Platform): BotApiConfig {
  const fluxerUrl = (process.env.BOT_API_URL ?? 'http://localhost:4000')
    .trim()
    .replace(/\/+$/, '');

  if (platform === 'strafe') {
    const configured = (
      process.env.STRAFE_BOT_API_URL ??
      process.env.STRAFE_API_URL ??
      ''
    )
      .trim()
      .replace(/\/+$/, '');
    return {
      platform,
      url:
        !configured || configured === fluxerUrl
          ? `${fluxerUrl}/strafe`
          : configured,
      key:
        process.env.STRAFE_BOT_API_KEY ??
        process.env.STRAFE_API_KEY ??
        process.env.API_KEY ??
        '',
      wsUrl:
        process.env.STRAFE_BOT_WS_URL ??
        process.env.NEXT_PUBLIC_STRAFE_BOT_WS_URL ??
        null,
    };
  }

  return {
    platform,
    url: fluxerUrl,
    key: process.env.BOT_API_KEY ?? '',
    wsUrl: process.env.NEXT_PUBLIC_BOT_WS_URL ?? null,
  };
}

export async function getRequestPlatform(): Promise<Platform> {
  const cookieStore = await cookies();
  const cookiePlatform = normalizePlatform(
    cookieStore.get(PLATFORM_COOKIE)?.value,
  );
  if (cookiePlatform) return cookiePlatform;

  const session = await getSession();
  return session?.platform ?? 'fluxer';
}

export async function getBotApiConfigForRequest(): Promise<BotApiConfig> {
  return getBotApiConfigFor(await getRequestPlatform());
}
