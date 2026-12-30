import { filter, timeRange } from '@vanta-dev/node';
import { getBotApiConfigFor } from './platformServer';
import { getVanta, isVantaConfigured } from './vanta';
import { platformLabel, type Platform } from './platform';
import {
  invalidateDeveloperDbCache,
  loadBlockRows,
  loadDbOverview,
  type DbOverview,
} from './developerDb';
import {
  COMMAND_ALIASES,
  FUNCTION_NAMES,
  WORKER_TEMPLATES,
} from './developerCatalog';
import {
  dayAnchor,
  dayKey,
  formatAgo,
  formatBytes,
  formatInt,
  formatMemory,
  formatMs,
  formatUptime,
  hourOfDay,
  monthDay,
  monthDayFromKey,
} from './developerFormat';
import type {
  BlockedData,
  BotRuntimeInfo,
  CommandCount,
  DatabaseData,
  DatabaseTableInfo,
  DeveloperStatus,
  DeveloperTab,
  DeveloperTabPayload,
  GuildInfo,
  GuildsData,
  HealthCheck,
  HealthData,
  HealthSection,
  HealthSectionPayload,
  NamedCount,
  NumbersData,
  RecentError,
  SeriesPoint,
  ShardInfo,
  UsageData,
  WorkerInfo,
} from './developerTypes';

export type { DeveloperStatus } from './developerTypes';

const DAY = 24 * 60 * 60 * 1000;
const WEEK = 7 * DAY;

const TABLE_META: Record<string, { label: string; description: string }> = {
  guilds: {
    label: 'Servers & settings',
    description:
      'Prefix, tags, stickies, scheduled posts, roles and temp channels.',
  },
  users: {
    label: 'Members',
    description: 'Reminders, reaction reminders, birthdays and timezones.',
  },
  polls: { label: 'Polls', description: 'Polls, options and votes.' },
  giveaways: {
    label: 'Giveaways',
    description: 'Giveaways, entries and winners.',
  },
  events: { label: 'Events', description: 'Scheduled events and reminders.' },
  eventrsvps: { label: 'Event RSVPs', description: 'Event responses.' },
  forms: { label: 'Forms', description: 'Forms and their questions.' },
  formsubmissions: {
    label: 'Form submissions',
    description: 'Form answers and reviews.',
  },
  translations: {
    label: 'Translations',
    description: 'Translated bot strings for every language.',
  },
  blocks: {
    label: 'Blocked targets',
    description: 'Blocked users and servers.',
  },
};

const FIELD_LABELS: Record<string, string> = {
  tags: 'Tags',
  stickies: 'Sticky messages',
  scheduledMessages: 'Scheduled messages',
  tempChannels: 'Temp channels',
  commandSettings: 'Command settings',
  roles: 'Reaction roles',
  joinRoles: 'Join roles',
  timedRoles: 'Timed roles',
  stickyRoles: 'Sticky roles',
  bypassRoles: 'Bypass roles',
  mediaChannels: 'Media channels',
  usersJoined: 'Joined user history',
  userTimezones: 'Timezone settings',
  config: 'Channel config',
  birthdayBlacklist: 'Birthday blacklist',
  birthdayPendingRemovals: 'Birthday role removals',
  communityBirthday: 'Server birthday',
  spaceBirthday: 'Space birthday',
  reminders: 'Reminders',
  reactionReminders: 'Reaction reminders',
  birthday: 'Birthdays',
  timezone: 'Timezone',
  translations: 'Translator profile',
  value: 'Text value',
  base: 'Base text',
  previous: 'Previous value',
  notes: 'Review notes',
  answers: 'Answers',
  questions: 'Questions',
  users: 'Entries',
  votes: 'Votes',
  avatars: 'Avatars',
  options: 'Options',
  desc: 'Description',
  prize: 'Prize',
  title: 'Title',
  joined: 'Join time',
  id: 'Record id',
  userId: 'User id',
  guildId: 'Server id',
  serverId: 'Server id',
  messageId: 'Message id',
  channelId: 'Channel id',
  prefix: 'Prefix',
  language: 'Language',
  theme: 'Theme',
  pollDesign: 'Poll design',
  inviteIndex: 'Invite index',
};

function humanizeField(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/^./, (c) => c.toUpperCase());
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function toNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function round(n: number, digits = 1): number {
  const factor = 10 ** digits;
  return Math.round(n * factor) / factor;
}

interface BotHealth {
  online: boolean;
  uptimeSec: number | null;
  guilds: number | null;
}

function isStrafePayload(data: Record<string, unknown>): boolean {
  return (
    data.bot === 'strafe' ||
    data.platform === 'strafe' ||
    typeof data.spaces === 'number'
  );
}

function parseHealth(
  platform: Platform,
  data: Record<string, unknown>,
): BotHealth | null {
  const strafe = isStrafePayload(data);
  if (platform === 'strafe' ? !strafe : strafe) return null;

  const count =
    platform === 'strafe' ? (data.spaces ?? data.guilds) : data.guilds;
  return {
    online: Boolean(data.online ?? data.ok),
    uptimeSec: typeof data.uptime === 'number' ? data.uptime : null,
    guilds: typeof count === 'number' ? count : null,
  };
}

async function fetchHealthJson(
  url: string,
  key: string,
): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(url, {
      headers: { 'x-api-key': key },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const data: unknown = await res.json();
    return isRecord(data) ? data : null;
  } catch {
    return null;
  }
}

async function loadHealth(platform: Platform): Promise<BotHealth | null> {
  const config = getBotApiConfigFor(platform);
  const base = config.url.replace(/\/+$/, '');
  const urls =
    platform === 'strafe' && !base.endsWith('/strafe')
      ? [`${base}/strafe/health`, `${base}/health`]
      : [`${base}/health`];

  for (const url of urls) {
    const data = await fetchHealthJson(url, config.key);
    if (!data) continue;
    const health = parseHealth(platform, data);
    if (health) return health;
  }
  return null;
}

