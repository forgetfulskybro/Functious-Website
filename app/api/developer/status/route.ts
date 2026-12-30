import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { isDeveloper } from '@/lib/constants';
import { loadDeveloperStatus } from '@/lib/developer';
import { isPlatform } from '@/lib/platform';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }

  if (!isDeveloper(session.platform, session.user.id)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const requested = new URL(request.url).searchParams.get('platform');
  const platform = isPlatform(requested) ? requested : session.platform;
  const status = await loadDeveloperStatus(platform);
  return NextResponse.json(status);
}
