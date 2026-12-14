import { useState, useEffect, useRef } from 'react';
import { TwemojiImg, isUnicodeEmoji } from '@/components/ui/Twemoji';
import ChannelDropdown from '@/components/ui/ChannelDropdown';
import SelectDropdown from '@/components/ui/SelectDropdown';
import ReactionSelect from '@/components/ui/ReactionSelect';
import RolesDropdown from '@/components/ui/RolesDropdown';
import { showErrorToast, showToast } from '@/components/ui/Toast';
import { Pagination } from '@/components/ui/Pagination';
import { Toggle } from '@/components/ui/Toggle';
import ChannelBadge from '@/components/ui/ChannelBadge';
import { useChannelProfiles, KnownChannel } from '@/hooks/useChannelProfiles';

const MESSAGE_CACHE_TTL_MS = 5 * 60_000;
const VIEW_ROLES_PER_PAGE = 4;
const ROLE_SWAP_TOKEN = '\u0000role-placeholder-swap\u0000';

function swapRolePlaceholders(content: string, first: string, second: string) {
  if (!content || !first || !second || first === second) return content;
  const a = `{role:${first}}`;
  const b = `{role:${second}}`;
  if (!content.includes(a) || !content.includes(b)) return content;
  return content
    .split(a)
    .join(ROLE_SWAP_TOKEN)
    .split(b)
    .join(a)
    .split(ROLE_SWAP_TOKEN)
    .join(b);
}

export interface ReactionRoleMapping {
  emoji: string;
  emojiKey?: string;
  role: string;
  name: string;
  position?: number;
}

export interface ReactionRoleEntry {
  msgId: string;
  chanId: string;
  roles: ReactionRoleMapping[];
  exclusive?: boolean | null;
  type?: 'content' | 'embed' | 'custom';
  custom?: boolean;
  authorId?: string | null;
  content?: string;
}

function cacheKey(guildId: string, msgId: string) {
  return `${guildId}:${msgId}`;
}

interface CachedMessage {
  content: string;
  type: 'content' | 'embed';
  useMention: boolean;
  fetchedAt: number;
}

const messageCache = new Map<string, CachedMessage>();

export function invalidateCachedMessage(guildId: string, msgId: string) {
  messageCache.delete(cacheKey(guildId, msgId));
}

export function getCachedMessage(guildId: string, msgId: string): CachedMessage | null {
  const entry = messageCache.get(cacheKey(guildId, msgId));
  if (!entry) return null;
  if (Date.now() - entry.fetchedAt > MESSAGE_CACHE_TTL_MS) {
    messageCache.delete(cacheKey(guildId, msgId));
    return null;
  }
  return entry;
}

function setCachedMessage(
  guildId: string,
  msgId: string,
  data: Omit<CachedMessage, 'fetchedAt'>
) {
  messageCache.set(cacheKey(guildId, msgId), {
    ...data,
    fetchedAt: Date.now(),
  });
}

const MESSAGE_LINK_RE = /(\d{17,20})\/(\d{17,20})\/(\d{17,20})/;

function parseMessageLink(value: string) {
  const match = String(value || '').match(MESSAGE_LINK_RE);
  if (!match) return null;
  return { guildId: match[1], channelId: match[2], messageId: match[3] };
}


