import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { isDeveloper } from '@/lib/constants';

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ user: null, developer: false });
  }

  return NextResponse.json({
    user: session.user,
    platform: session.platform,
    developer: isDeveloper(session.platform, session.user.id),
  });
}
