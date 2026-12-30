'use client';

import { useEffect, useState, type FormEvent } from 'react';
import type { Platform } from '@/lib/platform';
import { platformLabel } from '@/lib/platform';
import type { BlockedData, BlockedEntry } from '@/lib/developerTypes';
import { formatAgo, formatDate } from '@/lib/developerFormat';
import ConfirmDeleteModal from '@/components/ui/ConfirmDeleteModal';
import SelectDropdown from '@/components/ui/SelectDropdown';
import {
  showErrorToast,
  showToast,
} from '@/components/ui/Toast';
import { Card, EmptyText, Notice, useNow } from '../ui';

type Kind = 'user' | 'guild';
type Action = 'block' | 'unblock';

async function postBlocked(payload: {
  platform: Platform;
  kind: Kind;
  id: string;
  action: Action;
}): Promise<{ ok: boolean; left?: boolean; warning?: string | null }> {
  const res = await fetch('/api/developer/blocked', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(payload),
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

function PlatformBadge({ platform }: { platform: Platform }) {
  return platform === 'strafe' ? (
    <span className="rounded border border-sky-400/25 bg-sky-400/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-sky-200/80">
      Strafe
    </span>
  ) : (
    <span className="rounded border border-orange/30 bg-orange/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-orange-warm">
      Fluxer
    </span>
  );
}

export default function BlockedTab({
  platform,
  data,
  onChanged,
}: {
  platform: Platform;
  data: BlockedData;
  onChanged: () => Promise<void> | void;
}) {
  const now = useNow();
  const [formPlatform, setFormPlatform] = useState<Platform>(platform);
  const [kind, setKind] = useState<Kind>('user');
  const [id, setId] = useState('');
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmUnblock, setConfirmUnblock] = useState<BlockedEntry | null>(null);

  useEffect(() => {
    setFormPlatform(platform);
  }, [platform]);

  useEffect(() => {
    if (!confirmUnblock) return;
    const key = `${confirmUnblock.kind}:${confirmUnblock.id}`;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (busyId !== key) setConfirmUnblock(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmUnblock, busyId]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = id.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    try {
      const result = await postBlocked({
        platform: formPlatform,
        kind,
        id: trimmed,
        action: 'block',
      });

      if (result.warning) {
        showErrorToast('Blocked, but still in the server', {
          description: result.warning,
        });
      } else if (kind === 'guild') {
        showToast(`Blocked guild on ${platformLabel(formPlatform)}`, {
          description:
            'The bot left it and will leave again if it is added back.',
        });
      } else {
        showToast(`Blocked user on ${platformLabel(formPlatform)}`);
      }

      setId('');
      if (formPlatform === platform) await onChanged();
    } catch (error) {
      showErrorToast('Could not block', {
        description: error instanceof Error ? error.message : 'Unknown error',
      });
    } finally {
      setBusy(false);
    }
  }

  async function unblock(entry: BlockedEntry) {
    const key = `${entry.kind}:${entry.id}`;
    setBusyId(key);
    try {
      await postBlocked({
        platform: entry.platform,
        kind: entry.kind,
        id: entry.id,
        action: 'unblock',
      });
      showToast(`Unblocked ${entry.kind === 'guild' ? 'guild' : 'user'}`, {
        description: entry.id,
      });
      setConfirmUnblock(null);
      await onChanged();
    } catch (error) {
      showErrorToast('Could not unblock', {
        description: error instanceof Error ? error.message : 'Unknown error',
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      {!data.dbConfigured ? (
        <Notice tone="bad">
          Blocks are not available from the bot. Check that the bot is online
          and updated.
        </Notice>
      ) : !data.dbConnected ? (
        <Notice tone="bad">
          The bot is not connected to its database. Blocks cannot be loaded or
          saved right now.
        </Notice>
      ) : null}

      <Card
        title="Block a user or guild"
        subtitle="Pick the platform and type, then enter the ID. Guild blocks also make the bot leave and ignore future joins."
      >
        <form
          onSubmit={submit}
          className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end"
        >
          <div className="w-full sm:w-44">
            <SelectDropdown
              label="Platform"
              value={formPlatform}
              onChange={(value) => setFormPlatform(value as Platform)}
              options={[
                { value: 'fluxer', label: 'Fluxer' },
                { value: 'strafe', label: 'Strafe' },
              ]}
            />
          </div>

          <div className="flex flex-col gap-1.5 text-xs font-medium text-white/50">
            Type
            <div className="flex rounded-lg border border-white/10 p-0.5">
              {(['user', 'guild'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setKind(option)}
                  aria-pressed={kind === option}
                  className={`rounded-md px-3 py-1.5 text-sm capitalize transition-colors ${
                    kind === option
                      ? 'bg-orange/15 font-medium text-orange-warm'
                      : 'text-white/50 hover:text-white'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          <label className="flex min-w-0 flex-1 basis-52 flex-col gap-1.5 text-xs font-medium text-white/50">
            {kind === 'guild' ? 'Guild ID' : 'User ID'}
            <input
              value={id}
              onChange={(event) => setId(event.target.value)}
              placeholder="Paste an ID"
              inputMode="numeric"
              aria-label={kind === 'guild' ? 'Guild ID' : 'User ID'}
              className="w-full rounded-lg bg-white/5 px-3 py-2.5 font-mono text-sm text-white placeholder:font-sans placeholder:text-white/25 focus:outline-none focus:ring-1 focus:ring-orange"
            />
          </label>

          <button
            type="submit"
            disabled={busy || !id.trim()}
            className="rounded-lg bg-orange px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-orange-warm disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? 'Blocking…' : 'Block'}
          </button>
        </form>
      </Card>

      <Card
        title="Blocked users and guilds"
        subtitle={`Blocked on ${platformLabel(platform)}. Unblock removes the block.`}
        right={
          <span className="tabular-nums">{data.entries.length} total</span>
        }
      >
        {data.entries.length === 0 ? (
          <EmptyText>
            No blocked users or guilds on {platformLabel(platform)}.
          </EmptyText>
        ) : (
          <ul className="divide-y divide-white/5">
            {data.entries.map((entry) => {
              const key = `${entry.kind}:${entry.id}`;
              const busyEntry = busyId === key;
              return (
                <li
                  key={key}
                  className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <PlatformBadge platform={entry.platform} />
                      <span className="rounded border border-white/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-white/45">
                        {entry.kind === 'guild' ? 'Guild' : 'User'}
                      </span>
                      {entry.name && (
                        <span className="truncate text-sm font-medium text-white">
                          {entry.name}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 break-all font-mono text-xs text-white/50">
                      {entry.id}
                    </p>
                    <p className="mt-0.5 text-[11px] text-white/30">
                      Blocked{' '}
                      {now == null
                        ? formatDate(entry.createdAt)
                        : formatAgo(now - entry.createdAt)}
                    </p>
                    {entry.reason && (
                      <p className="mt-1 break-words text-xs text-white/55">
                        Reason: {entry.reason}
                      </p>
                    )}
                    {entry.evidenceUrl &&
                      (/^https?:\/\//i.test(entry.evidenceUrl) ? (
                        <a
                          href={entry.evidenceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-0.5 inline-block break-all text-xs text-orange-warm hover:underline"
                        >
                          Evidence: {entry.evidenceUrl}
                        </a>
                      ) : (
                        <p className="mt-0.5 break-all text-xs text-white/55">
                          Evidence: {entry.evidenceUrl}
                        </p>
                      ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setConfirmUnblock(entry)}
                    disabled={busyEntry}
                    className="shrink-0 self-start rounded-md border border-white/10 px-2.5 py-1 text-xs text-white/65 transition-colors hover:bg-white/5 hover:text-white disabled:opacity-50 sm:self-center"
                  >
                    {busyEntry ? 'Working…' : 'Unblock'}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {confirmUnblock && (
        <ConfirmDeleteModal
          title={`Unblock this ${confirmUnblock.kind === 'guild' ? 'guild' : 'user'}?`}
          description={confirmUnblock.id}
          confirmLabel="Unblock"
          busyLabel="Unblocking…"
          busy={busyId === `${confirmUnblock.kind}:${confirmUnblock.id}`}
          onConfirm={() => unblock(confirmUnblock)}
          onClose={() => {
            if (busyId !== `${confirmUnblock.kind}:${confirmUnblock.id}`) {
              setConfirmUnblock(null);
            }
          }}
        >
          <p className="text-xs leading-relaxed text-white/45">
            {confirmUnblock.kind === 'guild'
              ? 'This removes the block. The bot does not join the guild again by itself.'
              : 'This removes the block. The bot can respond to this user again.'}
          </p>
        </ConfirmDeleteModal>
      )}
    </div>
  );
}