function readMetric(res: unknown): number | null {
  if (typeof res === 'number' && Number.isFinite(res)) return res;
  if (!res || typeof res !== 'object') return null;
  const o = res as Record<string, unknown>;
  const sources = [o.data, o].filter(
    (x): x is Record<string, unknown> =>
      !!x && typeof x === 'object' && !Array.isArray(x),
  );
  for (const src of sources) {
    for (const key of ['value', 'avg', 'current', 'result', 'aggregation']) {
      const value = src[key];
      if (typeof value === 'number' && Number.isFinite(value)) return value;
    }
  }
  return null;
}

async function loadPing(platform: Platform, name: string): Promise<number | null> {
  try {
    return readMetric(await vanta(platform).metrics.current({ name }));
  } catch {
  }
  return null;
}

export async function loadDeveloperStatus(
  platform: Platform,
): Promise<DeveloperStatus> {
  const [health, gatewayPing, databasePing, memory] = await Promise.all([
    loadHealth(platform),
    loadPing(platform, 'ping.gateway'),
    loadPing(platform, 'ping.db'),
    loadPing(platform, 'ping.memory'),
  ]);

  return {
    reachable: Boolean(health),
    online: Boolean(health?.online),
    uptimeSec: health?.uptimeSec ?? null,
    guilds: health?.guilds ?? null,
    gatewayPing,
    databasePing,
    memory,
    fetchedAt: Date.now(),
    platform,
  };
}

