import { NextRequest, NextResponse } from 'next/server';
import { filterBotGuilds } from '@/lib/api';
import { requireSession } from '@/lib/dashboardRouteAuth';

export async function POST(req: NextRequest) {
  const auth = await requireSession();
  if (auth.error) return auth.error;

  const body = await req.json().catch(() => ({}));
  const guildIds = Array.isArray(body?.guildIds)
    ? body.guildIds.map((id: unknown) => String(id))
    : [];

  const present = await filterBotGuilds(guildIds);
  return NextResponse.json({ present });
}
