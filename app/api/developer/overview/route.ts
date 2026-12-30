import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { isDeveloper } from '@/lib/constants';
import { loadDeveloperTab } from '@/lib/developer';
import { isPlatform } from '@/lib/platform';
import { isDeveloperTab } from '@/lib/developerTypes';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }

  if (!isDeveloper(session.platform, session.user.id)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const params = new URL(request.url).searchParams;
  const requestedPlatform = params.get('platform');
  const platform = isPlatform(requestedPlatform)
    ? requestedPlatform
    : session.platform;
  const requestedTab = params.get('tab');
  const tab = isDeveloperTab(requestedTab) ? requestedTab : 'numbers';
  const fresh = params.get('fresh') === '1';

  try {
    const payload = await loadDeveloperTab(platform, tab, { fresh });
    return NextResponse.json(payload);
  } catch (err) {
    console.error('[developer] overview failed:', err);
    return NextResponse.json(
      { error: 'Could not load dashboard data.' },
      { status: 500 },
    );
  }
}
