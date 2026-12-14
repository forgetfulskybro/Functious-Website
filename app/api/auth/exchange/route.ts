import { NextRequest, NextResponse } from 'next/server';
import { SignJWT } from 'jose';
import type { FluxerUser, FluxerGuild, Session } from '@/lib/types';
import { exchangeStrafeCode } from '@/lib/auth';
import {
  normalizePlatform,
  OAUTH_PLATFORM_COOKIE,
  PLATFORM_COOKIE,
  type Platform,
} from '@/lib/platform';

const SESSION_COOKIE = 'functious_session';
const secret = new TextEncoder().encode(process.env.SESSION_SECRET);
const BOT_API_URL = process.env.BOT_API_URL ?? 'http://localhost:4000';
const BOT_API_KEY = process.env.BOT_API_KEY ?? '';

async function exchangeFluxerCode(code: string) {
  const botRes = await fetch(`${BOT_API_URL}/api/oauth/exchange`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': BOT_API_KEY,
    },
    body: JSON.stringify({ code }),
  });

  if (!botRes.ok) {
    const body = await botRes.text();
    console.error('[auth/exchange] Bot exchange failed:', botRes.status, body);
    throw new Error('Fluxer token exchange failed');
  }

  return (await botRes.json()) as {
    accessToken: string;
    user: FluxerUser;
    guilds: FluxerGuild[];
  };
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const { code } = body;

  if (!code || typeof code !== 'string') {
    return NextResponse.json({ reason: 'denied' }, { status: 400 });
  }

  const platform: Platform =
    normalizePlatform(body.platform) ??
    normalizePlatform(req.cookies.get(OAUTH_PLATFORM_COOKIE)?.value) ??
    'fluxer';

  try {
    const exchanged =
      platform === 'strafe'
        ? await exchangeStrafeCode(code)
        : await exchangeFluxerCode(code);

    const session: Session = {
      user: exchanged.user,
      accessToken: exchanged.accessToken,
      platform,
    };

    const token = await new SignJWT({ session })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('7d')
      .sign(secret);

    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    res.cookies.set(PLATFORM_COOKIE, platform, {
      httpOnly: false,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    res.cookies.delete(OAUTH_PLATFORM_COOKIE);

    console.log(
      `[exchange] ${platform} session cookie set, token length:`,
      token.length,
    );
    return res;
  } catch (err) {
    console.error('[auth/exchange] Unexpected error:', err);
    return NextResponse.json({ reason: 'token' }, { status: 502 });
  }
}
