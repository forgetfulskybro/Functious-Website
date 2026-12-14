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
      return NextResponse.json({ channels: {} });
    }

    const res = await safeBotFetch(`/api/channels/profiles`, {
      method: "POST",
      body: JSON.stringify({ ids: validIds }),
      cache: "no-store"
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.ok ? 200 : res.status });
  } catch (err) {
    console.error("[channels/profiles POST]", err);
    return NextResponse.json({ error: "Bot API unreachable" }, { status: 503 });
  }
}
