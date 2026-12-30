import type { Platform } from './platform';

export const DEVELOPER_TABS = [
  { id: 'numbers', label: 'Numbers' },
  { id: 'health', label: 'Health' },
  { id: 'database', label: 'Database' },
  { id: 'usage', label: 'Usage' },
  { id: 'guilds', label: 'Guilds' },
  { id: 'blocked', label: 'Blocked' },
] as const;

export type DeveloperTab = (typeof DEVELOPER_TABS)[number]['id'];

export function isDeveloperTab(value: unknown): value is DeveloperTab {
  return DEVELOPER_TABS.some((tab) => tab.id === value);
}

export const HEALTH_SECTIONS = [
  'checks',
  'gateway',
  'database',
  'workers',
  'shards',
] as const;

export type HealthSection = (typeof HEALTH_SECTIONS)[number];

export function isHealthSection(value: unknown): value is HealthSection {
  return HEALTH_SECTIONS.includes(value as HealthSection);
}

export interface DeveloperStatus {
  reachable: boolean;
  online: boolean;
  uptimeSec: number | null;
  guilds: number | null;
  gatewayPing: number | null;
  databasePing: number | null;
  memory: number | null;
  fetchedAt: number;
  platform: Platform;
}

export interface SeriesPoint {
  label: string;
  value: number | null;
}

export interface NumberTile {
  label: string;
  value: string;
  hint?: string;
}

export interface CommandCount {
  command: string;
  count: number;
  aliases?: string[];
}

export interface NamedCount {
  id: string;
  name: string | null;
  count: number;
}

export interface NumbersData {
  tiles: NumberTile[];
  topCommands: CommandCount[];
  commandsPerDay: { label: string; count: number }[];
  memorySeries: SeriesPoint[];
  growthSeries: SeriesPoint[];
  errors: string[];
}

export interface ShardInfo {
  id: number;
  status: string;
  pingMs: number | null;
  guilds: number | null;
}

export interface BotCacheInfo {
  name: string;
  entries: number;
  limit: number | null;
}

export interface BotRuntimeInfo {
  available: boolean;
  functions: string[];
  commands: number | null;
  events: number | null;
  cache: BotCacheInfo[];
  cachePingMs: number | null;
  memory: { heapUsedMb: number | null; rssMb: number | null; heapTotalMb: number | null } | null;
  shards: ShardInfo[];
  recentErrors: { message: string; source: string | null; at: number }[];
  workers: { id: string; label: string; schedule: string; state: string; nextRunAt: number | null; lastRunAt: number | null }[] | null;
}

export interface HealthCheck {
  id: string;
  label: string;
  status: 'ok' | 'warn' | 'bad' | 'unknown';
  detail: string;
}

export interface WorkerInfo {
  id: string;
  label: string;
  schedule: string;
  state: 'fine' | 'warn' | 'bad' | 'unknown';
  nextRunAt: number | null;
  lastRunAt: number | null;
  sample: boolean;
}

export interface HealthData {
  checks: HealthCheck[];
  gatewaySeries: SeriesPoint[];
  databaseSeries: SeriesPoint[];
  workers: WorkerInfo[];
  workersSample: boolean;
  shards: ShardInfo[];
}

export type HealthSectionPayload =
  | { section: 'checks'; checks: HealthCheck[] }
  | { section: 'gateway'; gatewaySeries: SeriesPoint[] }
  | { section: 'database'; databaseSeries: SeriesPoint[] }
  | { section: 'workers'; workers: WorkerInfo[]; workersSample: boolean }
  | { section: 'shards'; shards: ShardInfo[] };

export interface HealthSectionsState {
  checks?: HealthCheck[];
  gatewaySeries?: SeriesPoint[];
  databaseSeries?: SeriesPoint[];
  workers?: WorkerInfo[];
  workersSample?: boolean;
  shards?: ShardInfo[];
  errors: Partial<Record<HealthSection, string>>;
  fetchedAt: number | null;
}

export interface DatabaseTableInfo {
  name: string;
  label: string;
  description: string;
  docs: number;
  dataSize: number;
  indexSize: number;
  totalSize: number;
  sharePct: number;
  fields: { label: string; size: number; sharePct: number }[];
}

export interface CacheItem {
  name: string;
  entries: number;
  limit: number | null;
  estimatedBytes: number;
  sharePct: number;
}

export interface DatabaseData {
  dbConfigured: boolean;
  dbConnected: boolean;
  dbName: string | null;
  summary: {
    totalSize: number;
    dataSize: number;
    indexSize: number;
    storageSize: number;
    objects: number;
    collections: number;
  };
  tables: DatabaseTableInfo[];
  cacheItems: CacheItem[];
  cachePingMs: number | null;
  dbPingMs: number | null;
  runtimeAvailable: boolean;
  growth: { label: string; bytes: number }[];
  memorySeries: SeriesPoint[];
  notes: string[];
}

export interface UsageMadeItem {
  id: string;
  label: string;
  count: number;
  weekCount: number | null;
}

export interface RecentError {
  id: string;
  message: string;
  source: string;
  timestamp: number;
}

export interface UsageData {
  activeServers24h: number | null;
  activeServers7d: number | null;
  commandsThisWeek: number | null;
  commandsPerDay: number | null;
  commandsByHour: { hour: number; count: number }[];
  topCommands: CommandCount[];
  busiest: NamedCount[];
  busiestHour: number | null;
  made: UsageMadeItem[];
  errors: RecentError[];
  hasCommandData: boolean;
}

export interface GuildInfo {
  id: string;
  name: string | null;
  members: number | null;
  ownerId: string | null;
  joinedAt: number | null;
  blocked: boolean;
}

export interface GuildsData {
  source: 'bot' | 'database' | 'none';
  botAvailable: boolean;
  guilds: GuildInfo[];
}

export interface BlockedEntry {
  id: string;
  kind: 'guild' | 'user';
  platform: Platform;
  createdAt: number;
  name: string | null;
  reason: string | null;
  evidenceUrl: string | null;
}

export interface BlockedData {
  dbConfigured: boolean;
  dbConnected: boolean;
  entries: BlockedEntry[];
}

export type DeveloperTabPayload =
  | { tab: 'numbers'; status: DeveloperStatus; data: NumbersData }
  | { tab: 'health'; status: DeveloperStatus; data: HealthData }
  | { tab: 'database'; status: DeveloperStatus; data: DatabaseData }
  | { tab: 'usage'; status: DeveloperStatus; data: UsageData }
  | { tab: 'guilds'; status: DeveloperStatus; data: GuildsData }
  | { tab: 'blocked'; status: DeveloperStatus; data: BlockedData };
