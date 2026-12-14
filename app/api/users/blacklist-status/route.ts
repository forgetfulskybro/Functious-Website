import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/dashboardRouteAuth';
import { botApiFetch as botFetch } from '@/lib/botApiRoute';


export async function GET(req: NextRequest) {
  const auth = await requireSession();
  if (auth.error) return auth.error;

  const raw = req.nextUrl.searchParams.get('guilds') ?? '';
  const guildIds = [...new Set(raw.split(',').map((s) => s.trim()).filter((s) => s))];
  const valid = guildIds.filter((id) => /^\d{17,20}$/.test(id));
  if (valid.length === 0) return NextResponse.json({ blacklisted: {} });

  try {
    const res = await botFetch(
      `/api/users/${auth.session.user.id}/birthdays/blacklist-status?guilds=${encodeURIComponent(valid.join(','))}`,
    );
    const data = await res.json();
    return NextResponse.json({ blacklisted: data.blacklisted ?? {} });
  } catch (err) {
    console.error('[blacklist-status GET]', err);
    return NextResponse.json({ blacklisted: {} });
  }
}
