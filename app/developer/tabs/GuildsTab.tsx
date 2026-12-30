'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Platform } from '@/lib/platform';
import type { GuildInfo, GuildsData } from '@/lib/developerTypes';
import { formatDate, formatInt } from '@/lib/developerFormat';
import ConfirmDeleteModal from '@/components/ui/ConfirmDeleteModal';
import {
  showErrorToast,
  showToast,
} from '@/components/ui/Toast';
import { Card, EmptyText, Notice } from '../ui';

type GuildAction = 'leave' | 'block' | 'unblock';

async function postGuildAction(
  platform: Platform,
  guild: GuildInfo,
  action: GuildAction,
  details?: { reason?: string; evidenceUrl?: string },
): Promise<{ ok: boolean; left?: boolean; warning?: string | null }> {
  const res = await fetch('/api/developer/guilds', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({
      platform,
      guildId: guild.id,
      action,
      name: guild.name ?? undefined,
      reason: details?.reason?.trim() || undefined,
      evidenceUrl: details?.evidenceUrl?.trim() || undefined,
    }),
  });
  let body: { error?: string; ok?: boolean; left?: boolean; warning?: string | null } | null = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  if (!res.ok) {
    throw new Error(body?.error ?? `Request failed (${res.status}).`);
  }
  return { ok: Boolean(body?.ok), left: body?.left, warning: body?.warning };
}

