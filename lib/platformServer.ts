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

function firstPort(value: string | undefined): string | null {
  const match = value?.match(/\d+/);
  return match ? match[0] : null;
}

export function getBotApiConfigFor(platform: Platform): BotApiConfig {
  if (platform === 'strafe') {
    const port = firstPort(process.env.API_PORT);
    return {
      platform,
      url: (
        process.env.STRAFE_BOT_API_URL ??
        process.env.STRAFE_API_URL ??
        (port ? `http://localhost:${port}` : 'http://localhost:4000')
      ).replace(/\/+$/, ''),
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
    url: (process.env.BOT_API_URL ?? 'http://localhost:4000').replace(/\/+$/, ''),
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
