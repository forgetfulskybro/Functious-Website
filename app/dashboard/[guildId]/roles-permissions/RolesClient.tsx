'use client';

import {
  JoinRoleEntry,
  StickyEntry,
  msToDisplay,
  JoinRoleModal,
  BypassModal,
  StickyEditModal,
  BypassEntry,
} from './Modals';
import type {
  FluxerUser,
  FluxerGuild,
  GuildData,
  DashboardGuild,
  Roles,
} from '@/lib/types';
import { RoleRowSkeleton, Skeleton } from '@/components/ui/Skeletons';
import { showErrorToast, showToast } from '@/components/ui/Toast';
import ItemActions from '@/components/ui/ItemActions';
import { SettingRow } from '@/components/ui/SettingRow';
import { useGuildData } from '@/hooks/useGuildData';
import { useDashboardToasts } from '@/hooks/useDashboardToasts';
import { useUserProfiles } from '@/hooks/useUserProfiles';
import UserBadge from '@/components/ui/UserBadge';
import ConfirmDeleteModal from '@/components/ui/ConfirmDeleteModal';
import { useState, useEffect, useRef } from 'react';
import Sidebar from '@/components/layout/Sidebar';
import { Toggle } from '@/components/ui/Toggle';
import Image from 'next/image';

const PAGE_SIZE = 5;

function formatDuration(ms: number): string {
  const { amount, unit } = msToDisplay(ms);
  return `${amount} ${unit}`;
}

function saveJoinRoles(entries: JoinRoleEntry[]) {
  const joinRoles = entries
    .filter((e) => e.type === 'join')
    .map((e) => String(e.role));

  const timedRoles = entries
    .filter((e) => e.type === 'timed')
    .map((e) => ({
      id: String(e.role),
      time: Number(e.durationMs ?? 3_600_000),
    }));

  return { joinRoles, timedRoles };
}

function mapBypass(raw: unknown): BypassEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((r: any) =>
      typeof r === 'string' || typeof r === 'number'
        ? { role: String(r), commands: [] as string[] }
        : {
            role: String(r.role ?? r.id ?? r.roleId ?? ''),
            commands: Array.isArray(r.commands)
              ? r.commands.map((c: any) => String(c).toLowerCase())
              : [],
          }
    )
    .filter((r) => r.role);
}

function mapJoinRoles(data: GuildData): JoinRoleEntry[] {
  const permanent = (data.joinRoles ?? [])
    .map((r: any) => ({
      role: String(typeof r === 'object' ? (r.role ?? r.id ?? '') : r),
      type: 'join' as const,
    }))
    .filter((r) => r.role);

  const timed = (data.timedRoles ?? [])
    .map((r: any) => ({
      role: String(r.id ?? r.role ?? r),
      type: 'timed' as const,
      durationMs: Number(r.time ?? r.durationMs ?? 3_600_000),
    }))
    .filter((r) => r.role);

  return [...permanent, ...timed];
}

function mapSticky(raw: unknown): StickyEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((r: any) => ({
      user: String(r.user ?? ''),
      roles: Array.isArray(r.roles) ? r.roles.map(String) : [],
    }))
    .filter((r) => r.user);
}

