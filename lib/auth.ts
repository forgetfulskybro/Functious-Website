import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import type { FluxerGuild, FluxerUser, Session } from './types';
import {
  normalizePlatform,
  PLATFORM_COOKIE,
  STRAFE_API,
  STRAFE_WEB,
  type Platform,
} from './platform';
import { getStrafeOAuthConfig } from './strafeOAuth';
const SESSION_COOKIE = 'functious_session';
const secret = new TextEncoder().encode(
  process.env.SESSION_SECRET
);

export const FLUXER_API = 'https://fluxer.com/api/v1';
export const FLUXER_OAUTH_BASE = 'https://web.fluxer.app/oauth2/authorize'; //fluxer.com

export async function createSession(session: Session): Promise<string> {
  const token = await new SignJWT({ session })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(secret);

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });

  return token;
}

export async function getSession(): Promise<Session | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE)?.value;
    if (!token) return null;

    const { payload } = await jwtVerify(token, secret);
    const session = (payload as { session: Session }).session;
    return {
      ...session,
      platform: normalizePlatform(session.platform) ?? 'fluxer',
    };
  } catch (err) {
    console.warn('[getSession] JWT verification failed:', err);
    return null;
  }
}

export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

export async function getPlatformFromCookie(): Promise<Platform> {
  try {
    const cookieStore = await cookies();
    return (
      normalizePlatform(cookieStore.get(PLATFORM_COOKIE)?.value) ?? 'fluxer'
    );
  } catch {
    return 'fluxer';
  }
}

export async function getSessionGuilds(
  accessToken: string,
  platform?: Platform,
): Promise<FluxerGuild[]> {
  const resolvedPlatform = platform ?? (await getPlatformFromCookie());

  if (resolvedPlatform === 'strafe') {
    return getStrafeSpaces(accessToken);
  }

  try {
    const res = await fetch(`${FLUXER_API}/users/@me/guilds`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      next: { revalidate: 60 },
    });
    if (!res.ok) return [];
    const guilds = (await res.json()) as FluxerGuild[];
    return guilds.map((guild) => ({ ...guild, platform: 'fluxer' as const }));
  } catch {
    return [];
  }
}

async function getStrafeSpaces(accessToken: string): Promise<FluxerGuild[]> {
  try {
    const res = await fetch(`${STRAFE_API}/users/@me/spaces`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
    });
    if (!res.ok) return [];

    const spaces = (await res.json()) as {
      id: string;
      name: string;
      icon?: string | null;
      owner?: boolean;
      permissions?: string | number;
    }[];

    return spaces.map((space) => ({
      id: String(space.id),
      name: space.name ?? 'Unnamed space',
      icon: space.icon ?? null,
      owner: space.owner === true,
      owner_id: null,
      permissions: String(space.permissions ?? '0'),
      platform: 'strafe' as const,
    }));
  } catch {
    return [];
  }
}

const FLUXER_MANAGE_GUILD = 0x20n;
const FLUXER_ADMINISTRATOR = 0x8n;
const STRAFE_MANAGE_SPACE = 1n << 12n;
const STRAFE_ADMINISTRATOR = 1n << 11n;

export function canManageGuild(guild: FluxerGuild, userId: string): boolean {
  if (guild.owner || guild.owner_id === userId) return true;
  try {
    const perms = BigInt(guild.permissions);
    if (guild.platform === 'strafe') {
      return (
        (perms & STRAFE_MANAGE_SPACE) === STRAFE_MANAGE_SPACE ||
        (perms & STRAFE_ADMINISTRATOR) === STRAFE_ADMINISTRATOR
      );
    }
    return (
      (perms & FLUXER_MANAGE_GUILD) === FLUXER_MANAGE_GUILD ||
      (perms & FLUXER_ADMINISTRATOR) === FLUXER_ADMINISTRATOR
    );
  } catch {
    return false;
  }
}

export function filterManageableGuilds(guilds: FluxerGuild[], userId: string): FluxerGuild[] {
  return guilds.filter(g => canManageGuild(g, userId));
}

export function safeNextPath(value: string | null | undefined): string | null {
  if (!value) return null;
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return null;
  }
  return value;
}

export function getOAuthUrl(state?: string, platform: Platform = 'fluxer'): string {
  if (platform === 'strafe') {
    const config = getStrafeOAuthConfig();
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: config.clientId,
      scope: 'identify spaces',
      redirect_uri: config.redirectUri,
    });
    if (state) params.set('state', state);
    return `${config.authorizeUrl}?${params.toString()}`;
  }

  const clientId = process.env.FLUXER_CLIENT_ID!;
  const redirectUri = encodeURIComponent(process.env.FLUXER_REDIRECT_URI!);
  const stateParam = state ? `&state=${encodeURIComponent(state)}` : '';

  return `${FLUXER_OAUTH_BASE}?client_id=${clientId}&scope=identify+guilds&redirect_uri=${redirectUri}&response_type=code${stateParam}`;
}

export async function exchangeStrafeCode(code: string): Promise<{
  accessToken: string;
  refreshToken: string | null;
  user: FluxerUser;
  guilds: FluxerGuild[];
}> {
  const config = getStrafeOAuthConfig();
  if (!config.clientSecret) {
    throw new Error('STRAFE_CLIENT_SECRET is not configured');
  }

  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: config.redirectUri,
  });

  const basic = Buffer.from(
    `${encodeURIComponent(config.clientId)}:${encodeURIComponent(config.clientSecret)}`,
  ).toString('base64');

  const tokenRes = await fetch(config.tokenUrl, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
    cache: 'no-store',
  });

  if (!tokenRes.ok) {
    const detail = await tokenRes.text().catch(() => '');
    throw new Error(`Strafe token exchange failed (${tokenRes.status}): ${detail}`);
  }

  const tokens = (await tokenRes.json()) as {
    access_token: string;
    refresh_token?: string;
  };

  const [userRes, guilds] = await Promise.all([
    fetch(config.userUrl, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
      cache: 'no-store',
    }),
    getStrafeSpaces(tokens.access_token),
  ]);

  if (!userRes.ok) {
    throw new Error(`Strafe user fetch failed (${userRes.status})`);
  }

  const rawUser = (await userRes.json()) as {
    id: string;
    username?: string;
    display_name?: string | null;
    avatar?: string | null;
  };

  return {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token ?? null,
    user: {
      id: String(rawUser.id),
      username: rawUser.username ?? 'unknown',
      discriminator: '0',
      global_name: rawUser.display_name ?? null,
      avatar: rawUser.avatar ?? null,
      timezone: null,
    },
    guilds,
  };
}
