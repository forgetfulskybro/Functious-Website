import { platformLabel, type Platform } from '@/lib/platform';
import type { DeveloperTab } from '@/lib/developerTypes';
import { Card } from './ui';

export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-white/[0.06] ${className}`}
    />
  );
}

function TilesSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="min-w-0 rounded-xl border border-white/10 bg-bg-card p-4"
        >
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-3 h-6 w-20" />
          <Skeleton className="mt-2 h-2.5 w-28" />
        </div>
      ))}
    </div>
  );
}

export function ChartSkeleton({ height = 140 }: { height?: number }) {
  return (
    <div aria-hidden="true">
      <div className="mb-1 flex items-center justify-between">
        <Skeleton className="h-2.5 w-10" />
        <Skeleton className="h-2.5 w-10" />
      </div>
      <div
        className="relative w-full overflow-hidden rounded-lg bg-white/[0.03]"
        style={{ height }}
      >
        <Skeleton className="absolute inset-x-2 bottom-4 top-6 rounded-lg" />
      </div>
      <div className="mt-1 flex justify-between">
        <Skeleton className="h-2.5 w-8" />
        <Skeleton className="h-2.5 w-8" />
        <Skeleton className="h-2.5 w-8" />
      </div>
    </div>
  );
}

function BarListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <ul className="space-y-3">
      {Array.from({ length: rows }, (_, index) => (
        <li key={index}>
          <div className="flex items-baseline justify-between gap-3">
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-3 w-10" />
          </div>
          <Skeleton className="mt-2 h-1.5 w-full" />
        </li>
      ))}
    </ul>
  );
}

function RowListSkeleton({
  rows = 5,
  controls = 2,
}: {
  rows?: number;
  controls?: number;
}) {
  return (
    <ul className="divide-y divide-white/5">
      {Array.from({ length: rows }, (_, index) => (
        <li
          key={index}
          className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-44 max-w-full" />
            <Skeleton className="h-3 w-64 max-w-full" />
          </div>
          {controls > 0 && (
            <div className="flex shrink-0 gap-2">
              {Array.from({ length: controls }, (_, control) => (
                <Skeleton key={control} className="h-7 w-16" />
              ))}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export function ChecksSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-2.5 w-2.5 rounded-full" />
          <Skeleton className="h-5 w-44 max-w-full" />
        </div>
        <Skeleton className="h-3 w-24" />
      </div>
      <div className="mt-4 grid grid-cols-1 gap-x-8 sm:grid-cols-2">
        {Array.from({ length: 8 }, (_, index) => (
          <div
            key={index}
            className="flex items-center justify-between gap-3 border-b border-white/5 py-2.5"
          >
            <div className="flex min-w-0 items-center gap-2">
              <Skeleton className="h-3.5 w-3.5 rounded-full" />
              <Skeleton className="h-3.5 w-28 max-w-full" />
            </div>
            <Skeleton className="h-3 w-20 shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function WorkersSkeleton() {
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[560px] space-y-3">
        <div className="flex gap-4 pb-1">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-3 w-14" />
          <Skeleton className="h-3 w-12" />
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-3 w-16" />
        </div>
        {Array.from({ length: 5 }, (_, index) => (
          <div
            key={index}
            className="flex items-center gap-4 border-t border-white/5 pt-3"
          >
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-3.5 w-16" />
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-3 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ShardsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <div className="rounded-lg border border-white/10 bg-white/[0.02] p-4">
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-3.5 w-14" />
        </div>
        <div className="mt-3 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-3 w-10" />
            <Skeleton className="h-3 w-12" />
          </div>
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-3 w-14" />
            <Skeleton className="h-3 w-10" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function NumbersSkeleton() {
  return (
    <div className="space-y-4">
      <TilesSkeleton count={12} />
      <Card
        title="Most used commands"
        subtitle="All-time command uses across the whole bot."
      >
        <BarListSkeleton rows={5} />
      </Card>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Memory" subtitle="Heap used, daily average · last 14 days.">
          <ChartSkeleton />
        </Card>
        <Card
          title="Database growth"
          subtitle="Estimated total size by day · last 14 days."
        >
          <ChartSkeleton />
        </Card>
      </div>
      <Card title="Commands per day" subtitle="Last 14 days.">
        <ChartSkeleton height={280} />
      </Card>
    </div>
  );
}

export function HealthSkeleton({ platform }: { platform: Platform }) {
  const platformName = platformLabel(platform);

  return (
    <div className="space-y-4">
      <Card>
        <ChecksSkeleton />
      </Card>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card
          title={`${platformName} API ping`}
          subtitle="Gateway latency · last 24 hours."
        >
          <ChartSkeleton />
        </Card>
        <Card title="Database ping" subtitle="Last 24 hours.">
          <ChartSkeleton />
        </Card>
      </div>
      <Card title="Workers" subtitle="Timers reported by the bot.">
        <WorkersSkeleton />
      </Card>
      <Card
        title="Shards"
        subtitle={`Gateway shards for this ${platformName} bot.`}
      >
        <ShardsSkeleton />
      </Card>
    </div>
  );
}

export function DatabaseSkeleton() {
  return (
    <div className="space-y-4">
      <TilesSkeleton count={8} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card
          title="Database growth"
          subtitle="Estimated total size by day · last 14 days."
        >
          <ChartSkeleton />
        </Card>
        <Card title="Bot memory" subtitle="Heap used, daily average · last 14 days.">
          <ChartSkeleton />
        </Card>
      </div>
      <Card
        title="What uses the most data"
        subtitle="Tables by size, with the biggest fields in each."
      >
        <div className="divide-y divide-white/5">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="py-4 first:pt-0 last:pb-0">
              <div className="flex items-baseline justify-between gap-3">
                <Skeleton className="h-4 w-40 max-w-full" />
                <Skeleton className="h-4 w-20 shrink-0" />
              </div>
              <Skeleton className="mt-2 h-3 w-56 max-w-full" />
              <Skeleton className="mt-2 h-1.5 w-full" />
            </div>
          ))}
        </div>
      </Card>
      <Card
        title="Cache memory"
        subtitle="Entries in the bot cache and their estimated size in memory."
      >
        <BarListSkeleton rows={2} />
      </Card>
    </div>
  );
}

export function UsageSkeleton({ platform }: { platform: Platform }) {
  const plural = platform === 'strafe' ? 'spaces' : 'communities';

  return (
    <div className="space-y-4">
      <TilesSkeleton count={4} />
      <Card
        title="Commands by hour"
        subtitle="Commands per hour of day · last 7 days · EST."
      >
        <ChartSkeleton />
      </Card>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Most used commands" subtitle="Last 7 days.">
          <BarListSkeleton rows={5} />
        </Card>
        <Card
          title={`Busiest ${plural}`}
          subtitle="By commands in the last 7 days."
        >
          <BarListSkeleton rows={5} />
        </Card>
      </div>
      <Card
        title="What servers made"
        subtitle={`Everything created in ${plural}. Totals from the database; new items in the last 7 days where timestamps exist.`}
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <div
              key={index}
              className="min-w-0 rounded-lg border border-white/10 bg-white/[0.02] p-3"
            >
              <Skeleton className="h-3 w-20 max-w-full" />
              <Skeleton className="mt-2 h-6 w-14" />
              <Skeleton className="mt-2 h-2.5 w-24 max-w-full" />
            </div>
          ))}
        </div>
      </Card>
      <Card title="Recent errors" subtitle="Last 7 days. Newest first.">
        <RowListSkeleton rows={3} controls={0} />
      </Card>
    </div>
  );
}

export function GuildsSkeleton({ platform }: { platform: Platform }) {
  const noun = platform === 'strafe' ? 'space' : 'community';
  const plural = platform === 'strafe' ? 'spaces' : 'communities';

  return (
    <div className="space-y-4">
      <Card
        title={`All ${plural}`}
        subtitle={`Every ${noun} the bot is in. Leave removes the bot. Block removes the bot and makes it leave again if it is added back.`}
      >
        <Skeleton className="mb-4 h-10 w-full rounded-lg" />
        <RowListSkeleton rows={6} controls={2} />
      </Card>
    </div>
  );
}

export function BlockedSkeleton({ platform }: { platform: Platform }) {
  return (
    <div className="space-y-4">
      <Card
        title="Block a user or guild"
        subtitle="Pick the platform and type, then enter the ID. Guild blocks also make the bot leave and ignore future joins."
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          <div className="w-full space-y-1.5 sm:w-44">
            <Skeleton className="h-3 w-14" />
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="space-y-1.5">
            <Skeleton className="h-3 w-10" />
            <Skeleton className="h-10 w-28" />
          </div>
          <div className="min-w-0 flex-1 basis-52 space-y-1.5">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-10 w-full" />
          </div>
          <Skeleton className="h-10 w-20" />
        </div>
      </Card>
      <Card
        title="Blocked users and guilds"
        subtitle={`Blocked on ${platformLabel(platform)}. Unblock removes the block.`}
      >
        <RowListSkeleton rows={4} controls={1} />
      </Card>
    </div>
  );
}

export function TabSkeleton({
  tab,
  platform,
}: {
  tab: DeveloperTab;
  platform: Platform;
}) {
  if (tab === 'numbers') return <NumbersSkeleton />;
  if (tab === 'health') return <HealthSkeleton platform={platform} />;
  if (tab === 'database') return <DatabaseSkeleton />;
  if (tab === 'usage') return <UsageSkeleton platform={platform} />;
  if (tab === 'guilds') return <GuildsSkeleton platform={platform} />;
  return <BlockedSkeleton platform={platform} />;
}
