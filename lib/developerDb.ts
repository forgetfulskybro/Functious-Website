import type { Platform } from './platform';
import { getBotApiConfigFor } from './platformServer';

export interface DbFieldSize {
  name: string;
  size: number;
}

export interface DbTableScan {
  name: string;
  docs: number;
  dataSize: number;
  storageSize: number;
  indexSize: number;
  avgObjSize: number;
  avgBytes: number;
  fields: DbFieldSize[];
}

export interface DbFeatureCount {
  id: string;
  label: string;
  count: number;
  weekCount: number | null;
}

export interface BlockRow {
  kind: 'guild' | 'user';
  targetId: string;
  createdAt: number;
  label: string | null;
  reason: string | null;
  evidenceUrl: string | null;
}

export interface DbOverview {
  configured: boolean;
  connected: boolean;
  dbName: string | null;
  dataSize: number;
  storageSize: number;
  indexSize: number;
  objects: number;
  dbPingMs: number | null;
  tables: DbTableScan[];
  features: DbFeatureCount[];
  growth: { date: string; bytes: number }[];
  guilds: { id: string; joinedAt: number | null }[];
  blocks: BlockRow[];
}

export interface DbBlocksResult {
  configured: boolean;
  connected: boolean;
  rows: BlockRow[];
}

interface BotResponse {
  status: number;
  data: Record<string, unknown> | null;
}

interface CacheEntry<T> {
  data: T;
  at: number;
}

interface DeveloperDbCache {
  overview: Map<Platform, CacheEntry<DbOverview>>;
  blocks: Map<Platform, CacheEntry<DbBlocksResult>>;
}

type DeveloperDbGlobal = typeof globalThis & {
  __functiousDevDbCache?: DeveloperDbCache;
};

const OVERVIEW_CACHE_MS = 30_000;
const BLOCKS_CACHE_MS = 15_000;

function dbCache(): DeveloperDbCache {
  const g = globalThis as DeveloperDbGlobal;
  if (!g.__functiousDevDbCache) {
    g.__functiousDevDbCache = {
      overview: new Map(),
      blocks: new Map(),
    };
  }
  return g.__functiousDevDbCache;
}

