import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { isDeveloper } from '@/lib/constants';
import { botLeaveGuild } from '@/lib/developer';
import { addBlockRow, removeBlockRow } from '@/lib/developerDb';
import { isPlatform } from '@/lib/platform';

export const dynamic = 'force-dynamic';

const ACTIONS = ['leave', 'block', 'unblock'] as const;
type GuildAction = (typeof ACTIONS)[number];

function isGuildAction(value: unknown): value is GuildAction {
  return ACTIONS.includes(value as GuildAction);
}

function cleanId(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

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
  const guildId = cleanId(body.guildId);
  const action = body.action;
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : null;

  if (
    !platform ||
    !/^[A-Za-z0-9_-]{2,64}$/.test(guildId) ||
    !isGuildAction(action)
  ) {
    return NextResponse.json(
      { error: 'Missing or invalid guild action.' },
      { status: 400 },
    );
  }

  if (action === 'leave') {
    const result = await botLeaveGuild(platform, guildId);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error ?? 'Could not leave the server.' },
        { status: 502 },
      );
    }
    return NextResponse.json({ ok: true });
  }

  if (action === 'block') {
    const reasonRaw =
      typeof body.reason === 'string' ? body.reason.trim().slice(0, 500) : '';
    const evidenceRaw =
      typeof body.evidenceUrl === 'string'
        ? body.evidenceUrl.trim().slice(0, 500)
        : '';
    let evidenceUrl: string | null = null;
    if (evidenceRaw) {
      try {
        const parsed = new URL(evidenceRaw);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          throw new Error('Unsupported protocol.');
        }
        evidenceUrl = parsed.toString();
      } catch {
        return NextResponse.json(
          { error: 'Evidence URL must be a valid http or https link.' },
          { status: 400 },
        );
      }
    }

    const added = await addBlockRow(
      platform,
      'guild',
      guildId,
      name,
      reasonRaw || null,
      evidenceUrl,
    );
    if (!added.ok) {
      return NextResponse.json(
        { error: added.error ?? 'Could not save the block.' },
        { status: 503 },
      );
    }

    const left = await botLeaveGuild(platform, guildId);
    return NextResponse.json({
      ok: true,
      left: left.ok,
      warning: left.ok
        ? null
        : `Block saved. The bot could not leave right now: ${left.error ?? 'Unknown error'}`,
    });
  }

  const removed = await removeBlockRow(platform, 'guild', guildId);
  if (!removed.ok) {
    return NextResponse.json(
      { error: removed.error ?? 'Could not remove the block.' },
      { status: 503 },
    );
  }
  return NextResponse.json({ ok: true });
}