function StickyRolesPanel({
  entries,
  guildRoles,
  loading,
  onChange,
}: {
  entries: StickyEntry[];
  guildRoles: { id: string; name: string; color?: number }[];
  loading: boolean;
  onChange: (next: StickyEntry[]) => void;
}) {
  const [page, setPage] = useState(0);
  const [editEntry, setEditEntry] = useState<StickyEntry | null>(null);
  const [deleteEntry, setDeleteEntry] = useState<StickyEntry | null>(null);
  const totalPages = Math.max(1, Math.ceil(entries.length / PAGE_SIZE));
  const paginated = entries.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
  const profiles = useUserProfiles(entries.map((e) => e.user));

  function roleName(id: string) {
    return guildRoles.find((r) => r.id === id)?.name ?? id;
  }

  function handleDelete(userId: string) {
    onChange(entries.filter((e) => e.user !== userId));
  }

  function handleEdit(updated: StickyEntry) {
    onChange(entries.map((e) => (e.user === updated.user ? updated : e)));
  }

  return (
    <>
      <section className="rounded-2xl bg-bg-card p-5 flex flex-col gap-4">
        <div>
          <h2 className="text-white/45 text-xs font-semibold uppercase tracking-widest">
            Sticky Role Log
          </h2>
          <p className="text-white/20 text-[10px] mt-0.5">Members with saved roles</p>
        </div>

        {loading ? (
          <ul className="space-y-2">
            {[...Array(3)].map((_, i) => (
              <li
                key={i}
                className="rounded-xl px-3 py-2.5 bg-white/[0.03] space-y-1.5 animate-pulse"
              >
                <div className="h-3 w-24 rounded bg-white/[0.06]" />
                <div className="h-2.5 w-32 rounded bg-white/[0.04]" />
              </li>
            ))}
          </ul>
        ) : entries.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-white/25 text-xs">No sticky role entries yet.</p>
            <p className="text-white/15 text-[10px] mt-1">
              Entries appear when members with roles leave.
            </p>
          </div>
        ) : (
          <>
            <ul className="space-y-1.5">
              {paginated.map((entry) => (
                <li key={entry.user} className="rounded-xl px-3 py-2.5 bg-white/[0.03] group">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <UserBadge
                        userId={entry.user}
                        profile={profiles[entry.user]}
                        inline
                        size="sm"
                      />
                      <p className="text-white/30 text-[10px] mt-0.5 truncate">
                        {entry.roles.length === 0
                          ? 'No roles saved'
                          : entry.roles.slice(0, 3).map(roleName).join(', ') +
                            (entry.roles.length > 3 ? ` +${entry.roles.length - 3}` : '')}
                      </p>
                    </div>
                    <ItemActions
                      label="Sticky role actions"
                      actions={[
                        {
                          label: 'Edit saved roles',
                          icon: 'edit',
                          onSelect: () => setEditEntry(entry),
                        },
                        {
                          label: 'Delete saved roles',
                          icon: 'delete',
                          danger: true,
                          onSelect: () => setDeleteEntry(entry),
                        },
                      ]}
                    />
                  </div>
                </li>
              ))}
            </ul>

            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-1">
                <p className="text-white/20 text-[10px]">
                  {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, entries.length)} of{' '}
                  {entries.length}
                </p>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    disabled={page === 0}
                    className="p-1 rounded-md text-white/30 hover:text-white/70 disabled:opacity-20 transition-colors"
                  >
                    <svg
                      className="w-3 h-3"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                    >
                      <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setPage(i)}
                      className={[
                        'w-5 h-5 rounded text-[10px] font-medium transition-colors',
                        i === page
                          ? 'bg-orange/20 text-orange-warm'
                          : 'text-white/25 hover:text-white/60 hover:bg-white/5',
                      ].join(' ')}
                    >
                      {i + 1}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                    disabled={page === totalPages - 1}
                    className="p-1 rounded-md text-white/30 hover:text-white/70 disabled:opacity-20 transition-colors"
                  >
                    <svg
                      className="w-3 h-3"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                    >
                      <path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {editEntry && (
        <StickyEditModal
          entry={editEntry}
          profile={profiles[editEntry.user]}
          guildRoles={guildRoles}
          onSave={handleEdit}
          onClose={() => setEditEntry(null)}
        />
      )}

      {deleteEntry && (
        <ConfirmDeleteModal
          title="Delete saved roles?"
          description="The saved role snapshot for this member will be removed."
          confirmLabel="Delete roles"
          onConfirm={() => {
            handleDelete(deleteEntry.user);
            setDeleteEntry(null);
          }}
          onClose={() => setDeleteEntry(null)}
        >
          <div className="rounded-xl bg-white/[0.03] px-4 py-3">
            <UserBadge userId={deleteEntry.user} profile={profiles[deleteEntry.user]} inline />
          </div>
        </ConfirmDeleteModal>
      )}
    </>
  );
}

interface Props {
  user: FluxerUser;
  guilds: DashboardGuild[];
  activeGuildId: string;
  userGuild: FluxerGuild & { botPresent: boolean };
  initialData: GuildData;
  guildRoles?: { id: string; name: string; color?: number }[];
}

