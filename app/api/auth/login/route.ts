import { NextRequest, NextResponse } from 'next/server';
import { getOAuthUrl, safeNextPath } from '@/lib/auth';
import { normalizePlatform, OAUTH_PLATFORM_COOKIE } from '@/lib/platform';

function isAuthPath(path: string): boolean {
  return (
    path === '/login' ||
    path.startsWith('/auth') ||
    path.startsWith('/api/auth')
  );
}

function requestedNext(req: NextRequest): string | null {
  const explicit = safeNextPath(req.nextUrl.searchParams.get('next'));
  if (explicit) return isAuthPath(explicit) ? null : explicit;

  const referer = req.headers.get('referer');
  if (!referer) return null;

  try {
    const url = new URL(referer);
    if (url.origin !== req.nextUrl.origin) return null;

    const path = `${url.pathname}${url.search}`;
    if (isAuthPath(path)) return null;

    return safeNextPath(path);
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const next = requestedNext(req);
  const platform =
    normalizePlatform(req.nextUrl.searchParams.get('platform')) ?? 'fluxer';
  const url = getOAuthUrl(next ?? undefined, platform);

  const res = NextResponse.redirect(url);
  res.cookies.set(OAUTH_PLATFORM_COOKIE, platform, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 10,
  });
  return res;
}