async function fetchBotJson(
  platform: Platform,
  path: string,
  init: RequestInit = {},
  timeoutMs = 7000,
): Promise<{ status: number; data: Record<string, unknown> | null } | null> {
  const config = getBotApiConfigFor(platform);
  try {
    const res = await fetch(`${config.url}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
        'x-api-key': config.key,
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    });
    let data: Record<string, unknown> | null = null;
    try {
      const json: unknown = await res.json();
      if (isRecord(json)) data = json;
    } catch {
      data = null;
    }
    return { status: res.status, data };
  } catch {
    return null;
  }
}

function unavailableRuntime(): BotRuntimeInfo {
  return {
    available: false,
    functions: [],
    commands: null,
    events: null,
    cache: [],
    cachePingMs: null,
    memory: null,
    shards: [],
    recentErrors: [],
    workers: null,
  };
}

function normalizeRuntime(data: Record<string, unknown>): BotRuntimeInfo {
  const memory = isRecord(data.memory)
    ? {
        heapUsedMb: toNumber(data.memory.heapUsedMb),
        rssMb: toNumber(data.memory.rssMb),
        heapTotalMb: toNumber(data.memory.heapTotalMb),
      }
    : null;

  const cache = Array.isArray(data.cache)
    ? data.cache.filter(isRecord).map((item, index) => ({
        name: String(item.name ?? item.key ?? `Cache ${index + 1}`),
        entries: toNumber(item.entries) ?? 0,
        limit: toNumber(item.limit),
      }))
    : [];

  const shards: ShardInfo[] = Array.isArray(data.shards)
    ? data.shards.filter(isRecord).map((item, index) => ({
        id: toNumber(item.id) ?? index,
        status: String(item.status ?? 'unknown').toLowerCase(),
        pingMs: toNumber(item.pingMs),
        guilds: toNumber(item.guilds),
      }))
    : [];

  const recentErrors = Array.isArray(data.recentErrors)
    ? data.recentErrors.filter(isRecord).map((item) => ({
        message: String(item.message ?? 'Unknown error'),
        source: item.source != null ? String(item.source) : null,
        at: toNumber(item.at) ?? Date.now(),
      }))
    : [];

  const workers = Array.isArray(data.workers)
    ? data.workers.filter(isRecord).map((item, index) => ({
        id: String(item.id ?? `worker-${index + 1}`),
        label: String(item.label ?? item.name ?? 'Worker'),
        schedule: String(item.schedule ?? ''),
        state: String(item.state ?? 'unknown').toLowerCase(),
        nextRunAt: toNumber(item.nextRunAt),
        lastRunAt: toNumber(item.lastRunAt),
      }))
    : null;

  return {
    available: true,
    functions: Array.isArray(data.functions)
      ? data.functions.map((name) => String(name))
      : [],
    commands: toNumber(data.commands),
    events: toNumber(data.events),
    cache,
    cachePingMs: toNumber(data.cachePingMs),
    memory,
    shards,
    recentErrors,
    workers,
  };
}

export async function loadBotRuntime(
  platform: Platform,
): Promise<BotRuntimeInfo> {
  const result = await fetchBotJson(platform, '/api/developer/runtime');
  const data = result?.data;
  if (!result || result.status !== 200 || !data) return unavailableRuntime();

  const strafe = isStrafePayload(data);
  if (platform === 'strafe' ? !strafe : strafe) return unavailableRuntime();

  return normalizeRuntime(data);
}

async function fetchBotGuilds(
  platform: Platform,
): Promise<GuildInfo[] | null> {
  const result = await fetchBotJson(platform, '/api/developer/guilds');
  const data = result?.data;
  if (!result || result.status !== 200 || !data || !Array.isArray(data.guilds)) {
    return null;
  }

  const strafe = isStrafePayload(data);
  if (platform === 'strafe' ? !strafe : strafe) return null;

  return data.guilds
    .filter(isRecord)
    .map((guild) => ({
      id: String(guild.id ?? ''),
      name: guild.name != null ? String(guild.name) : null,
      members: toNumber(guild.members),
      ownerId: guild.ownerId != null ? String(guild.ownerId) : null,
      joinedAt: toNumber(guild.joinedAt),
      blocked: false,
    }))
    .filter((guild) => guild.id);
}

async function fetchGuildNames(
  platform: Platform,
  guildIds: string[],
): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  const ids = [...new Set(guildIds)].slice(0, 50);
  if (!ids.length) return names;

  const results = await Promise.all(
    ids.map(async (id) => {
      const res = await fetchBotJson(
        platform,
        `/api/guilds/${encodeURIComponent(id)}`,
        {},
        5000,
      );
      const raw = res?.status === 200 ? res.data?.name : null;
      const name = typeof raw === 'string' && raw.trim() ? raw.trim() : null;
      return { id, name };
    }),
  );

  for (const entry of results) {
    if (entry.name) names.set(entry.id, entry.name);
  }
  return names;
}

export async function botLeaveGuild(
  platform: Platform,
  guildId: string,
): Promise<{ ok: boolean; error?: string }> {
  const result = await fetchBotJson(
    platform,
    `/api/developer/guilds/${encodeURIComponent(guildId)}/leave`,
    { method: 'POST', body: '{}' },
    9000,
  );

  if (!result) {
    return { ok: false, error: 'The bot API is unreachable. Try again when the bot is online.' };
  }
  if (result.status === 200) {
    invalidateDeveloperDbCache(platform);
    return { ok: true };
  }

  if (result.status === 404) {
    if (result.data?.error) {
      return { ok: false, error: String(result.data.error) };
    }
    return {
      ok: false,
      error: 'The running bot does not support this action yet. Deploy the updated bot.',
    };
  }

  return {
    ok: false,
    error:
      (result.data?.error != null ? String(result.data.error) : null) ??
      `The bot API returned ${result.status}.`,
  };
}

type VantaOp =
  | 'metricCurrent'
  | 'metricTimeseries'
  | 'count'
  | 'groupBy'
  | 'unique'
  | 'timeseries'
  | 'queryEvents';

async function botVantaQuery(
  platform: Platform,
  op: VantaOp,
  params: Record<string, unknown>,
): Promise<unknown> {
  const result = await fetchBotJson(
    platform,
    '/api/developer/vanta',
    { method: 'POST', body: JSON.stringify({ op, params }) },
    12000,
  );
  const data = result?.data;
  if (!result || result.status !== 200 || !data || data.ok !== true) {
    return null;
  }
  const strafe = isStrafePayload(data);
  if (platform === 'strafe' ? !strafe : strafe) return null;
  return data.result ?? null;
}

async function callVanta(
  platform: Platform,
  op: VantaOp,
  params: Record<string, unknown>,
): Promise<unknown> {
  if (isVantaConfigured(platform)) {
    try {
      const client = getVanta(platform) as any;
      let result: unknown;
      if (op === 'metricCurrent') {
        result = await client.metrics.current({ name: params.name });
      } else if (op === 'metricTimeseries') {
        result = await client.metrics.timeseries(params);
      } else if (typeof client[op] === 'function') {
        result = await client[op](params);
      }
      if (result != null) return result;
    } catch {
    }
  }
  return botVantaQuery(platform, op, params);
}

function vanta(platform: Platform): any {
  return {
    metrics: {
      current: (opts: { name?: string } = {}) =>
        callVanta(platform, 'metricCurrent', { name: opts.name ?? '' }),
      timeseries: (opts: Record<string, unknown>) =>
        callVanta(platform, 'metricTimeseries', opts),
    },
    count: (opts: Record<string, unknown>) =>
      callVanta(platform, 'count', opts),
    groupBy: (opts: Record<string, unknown>) =>
      callVanta(platform, 'groupBy', opts),
    unique: (opts: Record<string, unknown>) =>
      callVanta(platform, 'unique', opts),
    timeseries: (opts: Record<string, unknown>) =>
      callVanta(platform, 'timeseries', opts),
    queryEvents: (opts: Record<string, unknown>) =>
      callVanta(platform, 'queryEvents', opts),
  };
}

function timeQuery(startMs: number, endMs: number) {
  return timeRange(new Date(startMs).toISOString(), new Date(endMs).toISOString());
}

async function loadMetricBuckets(
  platform: Platform,
  name: string,
  rangeMs: number,
  interval: '1h' | '6h' | '1d',
): Promise<{ t: number; value: number; count: number }[]> {
  try {
    const end = Date.now();
    const start = end - rangeMs;
    const res = await vanta(platform).metrics.timeseries({
      name,
      interval,
      time: timeQuery(start, end),
      aggregation: 'avg',
    });
    const buckets = Array.isArray(res?.buckets) ? res.buckets : [];
    const points: { t: number; value: number; count: number }[] = [];
    for (const bucket of buckets) {
      const t = Date.parse(bucket?.timestamp ?? bucket?.time ?? bucket?.at);
      const value = Number(
        bucket?.value ?? bucket?.avg ?? bucket?.aggregation ?? NaN,
      );
      const rawCount = Number(bucket?.count ?? 0);
      const count = Number.isFinite(rawCount) && rawCount > 0 ? rawCount : 0;
      if (Number.isFinite(t) && Number.isFinite(value)) {
        points.push({ t, value, count });
      }
    }
    return points;
  } catch {
    return [];
  }
}

async function loadMetricCurrent(
  platform: Platform,
  name: string,
): Promise<{ value: number | null; lastTimestamp: number | null } | null> {
  try {
    const res = await vanta(platform).metrics.current({ name });
    const src = isRecord(res?.data) ? res.data : isRecord(res) ? res : null;
    const rawTs = src?.lastTimestamp ?? src?.timestamp ?? null;
    const parsed = typeof rawTs === 'string' ? Date.parse(rawTs) : NaN;
    return {
      value: readMetric(res),
      lastTimestamp: Number.isFinite(parsed) ? parsed : null,
    };
  } catch {
    return null;
  }
}

async function countCommands(
  platform: Platform,
  startMs?: number,
  endMs?: number,
): Promise<number | null> {
  try {
    const query: Record<string, unknown> = {
      filters: filter('type', 'equals', 'command.used'),
    };
    if (startMs != null) query.time = timeQuery(startMs, endMs ?? Date.now());
    const res = await vanta(platform).count(query);
    return toNumber(res?.count);
  } catch {
    return null;
  }
}

function mergeCommandAliases(
  rows: CommandCount[],
  platform: Platform,
  limit: number,
): CommandCount[] {
  const aliasMap = COMMAND_ALIASES[platform];
  const merged = new Map<string, { count: number; aliases: Set<string> }>();
  for (const row of rows) {
    const name = row.command.trim().toLowerCase();
    if (!name) continue;
    const canonical = aliasMap[name] ?? name;
    const entry = merged.get(canonical) ?? {
      count: 0,
      aliases: new Set<string>(),
    };
    entry.count += row.count;
    if (name !== canonical) entry.aliases.add(name);
    merged.set(canonical, entry);
  }
  return [...merged.entries()]
    .map(([command, entry]) => ({
      command,
      count: entry.count,
      aliases: [...entry.aliases].sort(),
    }))
    .sort((a, b) => b.count - a.count || a.command.localeCompare(b.command))
    .slice(0, limit);
}

async function groupCommands(
  platform: Platform,
  startMs: number | undefined,
  endMs: number | undefined,
  limit = 10,
): Promise<CommandCount[]> {
  const client = vanta(platform);
  const rawLimit = Math.min(100, Math.max(limit * 5, 50));

  const fetchRows = async (
    useTime: boolean,
    rowLimit: number,
  ): Promise<CommandCount[]> => {
    const query: Record<string, unknown> = {
      filters: filter('type', 'equals', 'command.used'),
      groupBy: ['data.command'],
      limit: rowLimit,
    };
    if (useTime && startMs != null) {
      query.time = timeQuery(startMs, endMs ?? Date.now());
    }
    const res = await client.groupBy(query);
    if (!isRecord(res)) throw new Error('Vanta groupBy failed');
    const groups: unknown[] = Array.isArray(res.groups)
      ? res.groups
      : Array.isArray(res.data)
        ? res.data
        : [];
    const out: CommandCount[] = [];
    for (const raw of groups) {
      if (!isRecord(raw)) continue;
      const command = String(
        raw['data.command'] ?? raw.command ?? raw.value ?? '',
      ).trim();
      const count = Number(raw.count ?? 0);
      if (
        command &&
        command !== 'undefined' &&
        command !== 'Unknown' &&
        Number.isFinite(count) &&
        count > 0
      ) {
        out.push({ command, count });
      }
    }
    return out;
  };

  const run = async (useTime: boolean): Promise<CommandCount[]> => {
    let rows: CommandCount[];
    try {
      rows = await fetchRows(useTime, rawLimit);
    } catch {
      rows = await fetchRows(useTime, limit);
    }
    return mergeCommandAliases(rows, platform, limit);
  };

  try {
    if (startMs != null) return await run(true);
    try {
      return await run(false);
    } catch {
      const fallbackStart = Date.now() - 90 * DAY;
      startMs = fallbackStart;
      return await run(true);
    }
  } catch {
    return [];
  }
}

async function uniqueGroups(
  platform: Platform,
  startMs: number,
  endMs: number,
): Promise<string[] | null> {
  try {
    const res = await vanta(platform).unique({
      field: 'groupId',
      filters: filter('type', 'equals', 'command.used'),
      time: timeQuery(startMs, endMs),
    });
    const values: unknown[] = Array.isArray(res?.values) ? res.values : [];
    return values
      .map((entry) => String(isRecord(entry) ? entry.value ?? '' : entry))
      .filter((id) => id && !id.startsWith('Unknown'));
  } catch {
    return null;
  }
}

async function eventCountSeries(
  platform: Platform,
  startMs: number,
  endMs: number,
  interval: 'hour' | 'day',
): Promise<{ t: number; count: number }[] | null> {
  try {
    const res = await vanta(platform).timeseries({
      filters: filter('type', 'equals', 'command.used'),
      time: timeQuery(startMs, endMs),
      interval,
    });
    const buckets: unknown[] = Array.isArray(res?.buckets) ? res.buckets : [];
    const out: { t: number; count: number }[] = [];
    for (const raw of buckets) {
      if (!isRecord(raw)) continue;
      const t = Date.parse(String(raw.time ?? raw.timestamp ?? raw.at ?? ''));
      const count = Number(raw.count ?? 0);
      if (Number.isFinite(t)) out.push({ t, count: Number.isFinite(count) ? count : 0 });
    }
    return out.sort((a, b) => a.t - b.t);
  } catch {
    return null;
  }
}

async function groupGuilds(
  platform: Platform,
  startMs: number,
  endMs: number,
  limit: number,
): Promise<{ id: string; count: number }[]> {
  try {
    const res = await vanta(platform).groupBy({
      filters: filter('type', 'equals', 'command.used'),
      time: timeQuery(startMs, endMs),
      groupBy: ['groupId'],
      limit,
    });
    const groups: unknown[] = Array.isArray(res?.groups) ? res.groups : [];
    const out: { id: string; count: number }[] = [];
    for (const raw of groups) {
      if (!isRecord(raw)) continue;
      const id = String(raw.groupId ?? raw['group.$id'] ?? raw.value ?? '');
      const count = Number(raw.count ?? 0);
      if (id && !id.startsWith('Unknown') && count > 0) out.push({ id, count });
    }
    return out.sort((a, b) => b.count - a.count).slice(0, limit);
  } catch {
    return [];
  }
}

async function loadVantaErrors(
  platform: Platform,
  startMs: number,
): Promise<RecentError[]> {
  try {
    const end = Date.now();
    const res = await vanta(platform).queryEvents({
      filters: filter('type', 'equals', '$error'),
      time: timeQuery(startMs, end),
      sort: [{ field: 'timestamp', direction: 'desc' }],
      pagination: { limit: 10 },
    });
    const events: unknown[] = Array.isArray(res?.data)
      ? res.data
      : Array.isArray(res?.events)
        ? res.events
        : [];
    const out: RecentError[] = [];
    for (const raw of events) {
      if (!isRecord(raw)) continue;
      const data = isRecord(raw.data) ? raw.data : {};
      const ts = Date.parse(String(raw.timestamp ?? raw.createdAt ?? ''));
      out.push({
        id: String(raw.id ?? `${ts}-${String(data.message ?? '')}`),
        message: String(data.message ?? data.error ?? 'Unknown error'),
        source: String(data.name ?? raw.source ?? 'Bot'),
        timestamp: Number.isFinite(ts) ? ts : Date.now(),
      });
    }
    return out;
  } catch {
    return [];
  }
}

function seriesFromMetric(
  points: { t: number; value: number }[],
  hourly: boolean,
): SeriesPoint[] {
  return points.map((p) => ({
    label: hourly
      ? `${String(hourOfDay(p.t)).padStart(2, '0')}:00`
      : monthDay(p.t),
    value: round(p.value, 1),
  }));
}

function dailyMetricSeries(
  points: { t: number; value: number; count: number }[],
  now: number,
): SeriesPoint[] {
  const byDay = new Map<string, { sum: number; weight: number }>();
  for (const point of points) {
    const key = dayKey(point.t);
    const weight = point.count > 0 ? point.count : 1;
    const entry = byDay.get(key) ?? { sum: 0, weight: 0 };
    entry.sum += point.value * weight;
    entry.weight += weight;
    byDay.set(key, entry);
  }

  const todayAnchor = dayAnchor(now);
  return Array.from({ length: 14 }, (_, index) => {
    const ts = todayAnchor - (13 - index) * DAY;
    const entry = byDay.get(dayKey(ts));
    return {
      label: monthDay(ts),
      value:
        entry && entry.weight > 0 ? round(entry.sum / entry.weight, 1) : null,
    };
  });
}

function average(values: number[]): number | null {
  if (!values.length) return null;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function buildWorkers(
  platform: Platform,
  runtime: BotRuntimeInfo,
  online: boolean,
): { workers: WorkerInfo[]; sample: boolean } {
  if (runtime.available && runtime.workers && runtime.workers.length) {
    return {
      sample: false,
      workers: runtime.workers.map((worker) => ({
        id: worker.id,
        label: worker.label,
        schedule: worker.schedule || 'When due',
        state:
          worker.state === 'fine' ||
          worker.state === 'warn' ||
          worker.state === 'bad'
            ? worker.state
            : 'unknown',
        nextRunAt: worker.nextRunAt,
        lastRunAt: worker.lastRunAt,
        sample: false,
      })),
    };
  }

  const now = Date.now();
  const workers: WorkerInfo[] = WORKER_TEMPLATES[platform].map((template) => {
    const nextRunAt = template.intervalMs
      ? Math.ceil(now / template.intervalMs) * template.intervalMs
      : null;
    return {
      id: template.id,
      label: template.label,
      schedule: template.schedule,
      state: online ? 'fine' : 'unknown',
      nextRunAt,
      lastRunAt:
        template.intervalMs && nextRunAt != null
          ? nextRunAt - template.intervalMs
          : null,
      sample: true,
    };
  });

  return { workers, sample: true };
}

async function loadNumbersData(
  platform: Platform,
  status: DeveloperStatus,
  fresh = false,
): Promise<NumbersData> {
  const now = Date.now();
  const [overview, topAll, totalAll, total7, total24, active7, ts14, mem14, gw24, db24, memCurrent] =
    await Promise.all([
      loadDbOverview(platform, { fresh }),
      groupCommands(platform, undefined, undefined, 100),
      countCommands(platform),
      countCommands(platform, now - WEEK, now),
      countCommands(platform, now - DAY, now),
      uniqueGroups(platform, now - WEEK, now),
      eventCountSeries(platform, now - 14 * DAY, now, 'day'),
      loadMetricBuckets(platform, 'ping.memory', 14 * DAY, '1h'),
      loadMetricBuckets(platform, 'ping.gateway', DAY, '1h'),
      loadMetricBuckets(platform, 'ping.db', DAY, '1h'),
      loadMetricCurrent(platform, 'ping.memory'),
    ]);

  const tableByName = new Map(overview.tables.map((t) => [t.name, t]));
  const users = tableByName.get('users')?.docs ?? null;
  const totalBytes = overview.dataSize + overview.indexSize;
  const avgGateway = average(gw24.map((p) => p.value));
  const avgDatabase = average(db24.map((p) => p.value));

  const tiles = [
    {
      label: platform === 'strafe' ? 'Spaces' : 'Communities',
      value: formatInt(status.guilds),
      hint: status.reachable ? 'Live from the bot' : 'Bot offline',
    },
    {
      label: 'Users tracked',
      value: formatInt(users),
      hint: overview.connected ? 'In the bot database' : 'No database data',
    },
    {
      label: 'Commands (all time)',
      value: formatInt(totalAll),
      hint: 'Recorded by Vanta',
    },
    {
      label: 'Commands (7 days)',
      value: formatInt(total7),
      hint: 'This week',
    },
    {
      label: 'Commands today',
      value: formatInt(total24),
      hint: 'Last 24 hours',
    },
    {
      label: 'Active servers (7d)',
      value: formatInt(active7?.length ?? null),
      hint: 'Servers that ran a command',
    },
    {
      label: 'Top command',
      value: topAll[0] ? topAll[0].command : '—',
      hint: topAll[0] ? `${formatInt(topAll[0].count)} all-time uses` : 'No commands yet',
    },
    {
      label: 'Uptime',
      value: formatUptime(status.uptimeSec),
      hint: status.online ? 'Bot online' : 'Bot offline',
    },
    {
      label: 'Memory',
      value: formatMemory(memCurrent?.value ?? status.memory),
      hint: 'Heap used',
    },
    {
      label: 'Database size',
      value: overview.connected ? formatBytes(totalBytes) : '—',
      hint: 'Data and indexes',
    },
    {
      label: 'Average gateway ping',
      value: formatMs(avgGateway),
      hint: 'Last 24 hours',
    },
    {
      label: 'Average database ping',
      value: formatMs(avgDatabase),
      hint: 'Last 24 hours',
    },
  ];

  const countsByDay = new Map<string, number>();
  for (const bucket of ts14 ?? []) {
    const key = dayKey(bucket.t);
    countsByDay.set(key, (countsByDay.get(key) ?? 0) + bucket.count);
  }
  const todayAnchor = dayAnchor(now);
  const commandsPerDay = ts14
    ? Array.from({ length: 14 }, (_, index) => {
        const ts = todayAnchor - (13 - index) * DAY;
        return {
          label: monthDay(ts),
          count: countsByDay.get(dayKey(ts)) ?? 0,
        };
      })
    : [];

  const errors: string[] = [];
  if (!overview.configured) {
    errors.push('Database data is not available from the bot. Check that the bot is online and updated.');
  } else if (!overview.connected) {
    errors.push('The bot is not connected to its database.');
  }
  if (totalAll == null) {
    errors.push('Command usage data is unavailable right now.');
  }

  return {
    tiles,
    topCommands: topAll,
    commandsPerDay,
    memorySeries: dailyMetricSeries(mem14, now),
    growthSeries: overview.growth.map((point) => ({
      label: monthDayFromKey(point.date),
      value: point.bytes,
    })),
    errors,
  };
}

function fallbackShards(status: DeveloperStatus): ShardInfo[] {
  return [
    {
      id: 0,
      status: status.online && status.reachable ? 'online' : 'offline',
      pingMs: status.gatewayPing,
      guilds: status.guilds,
    },
  ];
}

function buildHealthChecks(
  platform: Platform,
  status: DeveloperStatus,
  runtime: BotRuntimeInfo,
  memCurrent: { value: number | null; lastTimestamp: number | null } | null,
): HealthCheck[] {
  const now = Date.now();
  const botLive = status.reachable && status.online;
  const catalog = FUNCTION_NAMES[platform];
  const loadedSet = new Set(runtime.functions);
  const functionNames = runtime.available
    ? [...new Set([...catalog, ...runtime.functions])].sort()
    : [...catalog].sort();
  const functions = functionNames.map((name) => ({
    name,
    loaded: runtime.available ? loadedSet.has(name) : null,
  }));

  const platformName = platformLabel(platform);
  const checks: HealthCheck[] = [];

  checks.push({
    id: 'bot',
    label: `${platformName} bot`,
    status: status.reachable ? (status.online ? 'ok' : 'bad') : 'bad',
    detail: !status.reachable
      ? 'API unreachable'
      : status.online
        ? `Online · up ${formatUptime(status.uptimeSec)}`
        : 'Reachable but offline',
  });

  const gateway = status.gatewayPing;
  checks.push({
    id: 'gateway',
    label: `${platformName} gateway`,
    status: !botLive
      ? 'unknown'
      : gateway == null
        ? 'unknown'
        : gateway < 500
          ? 'ok'
          : gateway < 1000
            ? 'warn'
            : 'bad',
    detail:
      gateway == null
        ? 'No data'
        : !botLive
          ? `${formatMs(gateway)} · last known`
          : `${formatMs(gateway)} ping`,
  });

  const database = status.databasePing;
  checks.push({
    id: 'database',
    label: 'Database',
    status: !botLive
      ? 'unknown'
      : database == null
        ? 'unknown'
        : database < 150
          ? 'ok'
          : database < 500
            ? 'warn'
            : 'bad',
    detail:
      database == null
        ? 'No data'
        : !botLive
          ? `${formatMs(database)} · last known`
          : `${formatMs(database)} ping`,
  });

  const memory = status.memory;
  checks.push({
    id: 'memory',
    label: 'Memory',
    status: !botLive
      ? 'unknown'
      : memory == null
        ? 'unknown'
        : memory < 512
          ? 'ok'
          : memory < 900
            ? 'warn'
            : 'bad',
    detail:
      memory == null
        ? 'No data'
        : `${memory >= 100 ? Math.round(memory) : memory.toFixed(1)} MB heap${
            botLive ? '' : ' · last known'
          }`,
  });

  const lastSample = memCurrent?.lastTimestamp ?? null;
  checks.push({
    id: 'metrics',
    label: 'Metrics reporting',
    status:
      lastSample == null
        ? 'unknown'
        : now - lastSample < 10 * 60 * 1000
          ? 'ok'
          : 'bad',
    detail:
      lastSample == null
        ? 'No samples yet'
        : `Last sample ${formatAgo(now - lastSample)}`,
  });

  if (runtime.available) {
    const missing = functions.filter((fn) => fn.loaded === false).length;
    checks.push({
      id: 'functions',
      label: 'Functions loaded',
      status: missing === 0 ? 'ok' : 'warn',
      detail: `${functions.length - missing} of ${functions.length}`,
    });
    checks.push({
      id: 'commands',
      label: 'Commands loaded',
      status:
        runtime.commands == null
          ? 'unknown'
          : runtime.commands > 0
            ? 'ok'
            : 'bad',
      detail: runtime.commands == null ? 'No data' : `${runtime.commands}`,
    });
    checks.push({
      id: 'events',
      label: 'Events loaded',
      status:
        runtime.events == null ? 'unknown' : runtime.events > 0 ? 'ok' : 'bad',
      detail: runtime.events == null ? 'No data' : `${runtime.events}`,
    });
  }

  return checks;
}

async function loadHealthData(
  platform: Platform,
  status: DeveloperStatus,
): Promise<HealthData> {
  const [runtime, gw24, db24, memCurrent] = await Promise.all([
    loadBotRuntime(platform),
    loadMetricBuckets(platform, 'ping.gateway', DAY, '1h'),
    loadMetricBuckets(platform, 'ping.db', DAY, '1h'),
    loadMetricCurrent(platform, 'ping.memory'),
  ]);
  const { workers, sample } = buildWorkers(
    platform,
    runtime,
    status.online && status.reachable,
  );

  return {
    checks: buildHealthChecks(platform, status, runtime, memCurrent),
    gatewaySeries: seriesFromMetric(gw24, true),
    databaseSeries: seriesFromMetric(db24, true),
    workers,
    workersSample: sample,
    shards: runtime.shards.length ? runtime.shards : fallbackShards(status),
  };
}

export async function loadHealthSection(
  platform: Platform,
  section: HealthSection,
): Promise<HealthSectionPayload> {
  switch (section) {
    case 'checks': {
      const [status, runtime, memCurrent] = await Promise.all([
        loadDeveloperStatus(platform),
        loadBotRuntime(platform),
        loadMetricCurrent(platform, 'ping.memory'),
      ]);
      return {
        section,
        checks: buildHealthChecks(platform, status, runtime, memCurrent),
      };
    }
    case 'gateway': {
      const gw24 = await loadMetricBuckets(platform, 'ping.gateway', DAY, '1h');
      return { section, gatewaySeries: seriesFromMetric(gw24, true) };
    }
    case 'database': {
      const db24 = await loadMetricBuckets(platform, 'ping.db', DAY, '1h');
      return { section, databaseSeries: seriesFromMetric(db24, true) };
    }
    case 'workers': {
      const [health, runtime] = await Promise.all([
        loadHealth(platform),
        loadBotRuntime(platform),
      ]);
      const { workers, sample } = buildWorkers(
        platform,
        runtime,
        Boolean(health?.online),
      );
      return { section, workers, workersSample: sample };
    }
    case 'shards': {
      const runtime = await loadBotRuntime(platform);
      if (runtime.shards.length) return { section, shards: runtime.shards };
      const status = await loadDeveloperStatus(platform);
      return { section, shards: fallbackShards(status) };
    }
  }
}

function buildDatabaseTables(overview: DbOverview): DatabaseTableInfo[] {
  const totalBytes = overview.dataSize + overview.indexSize;

  return overview.tables.map((table) => {
    const total = table.dataSize + table.indexSize;
    const sharePct =
      totalBytes > 0 ? round((total / totalBytes) * 100, 1) : 0;
    const fieldTotal =
      table.fields.reduce((sum, field) => sum + field.size, 0) ||
      table.dataSize ||
      1;
    const top = table.fields.slice(0, 5);
    const rest = table.fields.slice(5);
    const fields = top.map((field) => ({
      label: FIELD_LABELS[field.name] ?? humanizeField(field.name),
      size: field.size,
      sharePct: round((field.size / fieldTotal) * 100, 1),
    }));
    if (rest.length) {
      const size = rest.reduce((sum, field) => sum + field.size, 0);
      fields.push({
        label: 'Other fields',
        size,
        sharePct: round((size / fieldTotal) * 100, 1),
      });
    }

    const meta = TABLE_META[table.name] ?? {
      label: humanizeField(table.name),
      description: 'MongoDB collection.',
    };

    return {
      name: table.name,
      label: meta.label,
      description: meta.description,
      docs: table.docs,
      dataSize: table.dataSize,
      indexSize: table.indexSize,
      totalSize: total,
      sharePct,
      fields,
    };
  });
}

function buildCacheItems(
  platform: Platform,
  overview: DbOverview,
  runtime: BotRuntimeInfo,
): DatabaseData['cacheItems'] {
  const tableByName = new Map(overview.tables.map((t) => [t.name, t]));
  const runtimeCache = new Map(
    runtime.cache.map((c) => [c.name.trim().toLowerCase(), c]),
  );

  const defs =
    platform === 'strafe'
      ? [
          { key: 'guilds', name: 'Guild cache', collection: 'guilds', limit: null as number | null },
          { key: 'users', name: 'User cache', collection: 'users', limit: null as number | null },
          { key: 'polls', name: 'Poll cache', collection: 'polls', limit: null as number | null },
          { key: 'giveaways', name: 'Giveaway cache', collection: 'giveaways', limit: null as number | null },
        ]
      : [
          { key: 'guilds', name: 'Guild cache', collection: 'guilds', limit: 5000 as number | null },
          { key: 'users', name: 'User cache', collection: 'users', limit: 20000 as number | null },
        ];

  const items = defs.map((def) => {
    const live = runtimeCache.get(def.key) ?? runtimeCache.get(def.collection);
    const table = tableByName.get(def.collection);
    const entries = live?.entries ?? table?.docs ?? 0;
    const estimatedBytes = Math.round(entries * (table?.avgBytes ?? 0));
    return {
      name: def.name,
      entries,
      limit: live?.limit ?? def.limit,
      estimatedBytes,
      sharePct: 0,
    };
  });

  const total = items.reduce((sum, item) => sum + item.estimatedBytes, 0);
  return items.map((item) => ({
    ...item,
    sharePct: total > 0 ? round((item.estimatedBytes / total) * 100, 1) : 0,
  }));
}

async function loadDatabaseData(
  platform: Platform,
  status: DeveloperStatus,
  fresh = false,
): Promise<DatabaseData> {
  const now = Date.now();
  const [overview, runtime, mem14] = await Promise.all([
    loadDbOverview(platform, { fresh }),
    loadBotRuntime(platform),
    loadMetricBuckets(platform, 'ping.memory', 14 * DAY, '1h'),
  ]);

  const tables = buildDatabaseTables(overview);
  const cacheItems = buildCacheItems(platform, overview, runtime);

  const notes: string[] = [];
  if (!overview.configured) {
    notes.push(
      'Database data is not available from the bot. Check that the bot is online and updated.',
    );
  } else if (!overview.connected) {
    notes.push(
      'The bot is not connected to its database. Check the bot database connection.',
    );
  } else {
    notes.push(
      'Table sizes come from the bot database collection stats. Daily growth is estimated from record timestamps.',
    );
  }
  if (!runtime.available) {
    notes.push(
      'Cache sizes are estimated from database records. Deploy the updated bot to report live cache entries and cache ping.',
    );
  }

  return {
    dbConfigured: overview.configured,
    dbConnected: overview.connected,
    dbName: overview.dbName,
    summary: {
      totalSize: overview.dataSize + overview.indexSize,
      dataSize: overview.dataSize,
      indexSize: overview.indexSize,
      storageSize: overview.storageSize,
      objects: overview.objects,
      collections: overview.tables.length,
    },
    tables,
    cacheItems,
    cachePingMs: runtime.cachePingMs,
    dbPingMs: status.databasePing ?? overview.dbPingMs,
    runtimeAvailable: runtime.available,
    growth: overview.growth.map((point) => ({
      label: monthDayFromKey(point.date),
      bytes: point.bytes,
    })),
    memorySeries: dailyMetricSeries(mem14, now),
    notes,
  };
}

async function loadUsageData(
  platform: Platform,
  fresh = false,
): Promise<UsageData> {
  const now = Date.now();
  const weekStart = now - WEEK;
  const dayStart = now - DAY;

  const [
    totalWeek,
    active24,
    active7,
    top7,
    hourly,
    busiestRaw,
    overview,
    runtime,
    botGuilds,
    vantaErrors,
  ] = await Promise.all([
    countCommands(platform, weekStart, now),
    uniqueGroups(platform, dayStart, now),
    uniqueGroups(platform, weekStart, now),
    groupCommands(platform, weekStart, now, 10),
    eventCountSeries(platform, weekStart, now, 'hour'),
    groupGuilds(platform, weekStart, now, 10),
    loadDbOverview(platform, { fresh }),
    loadBotRuntime(platform),
    fetchBotGuilds(platform),
    loadVantaErrors(platform, weekStart),
  ]);

  const byHour = Array.from({ length: 24 }, (_, hour) => ({ hour, count: 0 }));
  for (const bucket of hourly ?? []) {
    const hour = hourOfDay(bucket.t);
    byHour[hour].count += bucket.count;
  }
  const hourlyTotal = byHour.reduce((sum, item) => sum + item.count, 0);
  const busiestHour = hourlyTotal
    ? byHour.reduce((best, item) => (item.count > best.count ? item : best), byHour[0]).hour
    : null;

  const nameById = new Map<string, string>();
  for (const guild of botGuilds ?? []) {
    if (guild.name) nameById.set(guild.id, guild.name);
  }
  const missingNameIds = busiestRaw
    .map((entry) => entry.id)
    .filter((id) => !nameById.has(id));
  if (missingNameIds.length) {
    const names = await fetchGuildNames(platform, missingNameIds);
    for (const [id, name] of names) nameById.set(id, name);
  }

  const busiest: NamedCount[] = busiestRaw.map((entry) => ({
    id: entry.id,
    name: nameById.get(entry.id) ?? null,
    count: entry.count,
  }));

  const runtimeErrors: RecentError[] = runtime.recentErrors
    .filter((err) => err.at >= weekStart)
    .map((err, index) => ({
      id: `runtime-${err.at}-${index}`,
      message: err.message,
      source: err.source ?? 'Bot',
      timestamp: err.at,
    }));

  const seen = new Set<string>();
  const errors = [...vantaErrors, ...runtimeErrors]
    .sort((a, b) => b.timestamp - a.timestamp)
    .filter((err) => {
      const key = `${err.message.slice(0, 120)}-${Math.floor(err.timestamp / 60_000)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 12);

  const made = overview.connected
    ? overview.features.map((feature) => ({
        id: feature.id,
        label: feature.label,
        count: feature.count,
        weekCount: feature.weekCount,
      }))
    : [];

  return {
    activeServers24h: active24 ? active24.length : null,
    activeServers7d: active7 ? active7.length : null,
    commandsThisWeek: totalWeek,
    commandsPerDay:
      totalWeek != null ? round(totalWeek / 7, 1) : null,
    commandsByHour: byHour,
    topCommands: top7,
    busiest,
    busiestHour,
    made,
    errors,
    hasCommandData: hourly != null && totalWeek != null,
  };
}

function sortGuilds(a: GuildInfo, b: GuildInfo): number {
  const aKey = (a.name ?? a.id).toLowerCase();
  const bKey = (b.name ?? b.id).toLowerCase();
  return aKey.localeCompare(bKey);
}

async function loadGuildsData(
  platform: Platform,
  fresh = false,
): Promise<GuildsData> {
  const [botGuilds, blocks] = await Promise.all([
    fetchBotGuilds(platform),
    loadBlockRows(platform, { fresh }),
  ]);

  const blockedIds = new Set(
    blocks.rows.filter((row) => row.kind === 'guild').map((row) => row.targetId),
  );

  if (botGuilds) {
    return {
      source: 'bot',
      botAvailable: true,
      guilds: botGuilds
        .map((guild) => ({ ...guild, blocked: blockedIds.has(guild.id) }))
        .sort(sortGuilds),
    };
  }

  return { source: 'none', botAvailable: false, guilds: [] };
}

async function loadBlockedData(
  platform: Platform,
  fresh = false,
): Promise<BlockedData> {
  const blocks = await loadBlockRows(platform, { fresh });
  return {
    dbConfigured: blocks.configured,
    dbConnected: blocks.connected,
    entries: blocks.rows.map((row) => ({
      id: row.targetId,
      kind: row.kind,
      platform,
      createdAt: row.createdAt,
      name: row.label,
      reason: row.reason,
      evidenceUrl: row.evidenceUrl,
    })),
  };
}

export async function loadDeveloperTab(
  platform: Platform,
  tab: DeveloperTab,
  options: { fresh?: boolean } = {},
): Promise<DeveloperTabPayload> {
  const status = await loadDeveloperStatus(platform);
  const fresh = options.fresh === true;

  switch (tab) {
    case 'numbers':
      return { tab, status, data: await loadNumbersData(platform, status, fresh) };
    case 'health':
      return { tab, status, data: await loadHealthData(platform, status) };
    case 'database':
      return { tab, status, data: await loadDatabaseData(platform, status, fresh) };
    case 'usage':
      return { tab, status, data: await loadUsageData(platform, fresh) };
    case 'guilds':
      return { tab, status, data: await loadGuildsData(platform, fresh) };
    case 'blocked':
      return { tab, status, data: await loadBlockedData(platform, fresh) };
  }
}
