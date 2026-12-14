import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/dashboardRouteAuth';
import { botApiFetch as safeBotFetch } from '@/lib/botApiRoute';


type Params = { params: Promise<{ watcherId: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  const { watcherId } = await params;
  const auth = await requireSession();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const res = await safeBotFetch(
      `/api/users/${auth.session.user.id}/reaction-reminders/${watcherId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      }
    );
    const data = await res.json();
    return NextResponse.json(data, { status: res.ok ? 200 : res.status });
  } catch (err) {
    console.error('[reaction-reminders PATCH]', err);
    return NextResponse.json({ error: 'Bot API unreachable' }, { status: 503 });
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const { watcherId } = await params;
  const auth = await requireSession();
  if (auth.error) return auth.error;

  try {
    const res = await safeBotFetch(
      `/api/users/${auth.session.user.id}/reaction-reminders/${watcherId}`,
      { method: 'DELETE' }
    );
    const data = await res.json();
    return NextResponse.json(data, { status: res.ok ? 200 : res.status });
  } catch (err) {
    console.error('[reaction-reminders DELETE]', err);
    return NextResponse.json({ error: 'Bot API unreachable' }, { status: 503 });
  }
}