export function invalidateDeveloperDbCache(platform: Platform): void {
  const cache = dbCache();
  cache.overview.delete(platform);
  cache.blocks.delete(platform);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function num(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function nullableNum(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function matchesPlatform(
  platform: Platform,
  data: Record<string, unknown>,
): boolean {
  const raw = data.bot ?? data.platform;
  return typeof raw === 'string' && raw.toLowerCase() === platform;
}

async function botFetch(
  platform: Platform,
  path: string,
  init: RequestInit = {},
  timeoutMs = 15000,
): Promise<BotResponse | null> {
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

function emptyOverview(configured: boolean): DbOverview {
  return {
    configured,
    connected: false,
    dbName: null,
    dataSize: 0,
    storageSize: 0,
    indexSize: 0,
    objects: 0,
    dbPingMs: null,
    tables: [],
    features: [],
    growth: [],
    guilds: [],
    blocks: [],
  };
}

function parseTable(raw: unknown): DbTableScan | null {
  if (!isRecord(raw) || typeof raw.name !== 'string') return null;
  const fields: DbFieldSize[] = Array.isArray(raw.fields)
    ? raw.fields
        .filter(isRecord)
        .map((field) => ({
          name: String(field.name ?? ''),
          size: num(field.size),
        }))
        .filter((field) => field.name)
    : [];
  return {
    name: raw.name,
    docs: num(raw.docs),
    dataSize: num(raw.dataSize),
    storageSize: num(raw.storageSize),
    indexSize: num(raw.indexSize),
    avgObjSize: num(raw.avgObjSize),
    avgBytes: num(raw.avgBytes),
    fields,
  };
}

function parseFeature(raw: unknown): DbFeatureCount | null {
  if (!isRecord(raw) || typeof raw.id !== 'string') return null;
  return {
    id: raw.id,
    label: String(raw.label ?? raw.id),
    count: num(raw.count),
    weekCount: nullableNum(raw.weekCount),
  };
}

function parseBlock(raw: unknown): BlockRow | null {
  if (!isRecord(raw)) return null;
  const kind = raw.kind === 'guild' || raw.kind === 'user' ? raw.kind : null;
  const targetId = raw.targetId != null ? String(raw.targetId) : '';
  if (!kind || !targetId) return null;
  return {
    kind,
    targetId,
    createdAt: num(raw.createdAt) || Date.now(),
    label: typeof raw.label === 'string' && raw.label.trim() ? raw.label : null,
    reason:
      typeof raw.reason === 'string' && raw.reason.trim()
        ? raw.reason.trim()
        : null,
    evidenceUrl:
      typeof raw.evidenceUrl === 'string' && raw.evidenceUrl.trim()
        ? raw.evidenceUrl.trim()
        : null,
  };
}

function normalizeOverview(data: Record<string, unknown>): DbOverview {
  const tables = Array.isArray(data.tables)
    ? data.tables
        .map(parseTable)
        .filter((table): table is DbTableScan => Boolean(table))
    : [];
  const features = Array.isArray(data.features)
    ? data.features
        .map(parseFeature)
        .filter((feature): feature is DbFeatureCount => Boolean(feature))
    : [];
  const growth = Array.isArray(data.growth)
    ? data.growth
        .filter(isRecord)
        .map((point) => ({
          date: String(point.date ?? ''),
          bytes: num(point.bytes),
        }))
        .filter((point) => point.date)
    : [];
  const guilds = Array.isArray(data.guilds)
    ? data.guilds
        .filter(isRecord)
        .map((guild) => ({
          id: String(guild.id ?? ''),
          joinedAt: nullableNum(guild.joinedAt),
        }))
        .filter((guild) => guild.id)
    : [];
  const blocks = Array.isArray(data.blocks)
    ? data.blocks
        .map(parseBlock)
        .filter((block): block is BlockRow => Boolean(block))
    : [];

  return {
    configured: true,
    connected: data.connected === true,
    dbName: typeof data.dbName === 'string' ? data.dbName : null,
    dataSize: num(data.dataSize),
    storageSize: num(data.storageSize),
    indexSize: num(data.indexSize),
    objects: num(data.objects),
    dbPingMs: nullableNum(data.dbPingMs),
    tables,
    features,
    growth,
    guilds,
    blocks,
  };
}

export async function loadDbOverview(
  platform: Platform,
  options: { fresh?: boolean } = {},
): Promise<DbOverview> {
  const cache = dbCache().overview;
  if (!options.fresh) {
    const cached = cache.get(platform);
    if (cached && Date.now() - cached.at < OVERVIEW_CACHE_MS) {
      return cached.data;
    }
  }
  const result = await botFetch(
    platform,
    '/api/developer/overview',
    {},
    25000,
  );
  if (
    !result ||
    result.status !== 200 ||
    !result.data ||
    !matchesPlatform(platform, result.data)
  ) {
    cache.delete(platform);
    return emptyOverview(false);
  }
  const data = normalizeOverview(result.data);
  cache.set(platform, { data, at: Date.now() });
  return data;
}

export async function loadBlockRows(
  platform: Platform,
  options: { fresh?: boolean } = {},
): Promise<DbBlocksResult> {
  const cache = dbCache().blocks;
  if (!options.fresh) {
    const cached = cache.get(platform);
    if (cached && Date.now() - cached.at < BLOCKS_CACHE_MS) {
      return cached.data;
    }
  }
  const result = await botFetch(platform, '/api/developer/blocks', {}, 10000);
  if (
    !result ||
    result.status !== 200 ||
    !result.data ||
    !matchesPlatform(platform, result.data)
  ) {
    cache.delete(platform);
    return { configured: false, connected: false, rows: [] };
  }
  const rows = Array.isArray(result.data.rows)
    ? result.data.rows
        .map(parseBlock)
        .filter((row): row is BlockRow => Boolean(row))
    : [];
  const data = {
    configured: true,
    connected: result.data.connected === true,
    rows,
  };
  cache.set(platform, { data, at: Date.now() });
  return data;
}

function botActionError(result: BotResponse | null, fallback: string): string {
  if (!result) {
    return 'The bot API is unreachable. Try again when the bot is online.';
  }
  if (result.status === 404 && !result.data?.error) {
    return 'The running bot does not support this action yet. Deploy the updated bot.';
  }
  if (result.data?.error != null) return String(result.data.error);
  return `${fallback} (${result.status}).`;
}

export async function addBlockRow(
  platform: Platform,
  kind: 'guild' | 'user',
  targetId: string,
  label?: string | null,
  reason?: string | null,
  evidenceUrl?: string | null,
): Promise<{ ok: boolean; error?: string }> {
  const result = await botFetch(
    platform,
    '/api/developer/blocks',
    {
      method: 'POST',
      body: JSON.stringify({
        kind,
        targetId,
        label: label?.trim() || null,
        reason: reason?.trim() || null,
        evidenceUrl: evidenceUrl?.trim() || null,
      }),
    },
    10000,
  );
  if (result?.status === 200) {
    invalidateDeveloperDbCache(platform);
    return { ok: true };
  }
  return {
    ok: false,
    error: botActionError(result, 'The bot API could not save the block'),
  };
}

export async function removeBlockRow(
  platform: Platform,
  kind: 'guild' | 'user',
  targetId: string,
): Promise<{ ok: boolean; error?: string }> {
  const result = await botFetch(
    platform,
    `/api/developer/blocks/${kind}/${encodeURIComponent(targetId)}`,
    { method: 'DELETE' },
    10000,
  );
  if (result?.status === 200) {
    invalidateDeveloperDbCache(platform);
    return { ok: true };
  }
  return {
    ok: false,
    error: botActionError(result, 'The bot API could not remove the block'),
  };
}
