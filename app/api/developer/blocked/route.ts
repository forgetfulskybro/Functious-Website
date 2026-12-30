import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { isDeveloper } from '@/lib/constants';
import { botLeaveGuild } from '@/lib/developer';
import { addBlockRow, removeBlockRow } from '@/lib/developerDb';
import { isPlatform } from '@/lib/platform';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }

  if (!isDeveloper(session.platform, session.user.id)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    body = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const platform = isPlatform(body.platform) ? body.platform : null;
  const kind = body.kind === 'guild' || body.kind === 'user' ? body.kind : null;
  const targetId = typeof body.id === 'string' ? body.id.trim() : '';
  const action = body.action === 'block' || body.action === 'unblock' ? body.action : null;
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : null;

  if (
    !platform ||
    !kind ||
    !action ||
    !/^[A-Za-z0-9_-]{2,64}$/.test(targetId)
  ) {
    return NextResponse.json(
      { error: 'Pick a platform and type, then enter a valid ID.' },
      { status: 400 },
    );
  }

  if (action === 'block') {
    const added = await addBlockRow(platform, kind, targetId, name);
    if (!added.ok) {
      return NextResponse.json(
        { error: added.error ?? 'Could not save the block.' },
        { status: 503 },
      );
    }

    let left: { ok: boolean; error?: string } = { ok: true };
    if (kind === 'guild') {
      left = await botLeaveGuild(platform, targetId);
    }

    return NextResponse.json({
      ok: true,
      left: left.ok,
      warning:
        kind === 'guild' && !left.ok
          ? `Block saved. The bot could not leave right now: ${left.error ?? 'Unknown error'}`
          : null,
    });
  }

  const removed = await removeBlockRow(platform, kind, targetId);
  if (!removed.ok) {
    return NextResponse.json(
      { error: removed.error ?? 'Could not remove the block.' },
      { status: 503 },
    );
  }
  return NextResponse.json({ ok: true });
}