type RoleDeleteTarget =
  | { kind: 'join'; index: number; name: string; detail: string }
  | { kind: 'bypass'; index: number; name: string; detail: string };

export default function RolesClient({
  user,
  guilds,
  activeGuildId,
  userGuild,
  initialData,
  guildRoles: guildRolesProp = [],
}: Props) {
  const { guild, loading, error, save } = useGuildData(initialData.id);
  const data = guild ?? initialData;
  const guildRoles = (data as any).guildRoles ?? guildRolesProp;

  const [bypass, setBypass] = useState<BypassEntry[]>([]);
  const [joinRoles, setJoinRoles] = useState<JoinRoleEntry[]>([]);
  const [stickyEntries, setStickyEntries] = useState<StickyEntry[]>([]);

  const [bypassModal, setBypassModal] = useState<'create' | BypassEntry | null>(null);
  const [joinModal, setJoinModal] = useState<'create' | JoinRoleEntry | null>(null);
  const [roleDelete, setRoleDelete] = useState<RoleDeleteTarget | null>(null);

  const hydratedForGuild = useRef<string | null>(null);

  useEffect(() => {
    hydratedForGuild.current = null;
  }, [activeGuildId]);

  useEffect(() => {
    if (loading) return;
    if (hydratedForGuild.current === activeGuildId) return;

    setBypass(mapBypass(data.bypassRoles));
    setJoinRoles(mapJoinRoles(data));
    setStickyEntries(mapSticky((data as any).stickyRoles));
    hydratedForGuild.current = activeGuildId;
  }, [loading, activeGuildId, data]);

  async function handleSave(updates: Partial<GuildData>) {
    try {
      await save(updates);
      showToast('Settings saved', {
        description: 'Your role configuration has been updated.',
      });
    } catch {
      showErrorToast('Error', {
        description: 'Failed to save configuration settings.',
      });
    }
  }

  function persistJoinRoles(
    entriesOrUpdater: JoinRoleEntry[] | ((prev: JoinRoleEntry[]) => JoinRoleEntry[])
  ) {
    setJoinRoles((prev) => {
      const next =
        typeof entriesOrUpdater === 'function' ? entriesOrUpdater(prev) : entriesOrUpdater;
      const { joinRoles: jr, timedRoles: tr } = saveJoinRoles(next);
      handleSave({ joinRoles: jr as any, timedRoles: tr as any });
      return next;
    });
  }

  function roleName(id: string) {
    return guildRoles.find((r: Roles) => r.id === id)?.name ?? id;
  }

  const iconUrl = userGuild.icon
    ? (userGuild.icon.startsWith('http://') || userGuild.icon.startsWith('https://')
        ? userGuild.icon
        : `https://fluxerusercontent.com/icons/${userGuild.id}/${userGuild.icon}.png?size=64`)
    : null;

  useDashboardToasts(loading, error);

  return (
    <div className="min-h-screen bg-bg-dark flex">
      <Sidebar
        user={user}
        guilds={guilds}
        activeGuildId={activeGuildId}
        currentPage="dashboard"
      />
      <main className="flex-1 px-6 py-8 max-w-5xl mx-auto w-full">
        <div className="flex items-center gap-4 mb-8 pb-5 border-b border-white/5">
          {iconUrl ? (
            <Image
              src={iconUrl}
              alt={userGuild.name ?? ''}
              width={40}
              height={40}
              className="h-10 w-10 rounded-xl object-cover"
            />
          ) : (
            <div className="w-10 h-10 rounded-xl bg-orange/15 flex items-center justify-center text-orange-warm font-bold">
              {(userGuild.name ?? 'S')[0]}
            </div>
          )}
          <div>
            <h1 className="text-xl font-extrabold text-white">Roles & Permissions</h1>
            <p className="text-white/40 text-xs mt-0.5">{userGuild.name}</p>
          </div>
        </div>

        <div className="rounded-xl bg-bg-card px-6 py-1 mb-5">
          {loading ? (
            <div className="py-3.5">
              <Skeleton className="h-5 w-full" />
            </div>
          ) : (
            <SettingRow
              label="Sticky Roles"
              description="Re-assign roles to members when they rejoin."
            >
              <Toggle
                value={data.stickyRolesEnabled}
                onChangeAction={(v) => handleSave({ stickyRolesEnabled: v })}
              />
            </SettingRow>
          )}
        </div>

        <div className="flex flex-col lg:flex-row gap-5 items-start">
          <div className="w-full lg:w-96 lg:flex-shrink-0">
            <StickyRolesPanel
              entries={stickyEntries}
              guildRoles={guildRoles}
              loading={loading}
              onChange={(next) => {
                setStickyEntries(next);
                handleSave({ stickyRoles: next as any });
              }}
            />
          </div>

          <div className="flex-1 min-w-0 space-y-5">
            <section className="rounded-2xl bg-bg-card p-6">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-white/45 text-xs font-semibold uppercase tracking-widest">
                    Join Roles
                  </h2>
                  <p className="text-white/20 text-[10px] mt-0.5">
                    Automatically assigned when a member joins
                  </p>
                </div>
                {!loading && (
                  <button
                    type="button"
                    onClick={() => setJoinModal('create')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange/10 hover:bg-orange/20 text-orange-warm text-xs font-medium transition-colors focus-visible:outline-none"
                  >
                    <svg
                      className="w-3 h-3"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                    >
                      <path d="M12 5v14M5 12h14" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    New join role
                  </button>
                )}
              </div>

              {loading ? (
                <ul className="space-y-2">
                  <RoleRowSkeleton />
                  <RoleRowSkeleton />
                </ul>
              ) : joinRoles.length === 0 ? (
                <div className="text-center py-6">
                  <p className="text-white/30 text-sm">No join roles configured.</p>
                  <button
                    type="button"
                    onClick={() => setJoinModal('create')}
                    className="mt-2 text-orange-warm/70 hover:text-orange-warm text-xs transition-colors"
                  >
                    Add one →
                  </button>
                </div>
              ) : (
                <ul className="space-y-2">
                  {joinRoles.map((entry, i) => (
                    <li
                      key={`${entry.role}-${i}`}
                      className="rounded-xl px-4 py-3 flex items-center gap-3 bg-white/[0.03] group"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-white/80 text-sm font-medium truncate">
                          {roleName(entry.role)}
                        </p>
                        <p className="text-white/30 text-xs mt-0.5">
                          {entry.type === 'timed'
                            ? `Timed · assigned after ${formatDuration(entry.durationMs ?? 3_600_000)}`
                            : 'Automatically assigned'}
                        </p>
                      </div>
                      <ItemActions
                        label="Join role actions"
                        actions={[
                          {
                            label: 'Edit join role',
                            icon: 'edit',
                            onSelect: () => setJoinModal(entry),
                          },
                          {
                            label: 'Delete join role',
                            icon: 'delete',
                            danger: true,
                            onSelect: () =>
                              setRoleDelete({
                                kind: 'join',
                                index: i,
                                name: roleName(entry.role),
                                detail:
                                  entry.type === 'timed'
                                    ? `Timed · assigned after ${formatDuration(entry.durationMs ?? 3_600_000)}`
                                    : 'Automatically assigned',
                              }),
                          },
                        ]}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-2xl bg-bg-card p-6">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-white/45 text-xs font-semibold uppercase tracking-widest">
                    Bypass Roles
                  </h2>
                  <p className="text-white/20 text-[10px] mt-0.5">
                    Bypass permission locks on commands
                  </p>
                </div>
                {!loading && (
                  <button
                    type="button"
                    onClick={() => setBypassModal('create')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange/10 hover:bg-orange/20 text-orange-warm text-xs font-medium transition-colors focus-visible:outline-none"
                  >
                    <svg
                      className="w-3 h-3"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                    >
                      <path d="M12 5v14M5 12h14" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    New bypass role
                  </button>
                )}
              </div>

              {loading ? (
                <ul className="space-y-2">
                  <RoleRowSkeleton />
                  <RoleRowSkeleton />
                </ul>
              ) : bypass.length === 0 ? (
                <div className="text-center py-6">
                  <p className="text-white/30 text-sm">No bypass roles configured.</p>
                  <button
                    type="button"
                    onClick={() => setBypassModal('create')}
                    className="mt-2 text-orange-warm/70 hover:text-orange-warm text-xs transition-colors"
                  >
                    Add one →
                  </button>
                </div>
              ) : (
                <ul className="space-y-2">
                  {bypass.map((entry, i) => (
                    <li
                      key={`${entry.role}-${i}`}
                      className="rounded-xl px-4 py-3 flex items-center gap-3 bg-white/[0.03] group"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-white/80 text-sm font-medium truncate">
                          {roleName(entry.role)}
                        </p>
                        <p className="text-white/30 text-xs mt-0.5 truncate">
                          {entry.commands.length === 0 || entry.commands.includes('all')
                            ? 'Bypasses all restrictions'
                            : entry.commands.join(', ')}
                        </p>
                      </div>
                      <ItemActions
                        label="Bypass role actions"
                        actions={[
                          {
                            label: 'Edit bypass role',
                            icon: 'edit',
                            onSelect: () => setBypassModal(entry),
                          },
                          {
                            label: 'Delete bypass role',
                            icon: 'delete',
                            danger: true,
                            onSelect: () =>
                              setRoleDelete({
                                kind: 'bypass',
                                index: i,
                                name: roleName(entry.role),
                                detail:
                                  entry.commands.length === 0 || entry.commands.includes('all')
                                    ? 'Bypasses all restrictions'
                                    : entry.commands.join(', '),
                              }),
                          },
                        ]}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </main>

      {bypassModal === 'create' && (
        <BypassModal
          roles={guildRoles}
          onSave={(entry) => {
            setBypass((prev) => {
              const next = [...prev, entry];
              handleSave({ bypassRoles: next as any });
              return next;
            });
          }}
          onClose={() => setBypassModal(null)}
        />
      )}

      {bypassModal && bypassModal !== 'create' && (
        <BypassModal
          roles={guildRoles}
          initial={bypassModal}
          onSave={(entry) => {
            setBypass((prev) => {
              const next = prev.map((b) => (b.role === bypassModal.role ? entry : b));
              handleSave({ bypassRoles: next as any });
              return next;
            });
          }}
          onClose={() => setBypassModal(null)}
        />
      )}

      {joinModal === 'create' && (
        <JoinRoleModal
          roles={guildRoles}
          onSave={(entry) => persistJoinRoles((prev) => [...prev, entry])}
          onClose={() => setJoinModal(null)}
        />
      )}

      {joinModal && joinModal !== 'create' && (
        <JoinRoleModal
          roles={guildRoles}
          initial={joinModal}
          onSave={(entry) => {
            persistJoinRoles((prev) =>
              prev.map((j) => (j.role === joinModal.role ? entry : j))
            );
          }}
          onClose={() => setJoinModal(null)}
        />
      )}

      {roleDelete && (
        <ConfirmDeleteModal
          title={roleDelete.kind === 'join' ? 'Delete join role?' : 'Delete bypass role?'}
          description={
            roleDelete.kind === 'join'
              ? 'This role will no longer be assigned automatically when members join.'
              : 'This role will stop bypassing command permission restrictions.'
          }
          confirmLabel="Delete role"
          onConfirm={() => {
            if (roleDelete.kind === 'join') {
              persistJoinRoles((prev) => prev.filter((_, index) => index !== roleDelete.index));
            } else {
              setBypass((prev) => {
                const next = prev.filter((_, index) => index !== roleDelete.index);
                handleSave({ bypassRoles: next as any });
                return next;
              });
            }
            setRoleDelete(null);
          }}
          onClose={() => setRoleDelete(null)}
        >
          <div className="rounded-xl bg-white/[0.03] px-4 py-3">
            <p className="text-sm font-medium text-white/80">{roleDelete.name}</p>
            <p className="mt-1 text-xs text-white/30">{roleDelete.detail}</p>
          </div>
        </ConfirmDeleteModal>
      )}
    </div>
  );
}