export default function GuildsTab({
  platform,
  data,
  onChanged,
}: {
  platform: Platform;
  data: GuildsData;
  onChanged: () => Promise<void> | void;
}) {
  const [query, setQuery] = useState('');
  const [confirm, setConfirm] = useState<{
    guild: GuildInfo;
    action: 'leave' | 'unblock';
  } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [blockTarget, setBlockTarget] = useState<GuildInfo | null>(null);
  const [reason, setReason] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [blockBusy, setBlockBusy] = useState(false);

  const noun = platform === 'strafe' ? 'space' : 'community';
  const Noun = platform === 'strafe' ? 'Space' : 'Community';
  const plural = platform === 'strafe' ? 'spaces' : 'communities';

  useEffect(() => {
    if (!blockTarget && !confirm) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (blockTarget && !blockBusy) setBlockTarget(null);
      else if (confirm && busyId !== confirm.guild.id) setConfirm(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [blockTarget, confirm, blockBusy, busyId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data.guilds;
    return data.guilds.filter(
      (guild) =>
        guild.id.toLowerCase().includes(q) ||
        (guild.name ?? '').toLowerCase().includes(q),
    );
  }, [data.guilds, query]);

  function openBlock(guild: GuildInfo) {
    setConfirm(null);
    setReason('');
    setEvidenceUrl('');
    setBlockTarget(guild);
  }

  function closeBlock() {
    if (blockBusy) return;
    setBlockTarget(null);
  }

  async function run(
    guild: GuildInfo,
    action: GuildAction,
    details?: { reason?: string; evidenceUrl?: string },
  ) {
    if (action === 'block') setBlockBusy(true);
    else setBusyId(guild.id);
    try {
      const result = await postGuildAction(platform, guild, action, details);
      const label = guild.name ?? guild.id;
      if (action === 'leave') {
        showToast(`Left ${label}`);
        setConfirm(null);
      } else if (action === 'block') {
        if (result.warning) {
          showErrorToast('Blocked, but still in the server', {
            description: result.warning,
          });
        } else {
          showToast(`Blocked ${label}`, {
            description: `The bot left this ${noun} and will leave again if it is added back.`,
          });
        }
        setBlockTarget(null);
        setReason('');
        setEvidenceUrl('');
      } else {
        showToast(`Unblocked ${label}`);
        setConfirm(null);
      }
      await onChanged();
    } catch (error) {
      showErrorToast('Action failed', {
        description: error instanceof Error ? error.message : 'Unknown error',
      });
    } finally {
      if (action === 'block') setBlockBusy(false);
      else setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      {!data.botAvailable && (
        <Notice>
          The bot did not return its {plural}. Check that the bot is online and
          updated. Leave and Block need the bot API.
        </Notice>
      )}

      <Card
        title={`All ${plural}`}
        subtitle={`Every ${noun} the bot is in. Leave removes the bot. Block removes the bot and makes it leave again if it is added back.`}
        right={
          <span className="tabular-nums">
            {filtered.length} of {data.guilds.length}
          </span>
        }
      >
        <div className="mb-4">
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`Search ${noun} names or IDs`}
            aria-label={`Search ${noun} names or IDs`}
            className="w-full rounded-lg bg-white/5 px-3 py-2.5 text-sm text-white placeholder:text-white/25 focus:outline-none focus:ring-1 focus:ring-orange"
          />
        </div>

        {filtered.length === 0 ? (
          <EmptyText>
            {data.guilds.length === 0
              ? `No ${plural} found.`
              : `No ${plural} match your search.`}
          </EmptyText>
        ) : (
          <ul className="divide-y divide-white/5">
            {filtered.map((guild) => {
              const busy = busyId === guild.id;
              return (
                <li
                  key={guild.id}
                  className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-white">
                      <span className="truncate">
                        {guild.name ?? `Unknown ${noun}`}
                      </span>
                      {guild.blocked && (
                        <span className="rounded border border-rose-400/25 bg-rose-400/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-rose-200/80">
                          Blocked
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-white/35">
                      {guild.id}
                      {guild.members != null
                        ? ` · ${formatInt(guild.members)} members`
                        : ''}
                      {guild.joinedAt
                        ? ` · joined ${formatDate(guild.joinedAt)}`
                        : ''}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {guild.blocked ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          setConfirm({ guild, action: 'unblock' })
                        }
                        className="rounded-md border border-white/10 px-2.5 py-1 text-xs text-white/65 transition-colors hover:bg-white/5 hover:text-white disabled:opacity-50"
                      >
                        Unblock
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            setConfirm({ guild, action: 'leave' })
                          }
                          className="rounded-md border border-white/10 px-2.5 py-1 text-xs text-white/65 transition-colors hover:bg-white/5 hover:text-white disabled:opacity-50"
                        >
                          Leave
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => openBlock(guild)}
                          className="rounded-md bg-red-900/80 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-red-800 disabled:opacity-50"
                        >
                          Block
                        </button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <p className="text-[11px] text-white/25">
        {Noun} names come from the running bot. Counts and dates come from the
        bot database.
      </p>

      {blockTarget && (
        <ConfirmDeleteModal
          title={`Block ${blockTarget.name ?? `this ${noun}`}`}
          description={blockTarget.id}
          confirmLabel="Block"
          busyLabel="Blocking…"
          busy={blockBusy}
          onConfirm={() => run(blockTarget, 'block', { reason, evidenceUrl })}
          onClose={closeBlock}
        >
          <p className="text-xs leading-relaxed text-white/45">
            The bot leaves this {noun} and leaves again if it is added back.
          </p>
          <div className="mt-4 space-y-3">
            <label className="flex flex-col gap-1.5 text-xs font-medium text-white/50">
              Reason <span className="text-white/25">(optional)</span>
              <textarea
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                rows={3}
                maxLength={500}
                disabled={blockBusy}
                placeholder={`Why is this ${noun} blocked?`}
                className="w-full resize-y rounded-lg bg-white/5 px-3 py-2.5 text-sm text-white placeholder-white/25 focus:outline-none focus:ring-1 focus:ring-orange disabled:opacity-50"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-white/50">
              Evidence URL <span className="text-white/25">(optional)</span>
              <input
                type="url"
                value={evidenceUrl}
                onChange={(event) => setEvidenceUrl(event.target.value)}
                maxLength={500}
                disabled={blockBusy}
                placeholder="https://"
                className="w-full rounded-lg bg-white/5 px-3 py-2.5 text-sm text-white placeholder-white/25 focus:outline-none focus:ring-1 focus:ring-orange disabled:opacity-50"
              />
            </label>
          </div>
        </ConfirmDeleteModal>
      )}

      {confirm && (
        <ConfirmDeleteModal
          title={
            confirm.action === 'leave'
              ? `Leave this ${noun}?`
              : `Unblock this ${noun}?`
          }
          description={confirm.guild.name ?? confirm.guild.id}
          confirmLabel={confirm.action === 'leave' ? 'Leave' : 'Unblock'}
          busyLabel={
            confirm.action === 'leave' ? 'Leaving…' : 'Unblocking…'
          }
          busy={busyId === confirm.guild.id}
          onConfirm={() => run(confirm.guild, confirm.action)}
          onClose={() => {
            if (busyId !== confirm.guild.id) setConfirm(null);
          }}
        />
      )}
    </div>
  );
}
