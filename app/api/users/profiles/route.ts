import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/dashboardRouteAuth";
import { botApiFetch as safeBotFetch } from '@/lib/botApiRoute';


export async function POST(req: NextRequest) {
  const auth = await requireSession();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const ids = Array.isArray(body?.ids)
      ? [...new Set((body.ids as unknown[]).map((id) => String(id)))]
      : [];
    const validIds = ids.filter((id): id is string => /^\d{17,20}$/.test(id));

    if (validIds.length === 0) {
      return NextResponse.json({ profiles: {} });
    }

    const guildId =
      typeof body?.guildId === 'string' && /^\d{17,20}$/.test(body.guildId)
        ? body.guildId
        : null;
    const res = await safeBotFetch(`/api/users/profiles`, {
      method: "POST",
      body: JSON.stringify({ ids: validIds, ...(guildId ? { guildId } : {}) }),
      cache: "no-store"
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.ok ? 200 : res.status });
  } catch (err) {
    console.error("[profiles POST]", err);
    return NextResponse.json({ error: "Bot API unreachable" }, { status: 503 });
  }
}
