import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { isDeveloper } from '@/lib/constants';
import { loadHealthSection } from '@/lib/developer';
import { isPlatform } from '@/lib/platform';
import { isHealthSection } from '@/lib/developerTypes';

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
  const requestedSection = params.get('section');
  if (!isHealthSection(requestedSection)) {
    return NextResponse.json(
      { error: 'Unknown health section.' },
      { status: 400 },
    );
  }

  try {
    const payload = await loadHealthSection(platform, requestedSection);
    return NextResponse.json(payload);
  } catch (err) {
    console.error('[developer] health section failed:', err);
    return NextResponse.json(
      { error: 'Could not load health data.' },
      { status: 500 },
    );
  }
}
