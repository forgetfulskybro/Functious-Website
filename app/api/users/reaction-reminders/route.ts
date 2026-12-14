import { NextResponse } from 'next/server';
import { requireSession } from '@/lib/dashboardRouteAuth';
import { botApiFetch as safeBotFetch } from '@/lib/botApiRoute';


export async function GET() {
  const auth = await requireSession();
  if (auth.error) return auth.error;

  try {
    const res = await safeBotFetch(
      `/api/users/${auth.session.user.id}/reaction-reminders`,
      { cache: 'no-store' }
    );
    const data = await res.json();
    return NextResponse.json(data);
  } catch (err) {
    console.error('[reaction-reminders GET]', err);
    return NextResponse.json({ reactionReminders: [] });
  }
}
