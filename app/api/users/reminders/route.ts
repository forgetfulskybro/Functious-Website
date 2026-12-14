import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/dashboardRouteAuth';
import { botApiFetch as safeBotFetch } from '@/lib/botApiRoute';


export async function GET() {
  const auth = await requireSession();
  if (auth.error) return auth.error;

  try {
    const res = await safeBotFetch(`/api/users/${auth.session.user.id}/reminders`, {
      cache: 'no-store'
    });
    const data = await res.json();
    return NextResponse.json(data);
  } catch (err) {
    console.error('[reminders GET]', err);
    return NextResponse.json({ reminders: [] });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireSession();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const res = await safeBotFetch(`/api/users/${auth.session.user.id}/reminders`, {
      method: 'POST',
      body: JSON.stringify(body)
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.ok ? 200 : res.status });
  } catch (err) {
    console.error('[reminders POST]', err);
    return NextResponse.json({ error: 'Bot API unreachable' }, { status: 503 });
  }
}