export function ReactionRoleModal({
  initial,
  channels,
  emojis,
  roles,
  saving,
  guildId,
  onSaved,
  onClose,
}: {
  initial?: ReactionRoleEntry;
  channels: { id: string; name: string; type: number; parentId: string }[];
  emojis: { id: string; name: string; animated: boolean; url: string }[];
  roles: { id: string; name: string; color?: number }[];
  saving?: boolean;
  guildId: string;
  onSaved: (item: ReactionRoleEntry) => void;
  onClose: () => void;
}) {
  const initialCustom = initial?.custom === true;
  const [type, setType] = useState<'content' | 'embed' | 'custom'>(
    initialCustom ? 'custom' : initial?.type === 'embed' ? 'embed' : 'content'
  );
  const [channelId, setChannelId] = useState(initial?.chanId || '');
  const [content, setContent] = useState(initial?.content || '');
  const [contentLoading, setContentLoading] = useState(!!initial && !initialCustom);
  const [messageLink, setMessageLink] = useState(
    initialCustom ? `https://fluxer.com/channels/${guildId}/${initial?.chanId}/${initial?.msgId}` : ''
  );
  const [mappings, setMappings] = useState<ReactionRoleMapping[]>(
    initial?.roles?.length
      ? initial.roles.map((r, i) => ({
          emoji: r.emoji,
          role: r.role,
          name: r.name || '',
          position: r.position ?? i + 1,
        }))
      : [{ emoji: '', role: '', name: '', position: 1 }]
  );
  const [useMention, setUseMention] = useState(false);
  const [exclusive, setExclusive] = useState(!!(initial?.exclusive));
  const [submitting, setSubmitting] = useState(false);
  const [mappingPage, setMappingPage] = useState(0);
  const MAPPINGS_PER_PAGE = 6;

  const typeOptions = [
    { value: 'content', label: 'Text Message' },
    { value: 'embed', label: 'Embed' },
    { value: 'custom', label: 'Custom message' },
  ];

  function updateMapping(idx: number, patch: Partial<ReactionRoleMapping>) {
    setMappings((prev) =>
      prev.map((m, i) => {
        if (i !== idx) return m;
        const next = { ...m, ...patch };
        if (patch.role) {
          const found = roles.find((r) => r.id === patch.role);
          if (found) next.name = found.name;
        }
        return next;
      })
    );
  }

  function addMapping() {
    if (mappings.length >= 30) return;
    setMappings((p) => [...p, { emoji: '', role: '', name: '', position: p.length + 1 }]);
    setMappingPage(Math.floor(mappings.length / MAPPINGS_PER_PAGE));
  }

  function removeMapping(idx: number) {
    if (mappings.length <= 1) return;
    setMappings((p) => p.filter((_, i) => i !== idx));
  }

  function moveMapping(idx: number, delta: -1 | 1) {
    const target = idx + delta;
    if (target < 0 || target >= mappings.length) return;

    setMappings((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next.map((m, i) => ({ ...m, position: i + 1 }));
    });

    const first = mappings[idx]?.name;
    const second = mappings[target]?.name;
    if (first && second) setContent((text) => swapRolePlaceholders(text, first, second));

    setMappingPage(Math.floor(target / MAPPINGS_PER_PAGE));
  }

  useEffect(() => {
    const totalPages = Math.max(1, Math.ceil(mappings.length / MAPPINGS_PER_PAGE));
    if (mappingPage > totalPages - 1) setMappingPage(totalPages - 1);
  }, [mappings.length, mappingPage]);

  const mappingTotalPages = Math.max(1, Math.ceil(mappings.length / MAPPINGS_PER_PAGE));
  const mappingSlice = mappings.slice(
    mappingPage * MAPPINGS_PER_PAGE,
    mappingPage * MAPPINGS_PER_PAGE + MAPPINGS_PER_PAGE
  );

  function buildFinalContent(): string {
    let text = content.trim();
    if (useMention && !text.includes('{mention}')) {
      text = `{mention}\n${text}`;
    }
    for (const m of mappings) {
      if (!m.name) continue;
      const placeholder = `{role:${m.name}}`;
      if (!text.includes(placeholder)) {
        text += `\n${placeholder}`;
      }
    }
    return text.slice(0, type === 'embed' ? 4040 : 1960);
  }

  const handleSubmit = async (e: React.SubmitEvent) => {
    e.preventDefault();
    if (submitting || saving) return;
    if (type !== 'custom' && !channelId) return;

    const clean = mappings
      .map((m) => ({
        emoji: m.emoji.trim(),
        role: m.role,
        name: m.name || roles.find((r) => r.id === m.role)?.name || '',
        position: m.position,
      }))
      .filter((m) => m.emoji && m.role);

    if (clean.length === 0) {
      showErrorToast('Error', { description: 'Add at least one emoji + role pair.' });
      return;
    }

    let customTarget: { channelId: string; messageId: string } | null = null;
    if (type === 'custom') {
      if (initialCustom) {
        customTarget = { channelId: initial!.chanId, messageId: initial!.msgId };
      } else {
        const link = parseMessageLink(messageLink);
        if (link) {
          customTarget = { channelId: link.channelId, messageId: link.messageId };
        } else if (/^\d{17,20}$/.test(messageLink.trim()) && channelId) {
          customTarget = { channelId, messageId: messageLink.trim() };
        }
      }

      if (!customTarget) {
        showErrorToast('Error', { description: 'Add a valid message link or message ID.' });
        return;
      }
    }

    const finalContent = type === 'custom' ? '' : buildFinalContent();
    if (type !== 'custom' && !finalContent.trim()) {
      showErrorToast('Error', { description: 'Message content cannot be empty.' });
      return;
    }

    try {
      setSubmitting(true);

      const body =
        type === 'custom'
          ? {
              custom: true,
              channelId: customTarget!.channelId,
              messageId: customTarget!.messageId,
              roles: clean,
              exclusive: exclusive || null,
            }
          : {
              type,
              channelId,
              content: finalContent,
              roles: clean,
              exclusive: exclusive || null,
              useMention,
            };

      let res: Response;
      if (initial) {
        res = await fetch(`/api/bot/guilds/${guildId}/reactionroles/${initial.msgId}`, {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
      } else {
        res = await fetch(`/api/bot/guilds/${guildId}/reactionroles`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
      }

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Save failed');
      }

      const data = await res.json();
      if (!data?.entry) throw new Error(data?.error || 'Save failed');

      if (type === 'custom') {
        invalidateCachedMessage(guildId, data.entry.msgId);
      } else {
        setCachedMessage(guildId, data.entry.msgId, {
          content: finalContent,
          type,
          useMention,
        });
      }
      onSaved(data.entry as ReactionRoleEntry);
      if (Array.isArray(data.failedReactions) && data.failedReactions.length > 0) {
        showErrorToast('Saved, but reactions were not added', {
          description: `Could not add: ${data.failedReactions.join(' ')}`,
        });
      } else {
        showToast(
          initial ? 'Setup updated' : type === 'custom' ? 'Custom setup created' : 'Message created',
          {
            description:
              type === 'custom'
                ? 'Reactions were added to the existing message.'
                : 'Reaction roles are now live.',
          }
        );
      }
    } catch (err: any) {
      console.log(err);
      showErrorToast('Error', { description: err?.message || 'Failed to save.' });
    } finally {
      setSubmitting(false);
    }
  };

  const busy = submitting || !!saving;

  const autocompleteRoles = mappings
    .filter((m) => m.role && m.name)
    .map((m) => ({ id: m.role, name: m.name, color: roles.find((r) => r.id === m.role)?.color }));

  const roleSuggestions =
    autocompleteRoles.length > 0
      ? autocompleteRoles
      : roles.map((r) => ({ id: r.id, name: r.name, color: r.color }));

  useEffect(() => {
    if (!initial?.msgId || initialCustom) {
      setContentLoading(false);
      return;
    }

    const cached = getCachedMessage(guildId, initial.msgId);
    if (cached) {
      setContent(cached.content);
      setType(cached.type);
      setUseMention(cached.useMention);
      setContentLoading(false);
      return;
    }

    let cancelled = false;

    (async () => {
      setContentLoading(true);
      try {
        const res = await fetch(
          `/api/bot/guilds/${guildId}/reactionroles/${initial.msgId}`,
          { credentials: 'include' }
        );
        if (!res.ok) return;

        const data = await res.json();
        if (cancelled) return;

        const content = typeof data.content === 'string' ? data.content : '';
        const type = data.type === 'embed' ? 'embed' : 'content';
        const useMention = !!data.useMention;

        setContent(content);
        setType(type);
        setUseMention(useMention);

        setCachedMessage(guildId, initial.msgId, { content, type, useMention });
      } catch {
      } finally {
        if (!cancelled) setContentLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [initial?.msgId, initialCustom, guildId]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={busy ? undefined : onClose} />
      <div className="relative w-full max-w-lg lg:max-w-4xl rounded-2xl bg-[#160a0a] shadow-2xl overflow-visible">
        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-[#2A1313]">
          <div>
            <h2 className="text-white font-bold text-lg">
              {initialCustom
                ? 'Edit Custom Reaction Roles'
                : initial
                  ? 'Edit Reaction Role Message'
                  : 'New Reaction Role Message'}
            </h2>
            <p className="text-white/30 text-xs mt-0.5">
              {type === 'custom' ? 'Members react to an existing message' : 'Members react to get roles'}
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={busy} className="text-white/40 hover:text-white text-xl">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 max-h-[80vh] overflow-y-auto">
          <div className="space-y-5 lg:grid lg:grid-cols-2 lg:gap-5 lg:space-y-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 lg:col-start-1">
            <div className="flex flex-col min-w-0">
              <label className="block text-white/50 text-xs font-medium mb-1.5">Type</label>
              <div className="h-10 [&_>_*]:!h-10 [&_>_*]:!min-h-[40px] [&_button]:!h-10 [&_button]:!min-h-[40px]">
                <SelectDropdown
                  label=""
                  value={type}
                  onChange={(v) => {
                    setType(v as any);
                    if (v === 'custom') setContentLoading(false);
                  }}
                  options={typeOptions}
                />
              </div>
            </div>
            <div className="flex flex-col min-w-0">
              <label className="block text-white/50 text-xs font-medium mb-1.5">Channel</label>
              <div className="h-10 [&_>_*]:!h-10 [&_>_*]:!min-h-[40px] [&_button]:!h-10 [&_button]:!min-h-[40px]">
                <ChannelDropdown
                  channels={channels}
                  value={channelId}
                  onChangeAction={setChannelId}
                />
              </div>
            </div>
          </div>

          {type === 'custom' && (
            <div className="lg:col-start-1">
              <label className="block text-white/50 text-xs font-medium mb-1.5">
                Message link or ID
              </label>
              <input
                value={messageLink}
                onChange={(e) => setMessageLink(e.target.value)}
                disabled={initialCustom}
                placeholder="https://fluxer.com/channels/.../.../..."
                className="w-full h-10 bg-white/5 rounded-lg px-3 text-sm text-white placeholder-white/30 focus:outline-none focus:ring-1 focus:ring-orange disabled:opacity-60"
              />
              <p className="text-white/25 text-[10px] mt-1.5">
                The bot adds the reactions below to this existing message. It never edits or deletes it.
              </p>
            </div>
          )}

          {type !== 'custom' && (
            <div className="lg:col-start-1">
              <label className="block text-white/50 text-xs font-medium mb-1.5">
                Message content
                <span className="text-white/25 ml-1">Use {'{role:Name}'} placeholders</span>
              </label>
              {contentLoading ? (
                <div className="w-full h-[132px] bg-white/5 rounded-lg flex items-center justify-center">
                  <p className="text-white/30 text-xs animate-pulse">Loading message…</p>
                </div>
              ) : (
                <RoleAutocompleteTextarea
                  value={content}
                  onChange={setContent}
                  roles={roleSuggestions}
                  placeholder={`**Pick a color!**\n\n{role:Blue}\n{role:Red}\n{role:Purple}`}
                />
              )}
              <p className="text-white/25 text-[10px] mt-1.5">
                Type <code className="text-orange-light/70">{'{role:'}</code> then a role name - Tab or click to complete.
              </p>
            </div>
          )}

          <div className="rounded-xl bg-white/[0.03] p-4 space-y-3 lg:col-start-2 lg:row-start-1 lg:row-span-3 lg:self-start">
            <div className="flex items-center justify-between">
              <p className="text-white/40 text-xs font-semibold uppercase tracking-widest">
                Emoji → Role
                <span className="text-white/20 normal-case tracking-normal ml-1.5">
                  ({mappings.length})
                </span>
              </p>
              {mappings.length < 30 && (
                <button
                  type="button"
                  onClick={addMapping}
                  className="text-xs text-orange-warm hover:text-orange px-2 py-0.5 rounded bg-orange/10 hover:bg-orange/20 transition-colors"
                >
                  + Add
                </button>
              )}
            </div>

            <div className="space-y-2">
              {mappingSlice.map((m, sliceIdx) => {
                const i = mappingPage * MAPPINGS_PER_PAGE + sliceIdx;
                const selectedRolesElsewhere = new Set(
                  mappings
                    .filter((_, j) => j !== i && mappings[j].role)
                    .map((mm) => mm.role)
                );
                const availableRoles = roles.filter(
                  (r) => r.id === m.role || !selectedRolesElsewhere.has(r.id)
                );

                const selectedEmojisElsewhere = new Set(
                  mappings
                    .filter((_, j) => j !== i && mappings[j].emoji)
                    .map((mm) => mm.emoji)
                );
                const availableCustomEmojis = (emojis ?? []).filter((e) => {
                  const candidates = [
                    e.id,
                    e.name,
                    `<:${e.name}:${e.id}>`,
                    `<a:${e.name}:${e.id}>`,
                  ];
                  const isCurrent = candidates.some((c) => c === m.emoji) || m.emoji?.includes(e.id);
                  if (isCurrent) return true;
                  return !candidates.some((c) => selectedEmojisElsewhere.has(c));
                });

                return (
                  <div key={i} className="flex items-center gap-2">
                    <div className="w-28 flex-shrink-0">
                      <ReactionSelect
                        value={m.emoji}
                        onChange={(emoji) => updateMapping(i, { emoji })}
                        customEmojis={availableCustomEmojis}
                        hiddenEmojis={[...selectedEmojisElsewhere].filter(
                          (em) => em && em !== m.emoji
                        )}
                      />
                    </div>
                    <div className="flex-1 min-w-0 h-10 min-h-[40px] [&_>_*]:!h-10 [&_>_*]:!min-h-[40px] [&_button]:!h-10 [&_button]:!min-h-[40px]">
                      <RolesDropdown
                        roles={availableRoles}
                        value={m.role}
                        onChange={(id) => updateMapping(i, { role: id })}
                        showAssignWarning
                      />
                    </div>
                    {mappings.length > 1 && (
                      <div className="h-10 min-h-[40px] w-7 flex-shrink-0 flex flex-col rounded-lg overflow-hidden bg-white/[0.03]">
                        <button
                          type="button"
                          onClick={() => moveMapping(i, -1)}
                          disabled={i === 0}
                          aria-label="Move role up"
                          title="Move up"
                          className="flex-1 flex items-center justify-center text-white/25 hover:text-white hover:bg-white/10 disabled:opacity-25 disabled:hover:bg-transparent disabled:hover:text-white/25 transition-colors"
                        >
                          <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <path d="M6 15l6-6 6 6" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          onClick={() => moveMapping(i, 1)}
                          disabled={i === mappings.length - 1}
                          aria-label="Move role down"
                          title="Move down"
                          className="flex-1 flex items-center justify-center text-white/25 hover:text-white hover:bg-white/10 disabled:opacity-25 disabled:hover:bg-transparent disabled:hover:text-white/25 transition-colors"
                        >
                          <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>
                      </div>
                    )}
                    {mappings.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeMapping(i)}
                        className="h-10 w-10 min-h-[40px] flex-shrink-0 flex items-center justify-center text-white/25 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                      >
                        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
                        </svg>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <Pagination
              page={mappingPage}
              totalPages={mappingTotalPages}
              total={mappings.length}
              pageSize={MAPPINGS_PER_PAGE}
              onChange={setMappingPage}
            />
          </div>

          <div className="space-y-3 lg:col-start-1 lg:self-start">
            {type !== 'custom' && (
              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <p className="text-white/70 text-xs">Use role mentions</p>
                  <p className="text-white/25 text-[10px]">Show {'<@&id>'} instead of role names</p>
                </div>
                <Toggle value={useMention} onChangeAction={setUseMention} />
              </label>
            )}
            <label className="flex items-center justify-between cursor-pointer">
              <div>
                <p className="text-white/70 text-xs">Exclusive</p>
                <p className="text-white/25 text-[10px]">Only one role from this message at a time</p>
              </div>
              <Toggle value={exclusive} onChangeAction={setExclusive} />
            </label>
          </div>

          </div>

          <div className="flex gap-3 pt-6">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="flex-1 py-3 bg-white/5 hover:bg-white/10 rounded-xl text-white/70 font-medium disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                busy ||
                mappings.every((m) => !m.emoji || !m.role) ||
                (type === 'custom'
                  ? !initialCustom && !parseMessageLink(messageLink) && !(/^\d{17,20}$/.test(messageLink.trim()) && channelId)
                  : !channelId)
              }
              className="flex-1 py-3 bg-orange hover:bg-orange-bright disabled:opacity-50 rounded-xl font-semibold text-white"
            >
              {busy ? 'Saving…' : initial ? 'Save Changes' : type === 'custom' ? 'Create Custom Setup' : 'Create Message'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function RoleAutocompleteTextarea({
  value,
  onChange,
  roles,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  roles: { id: string; name: string; color?: number }[];
  placeholder?: string;
}) {
  const taRef = useRef<HTMLTextAreaElement>(null);
  const [dropdown, setDropdown] = useState<{
    start: number;
    query: string;
    active: number;
  } | null>(null);

  const filtered = (() => {
    if (!dropdown) return [];
    const q = dropdown.query.toLowerCase();
    return roles
      .filter((r) => r.name.toLowerCase().includes(q) || r.id.includes(q))
      .slice(0, 8);
  })();

  function detectTrigger(text: string, cursor: number) {
    const before = text.slice(0, cursor);
    const match = before.match(/\{role:([^\s}]*)$/i);
    if (match) {
      return { start: match.index!, query: match[1] };
    }
    return null;
  }

  function handleChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const v = e.target.value;
    const pos = e.target.selectionStart ?? v.length;
    onChange(v);

    const trigger = detectTrigger(v, pos);
    if (trigger) {
      setDropdown({ ...trigger, active: 0 });
    } else {
      setDropdown(null);
    }
  }

  function insertRole(role: { id: string; name: string }) {
    if (!dropdown || !taRef.current) return;

    const before = value.slice(0, dropdown.start);
    const after = value.slice(taRef.current.selectionStart);
    const inserted = `{role:${role.name}}`;
    const next = before + inserted + after;
    onChange(next);
    setDropdown(null);

    requestAnimationFrame(() => {
      const pos = before.length + inserted.length;
      taRef.current?.setSelectionRange(pos, pos);
      taRef.current?.focus();
    });
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (!dropdown || filtered.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setDropdown((d) =>
        d ? { ...d, active: Math.min(d.active + 1, filtered.length - 1) } : d
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setDropdown((d) => (d ? { ...d, active: Math.max(d.active - 1, 0) } : d));
    } else if (e.key === 'Tab' || e.key === 'Enter') {
      e.preventDefault();
      insertRole(filtered[dropdown.active] ?? filtered[0]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setDropdown(null);
    }
  }

  return (
    <div className="relative">
      <textarea
        ref={taRef}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onBlur={() => setTimeout(() => setDropdown(null), 150)}
        rows={5}
        placeholder={placeholder}
        className="w-full h-[132px] bg-white/5 rounded-lg px-3 py-3 text-sm text-white placeholder-white/30 resize-y font-mono focus:outline-none focus:ring-1 focus:ring-orange"
      />

      {dropdown && filtered.length > 0 && (
        <div className="absolute left-0 right-0 top-full mt-1 z-50 rounded-xl bg-[#1a0e0e] border border-white/10 shadow-2xl overflow-hidden max-h-48 overflow-y-auto">
          {filtered.map((role, i) => (
            <button
              key={role.id}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => insertRole(role)}
              className={[
                'w-full flex items-center gap-2.5 px-3 py-2 text-xs text-left transition-colors',
                i === dropdown.active
                  ? 'bg-orange/15 text-white'
                  : 'text-white/70 hover:bg-white/5 hover:text-white',
              ].join(' ')}
            >
              <span
                className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                style={{
                  backgroundColor: role.color
                    ? `#${role.color.toString(16).padStart(6, '0')}`
                    : '#888',
                }}
              />
              <span className="truncate font-medium">{role.name}</span>
              <span className="ml-auto text-white/25 font-mono text-[10px] truncate max-w-[80px]">
                {role.id}
              </span>
            </button>
          ))}
          <div className="px-3 py-1.5 border-t border-white/5 text-[10px] text-white/25">
            ↑↓ navigate · Tab / Enter select · Esc close
          </div>
        </div>
      )}
    </div>
  );
}

export function ViewModal({
  guildId,
  item,
  guildChannels = [],
  roleName,
  onToggleExclusive,
  onClose,
}: {
  guildId: string;
  item: ReactionRoleEntry;
  guildChannels?: KnownChannel[];
  roleName: (id: string) => string;
  onToggleExclusive: () => void;
  onClose: () => void;
}) {
  const [rolePage, setRolePage] = useState(0);

  const channelProfiles = useChannelProfiles(
    item.chanId ? [item.chanId] : [],
    guildChannels
  );

  const sortedRoles = item.roles
    .slice()
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

  const roleTotalPages = Math.max(1, Math.ceil(sortedRoles.length / VIEW_ROLES_PER_PAGE));
  const roleSlice = sortedRoles.slice(
    rolePage * VIEW_ROLES_PER_PAGE,
    rolePage * VIEW_ROLES_PER_PAGE + VIEW_ROLES_PER_PAGE
  );

  useEffect(() => {
    if (rolePage > roleTotalPages - 1) setRolePage(Math.max(0, roleTotalPages - 1));
  }, [sortedRoles.length, rolePage, roleTotalPages]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-[#160a0a] rounded-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between p-5 border-b border-[#2A1313]">
          <div>
            <h2 className="text-white text-lg font-bold">
              {item.custom ? 'Custom Reaction Roles' : 'Reaction Role Message'}
            </h2>
            <p className="text-white/30 text-xs mt-0.5">
              {item.roles.length} role{item.roles.length !== 1 ? 's' : ''}
              {item.custom ? ' • Existing message' : ''}
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-white/40 hover:text-white text-xl">
            ✕
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-white/[0.03] px-3 py-2.5">
              <p className="text-white/40 text-[10px] uppercase tracking-wider mb-0.5">Channel</p>
              <ChannelBadge
                channelId={item.chanId}
                profile={channelProfiles[item.chanId]}
              />
            </div>
            <div className="rounded-xl bg-white/[0.03] px-3 py-2.5">
              <p className="text-white/40 text-[10px] uppercase tracking-wider mb-0.5">Message ID</p>
              <p className="text-white font-mono text-xs truncate">{item.msgId}</p>
            </div>
          </div>

          <div className="rounded-xl bg-white/[0.03] px-3 py-2.5 flex items-center justify-between">
            <div>
              <p className="text-white/40 text-[10px] uppercase tracking-wider mb-0.5">Exclusive</p>
              <p className="text-white text-xs">{item.exclusive ? 'On - only one role at a time' : 'Off'}</p>
            </div>
            <button
              type="button"
              onClick={onToggleExclusive}
              className="text-xs text-orange-warm hover:text-orange px-2 py-1 rounded bg-orange/10 hover:bg-orange/20"
            >
              Toggle
            </button>
          </div>

          <div>
            <p className="text-white/40 text-[10px] uppercase tracking-wider mb-1.5">Roles</p>
            <div className="rounded-xl bg-white/[0.03] divide-y divide-white/5">
              {roleSlice.map((r, i) => (
                <div key={`${r.role}-${rolePage * VIEW_ROLES_PER_PAGE + i}`} className="flex items-center gap-3 px-3 py-2.5">
                  {isUnicodeEmoji(r.emoji) ? (
                    <TwemojiImg emoji={r.emoji} size={22} />
                  ) : (
                    <img
                      src={`https://fluxerusercontent.com/emojis/${r?.emojiKey ? r.emojiKey : r.emoji.split(":")[2].replace(">", "")}.webp?animated=${r.emoji.includes('<a:')}&size=240&quality=lossless`}
                      alt=""
                      className="w-5 h-5 object-contain"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-white/80 text-xs font-medium truncate">{roleName(r.role)}</p>
                    <p className="text-white/30 text-[10px] font-mono truncate">{r.role}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-2">
              <Pagination
                page={rolePage}
                totalPages={roleTotalPages}
                total={sortedRoles.length}
                pageSize={VIEW_ROLES_PER_PAGE}
                onChange={setRolePage}
              />
            </div>
          </div>

          <a
            href={`https://fluxer.com/channels/${guildId}/${item.chanId}/${item.msgId}`}
            target="_blank"
            rel="noreferrer"
            className="block text-center text-orange-warm/80 hover:text-orange-warm text-xs py-2"
          >
            Open message in Fluxer →
          </a>
        </div>

        <div className="p-4 border-t border-[#2A1313] flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2 bg-white/5 hover:bg-white/10 rounded-lg text-white text-sm transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export function DeleteConfirmModal({
  item,
  guildChannels = [],
  saving,
  custom = false,
  onConfirm,
  onClose,
}: {
  item: ReactionRoleEntry;
  guildChannels?: KnownChannel[];
  saving?: boolean;
  custom?: boolean;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
}) {
  const [deleting, setDeleting] = useState(false);
  const busy = deleting || !!saving;

  const channelProfiles = useChannelProfiles(
    item.chanId ? [item.chanId] : [],
    guildChannels
  );

  const handleConfirm = async () => {
    if (busy) return;
    try {
      setDeleting(true);
      await onConfirm();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={busy ? undefined : onClose} />
      <div className="relative w-full max-w-sm rounded-2xl bg-[#160a0a] shadow-2xl overflow-hidden">
        <div className="px-6 pt-5 pb-4 border-b border-[#2A1313]">
          <h2 className="text-white font-bold text-lg">
            {custom ? 'Remove custom reaction roles?' : 'Delete reaction role message?'}
          </h2>
          <p className="text-white/30 text-xs mt-0.5">
            {custom
              ? 'The bot will remove its reactions. The message itself will stay.'
              : 'The Fluxer message will also be deleted.'}
          </p>
        </div>
        <div className="px-6 py-5">
          <div className="rounded-xl bg-white/[0.03] px-4 py-3">
            <p className="text-white/80 font-medium text-sm">
              {item.roles.length} role{item.roles.length !== 1 ? 's' : ''}
            </p>
            <p className="text-white/30 text-xs mt-0.5">
              <ChannelBadge
                channelId={item.chanId}
                profile={channelProfiles[item.chanId]}
                inline
              />
            </p>
          </div>
        </div>
        <div className="flex gap-3 px-6 pb-6">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="flex-1 py-3 bg-white/5 hover:bg-white/10 rounded-xl text-white/70 font-medium disabled:opacity-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={busy}
            className="flex-1 py-3 bg-red-500/15 hover:bg-red-500/25 text-red-400 rounded-xl font-semibold disabled:opacity-50 transition-colors"
          >
            {busy ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}