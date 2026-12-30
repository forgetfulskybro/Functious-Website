'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { Platform } from '@/lib/platform';
import { platformLabel } from '@/lib/platform';
import {
  DEVELOPER_TABS,
  HEALTH_SECTIONS,
  type DeveloperTab,
  type DeveloperTabPayload,
  type HealthSection,
  type HealthSectionPayload,
  type HealthSectionsState,
} from '@/lib/developerTypes';
import { formatAgo } from '@/lib/developerFormat';
import { Notice, useNow } from './ui';
import { TabSkeleton } from './Skeletons';
import NumbersTab from './tabs/NumbersTab';
import HealthTab from './tabs/HealthTab';
import DatabaseTab from './tabs/DatabaseTab';
import UsageTab from './tabs/UsageTab';
import GuildsTab from './tabs/GuildsTab';
import BlockedTab from './tabs/BlockedTab';

const PLATFORMS: Platform[] = ['fluxer', 'strafe'];
const TAB_CACHE_MS = 20_000;
type CacheKey = `${Platform}:${DeveloperTab}`;

function keyOf(platform: Platform, tab: DeveloperTab): CacheKey {
  return `${platform}:${tab}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

async function fetchTab(
  platform: Platform,
  tab: DeveloperTab,
  fresh = false,
): Promise<DeveloperTabPayload> {
  const res = await fetch(
    `/api/developer/overview?platform=${platform}&tab=${tab}${
      fresh ? '&fresh=1' : ''
    }`,
    { credentials: 'include', cache: 'no-store' },
  );

  if (res.status === 401) {
    window.location.href = '/login?next=%2Fdeveloper';
    throw new Error('Your session expired.');
  }

  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      isRecord(json) && typeof json.error === 'string'
        ? json.error
        : `Request failed (${res.status}).`,
    );
  }
  if (isRecord(json) && json.tab === tab) {
    return json as unknown as DeveloperTabPayload;
  }
  throw new Error('Unexpected response from the server.');
}

async function fetchHealthSection(
  platform: Platform,
  section: HealthSection,
): Promise<HealthSectionPayload> {
  const res = await fetch(
    `/api/developer/health?platform=${platform}&section=${section}`,
    { credentials: 'include', cache: 'no-store' },
  );

  if (res.status === 401) {
    window.location.href = '/login?next=%2Fdeveloper';
    throw new Error('Your session expired.');
  }

  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      isRecord(json) && typeof json.error === 'string'
        ? json.error
        : `Request failed (${res.status}).`,
    );
  }
  if (isRecord(json) && json.section === section) {
    return json as unknown as HealthSectionPayload;
  }
  throw new Error('Unexpected response from the server.');
}

export default function DeveloperDashboard({
  platform: sessionPlatform,
  initial,
}: {
  platform: Platform;
  initial: DeveloperTabPayload;
}) {
  const [platform, setPlatform] = useState<Platform>(sessionPlatform);
  const [tab, setTab] = useState<DeveloperTab>(initial.tab);
  const [cache, setCache] = useState<
    Partial<Record<CacheKey, DeveloperTabPayload>>
  >({ [keyOf(sessionPlatform, initial.tab)]: initial });
  const cacheRef = useRef<Partial<Record<CacheKey, DeveloperTabPayload>>>({
    [keyOf(sessionPlatform, initial.tab)]: initial,
  });
  const cacheAtRef = useRef<Partial<Record<CacheKey, number>>>({
    [keyOf(sessionPlatform, initial.tab)]: Date.now(),
  });
  const [healthCache, setHealthCache] = useState<
    Partial<Record<Platform, HealthSectionsState>>
  >({});
  const healthCacheAtRef = useRef<Partial<Record<Platform, number>>>({});
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const now = useNow();

  const payload = cache[keyOf(platform, tab)];
  const isHealthTab = tab === 'health';
  const healthState = isHealthTab ? healthCache[platform] : undefined;
  const updatedAt = isHealthTab
    ? healthState?.fetchedAt ?? null
    : payload?.status.fetchedAt ?? null;

  const applyPayload = useCallback(
    (key: CacheKey, next: DeveloperTabPayload) => {
      cacheRef.current[key] = next;
      cacheAtRef.current[key] = Date.now();
      setCache((prev) => ({ ...prev, [key]: next }));
    },
    [],
  );

  const applyHealthSection = useCallback(
    (platformKey: Platform, sectionPayload: HealthSectionPayload) => {
      setHealthCache((prev) => {
        const current: HealthSectionsState =
          prev[platformKey] ?? { errors: {}, fetchedAt: null };
        const errors = { ...current.errors };
        delete errors[sectionPayload.section];
        const next: HealthSectionsState = {
          ...current,
          errors,
          fetchedAt: Date.now(),
        };

        if (sectionPayload.section === 'checks') {
          next.checks = sectionPayload.checks;
        } else if (sectionPayload.section === 'gateway') {
          next.gatewaySeries = sectionPayload.gatewaySeries;
        } else if (sectionPayload.section === 'database') {
          next.databaseSeries = sectionPayload.databaseSeries;
        } else if (sectionPayload.section === 'workers') {
          next.workers = sectionPayload.workers;
          next.workersSample = sectionPayload.workersSample;
        } else {
          next.shards = sectionPayload.shards;
        }

        return { ...prev, [platformKey]: next };
      });
    },
    [],
  );

  const loadHealthSection = useCallback(
    async (platformKey: Platform, section: HealthSection) => {
      setHealthCache((prev) => {
        const current = prev[platformKey];
        if (!current || !current.errors[section]) return prev;
        const errors = { ...current.errors };
        delete errors[section];
        return { ...prev, [platformKey]: { ...current, errors } };
      });

      try {
        const sectionPayload = await fetchHealthSection(platformKey, section);
        applyHealthSection(platformKey, sectionPayload);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Could not load health data.';
        setHealthCache((prev) => {
          const current: HealthSectionsState =
            prev[platformKey] ?? { errors: {}, fetchedAt: null };
          return {
            ...prev,
            [platformKey]: {
              ...current,
              errors: { ...current.errors, [section]: message },
            },
          };
        });
      }
    },
    [applyHealthSection],
  );

  const loadHealth = useCallback(
    (platformKey: Platform) =>
      Promise.allSettled(
        HEALTH_SECTIONS.map((section) =>
          loadHealthSection(platformKey, section),
        ),
      ),
    [loadHealthSection],
  );

  useEffect(() => {
    if (tab === 'health') return;
    let active = true;
    const key = keyOf(platform, tab);

    const run = async () => {
      try {
        const next = await fetchTab(platform, tab);
        if (!active) return;
        applyPayload(key, next);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : 'Could not load dashboard data.',
        );
      }
    };

    const cached = cacheRef.current[key];
    const cachedAt = cacheAtRef.current[key] ?? 0;
    if (!cached || Date.now() - cachedAt >= TAB_CACHE_MS) {
      void run();
    }
    const interval = setInterval(() => void run(), 30_000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [platform, tab, applyPayload]);

  useEffect(() => {
    if (tab !== 'health') return;
    const cachedAt = healthCacheAtRef.current[platform] ?? 0;
    if (Date.now() - cachedAt >= TAB_CACHE_MS) {
      healthCacheAtRef.current[platform] = Date.now();
      void loadHealth(platform);
    }
    const interval = setInterval(() => {
      healthCacheAtRef.current[platform] = Date.now();
      void loadHealth(platform);
    }, 30_000);
    return () => clearInterval(interval);
  }, [platform, tab, loadHealth]);

  const reload = useCallback(async () => {
    if (tab === 'health') {
      healthCacheAtRef.current[platform] = Date.now();
      await loadHealth(platform);
      setError(null);
      return;
    }
    const key = keyOf(platform, tab);
    try {
      const next = await fetchTab(platform, tab, true);
      applyPayload(key, next);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load dashboard data.',
      );
    }
  }, [platform, tab, applyPayload, loadHealth]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await reload();
    } finally {
      setRefreshing(false);
    }
  }, [reload]);

  function selectPlatform(next: Platform) {
    setPlatform(next);
    setError(null);
  }

  function selectTab(next: DeveloperTab) {
    setTab(next);
    setError(null);
  }

  function renderTab() {
    if (tab === 'health') {
      return (
        <HealthTab
          platform={platform}
          health={healthCache[platform]}
          onRetry={(section) => void loadHealthSection(platform, section)}
        />
      );
    }
    if (!payload) return null;
    if (payload.tab === 'numbers') return <NumbersTab data={payload.data} />;
    if (payload.tab === 'health') return null;
    if (payload.tab === 'database') {
      return <DatabaseTab data={payload.data} />;
    }
    if (payload.tab === 'usage') {
      return <UsageTab platform={platform} data={payload.data} />;
    }
    if (payload.tab === 'guilds') {
      return (
        <GuildsTab platform={platform} data={payload.data} onChanged={reload} />
      );
    }
    return (
      <BlockedTab platform={platform} data={payload.data} onChanged={reload} />
    );
  }

  return (
    <div className="min-h-screen bg-bg-dark text-white">
      <header className="border-b border-white/10 bg-bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
          >
            <Image
              src="/Functious.png"
              alt="Functious"
              width={28}
              height={28}
              className="h-7 w-7 rounded-lg"
              priority
            />
            <span className="text-base font-semibold text-white">Functious</span>
            <span className="rounded-md border border-white/10 px-2 py-0.5 text-xs text-white/50">
              Developer
            </span>
          </Link>
          <Link
            href="/"
            className="flex items-center gap-1.5 rounded-lg text-xs text-white/45 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
          >
            Back to site
            <svg
              className="h-3.5 w-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M7 17L17 7M8 7h9v9" />
            </svg>
          </Link>
        </div>

        <nav aria-label="Platform" className="mx-auto flex max-w-6xl gap-6 px-4 sm:px-6">
          {PLATFORMS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => selectPlatform(item)}
              aria-current={platform === item ? 'true' : undefined}
              className={[
                '-mb-px rounded-t border-b-2 py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange',
                platform === item
                  ? 'border-orange font-medium text-orange-warm'
                  : 'border-transparent text-white/50 hover:text-white',
              ].join(' ')}
            >
              {platformLabel(item)}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <nav
            aria-label="Developer tabs"
            role="tablist"
            className="flex flex-wrap gap-1"
          >
            {DEVELOPER_TABS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => selectTab(item.id)}
                  className={[
                    'rounded-lg border px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange',
                    active
                      ? 'border-orange/30 bg-orange/10 font-medium text-orange-warm'
                      : 'border-transparent text-white/50 hover:bg-white/5 hover:text-white',
                  ].join(' ')}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 text-xs text-white/35">
            {now != null && updatedAt != null && (
              <span className="whitespace-nowrap tabular-nums">
                Updated {formatAgo(now - updatedAt)}
              </span>
            )}
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={refreshing}
              className="whitespace-nowrap rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-white/60 transition-colors hover:bg-white/5 hover:text-white disabled:opacity-50"
            >
              {refreshing ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>
        </div>

        <div className="mt-5">
          {isHealthTab ? (
            renderTab()
          ) : !payload ? (
            error ? (
              <div className="space-y-3">
                <Notice tone="bad">{error}</Notice>
                <button
                  type="button"
                  onClick={() => void refresh()}
                  disabled={refreshing}
                  className="rounded-lg bg-orange px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-orange-warm disabled:opacity-50"
                >
                  {refreshing ? 'Loading…' : 'Try again'}
                </button>
              </div>
            ) : (
              <TabSkeleton tab={tab} platform={platform} />
            )
          ) : (
            <>
              {error && (
                <div className="mb-4">
                  <Notice tone="bad">{error}</Notice>
                </div>
              )}
              {renderTab()}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
