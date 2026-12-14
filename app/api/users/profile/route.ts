import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/dashboardRouteAuth";
import { botApiFetch as safeBotFetch } from '@/lib/botApiRoute';


export async function GET() {
  const auth = await requireSession();
  if (auth.error) return auth.error;

  try {
    const res = await safeBotFetch(`/api/users/${auth.session.user.id}`, {
      cache: "no-store"
    });
    const data = await res.json();
    return NextResponse.json({
      timezone: data.timezone ?? null,
      birthday: data.birthday ?? null
    });
  } catch (err) {
    console.error("[profile GET]", err);
    return NextResponse.json({ error: "Bot API unreachable" }, { status: 503 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireSession();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const payload: Record<string, unknown> = {};

    if (body.timezone !== undefined) payload.timezone = body.timezone;
    if (body.birthday !== undefined) payload.birthday = body.birthday;

    if (Object.keys(payload).length === 0) {
      return NextResponse.json({ error: "No fields to update" }, { status: 400 });
    }

    const res = await safeBotFetch(`/api/users/${auth.session.user.id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
      cache: "no-store"
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.ok ? 200 : res.status });
  } catch (err) {
    console.error("[profile PATCH]", err);
    return NextResponse.json({ error: "Bot API unreachable" }, { status: 503 });
  }
}
