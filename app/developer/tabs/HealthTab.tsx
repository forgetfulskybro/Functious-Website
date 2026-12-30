import type { Platform } from '@/lib/platform';
import { platformLabel } from '@/lib/platform';
import type {
  HealthCheck,
  HealthSection,
  HealthSectionsState,
  WorkerInfo,
} from '@/lib/developerTypes';
import {
  formatAgo,
  formatIn,
  formatInt,
  formatMs,
} from '@/lib/developerFormat';
import {
  Card,
  CheckIcon,
  CrossIcon,
  EmptyText,
  LineChart,
  Notice,
  useNow,
} from '../ui';
import {
  ChartSkeleton,
  ChecksSkeleton,
  ShardsSkeleton,
  WorkersSkeleton,
} from '../Skeletons';

function CheckStatusIcon({ status }: { status: HealthCheck['status'] }) {
  if (status === 'ok') {
    return <CheckIcon className="h-3.5 w-3.5 shrink-0 text-emerald-400" />;
  }
  if (status === 'bad') {
    return <CrossIcon className="h-3.5 w-3.5 shrink-0 text-rose-400" />;
  }
  if (status === 'warn') {
    return (
      <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-amber-400/20 text-[9px] font-bold text-amber-300">
        !
      </span>
    );
  }
  return <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-white/25" />;
}

function WorkerState({ state }: { state: WorkerInfo['state'] }) {
  if (state === 'fine') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300/90">
        <CheckIcon className="h-3 w-3" /> Fine
      </span>
    );
  }
  if (state === 'warn') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300/90">
        <span className="flex h-3 w-3 items-center justify-center rounded-full bg-amber-400/20 text-[8px] font-bold text-amber-300">
          !
        </span>
        Warn
      </span>
    );
  }
  if (state === 'bad') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-300/90">
        <CrossIcon className="h-3 w-3" /> Failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-white/35">
      <span className="h-1.5 w-1.5 rounded-full bg-white/25" /> Unknown
    </span>
  );
}

function SectionError({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
      <Notice tone="bad">{message}</Notice>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-white/60 transition-colors hover:bg-white/5 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
        >
          Try again
        </button>
      )}
    </div>
  );
}

export default function HealthTab({
  platform,
  health,
  onRetry,
}: {
  platform: Platform;
  health?: HealthSectionsState;
  onRetry?: (section: HealthSection) => void;
}) {
  const now = useNow();
  const noun = platform === 'strafe' ? 'Spaces' : 'Communities';
  const platformName = platformLabel(platform);

  const checks = health?.checks;
  const okCount = checks?.filter((check) => check.status === 'ok').length ?? 0;
  const problems =
    checks?.filter(
      (check) => check.status === 'bad' || check.status === 'warn',
    ).length ?? 0;
  const botCheck = checks?.find((check) => check.id === 'bot');
  const offline = botCheck?.status !== 'ok';

  return (
    <div className="space-y-4">
      <Card>
        {checks ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    offline ? 'bg-rose-400' : 'bg-emerald-400'
                  }`}
                />
                <p className="text-lg font-semibold tracking-tight text-white">
                  {offline
                    ? 'Bot offline'
                    : problems === 0
                      ? 'All systems normal'
                      : `${problems} item${problems === 1 ? '' : 's'} need attention`}
                </p>
              </div>
              <p className="text-xs tabular-nums text-white/40">
                {okCount} of {checks.length} checks OK
              </p>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-x-8 sm:grid-cols-2">
              {checks.map((check) => (
                <div
                  key={check.id}
                  className="flex items-center justify-between gap-3 border-b border-white/5 py-2 text-sm"
                >
                  <span className="flex min-w-0 items-center gap-2 text-white/70">
                    <CheckStatusIcon status={check.status} />
                    <span className="truncate">{check.label}</span>
                  </span>
                  <span className="shrink-0 text-right text-xs tabular-nums text-white/40">
                    {check.detail}
                  </span>
                </div>
              ))}
            </div>
          </>
        ) : health?.errors?.checks ? (
          <SectionError
            message={health.errors.checks}
            onRetry={() => onRetry?.('checks')}
          />
        ) : (
          <ChecksSkeleton />
        )}
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card
          title={`${platformName} API ping`}
          subtitle="Gateway latency · last 24 hours."
        >
          {health?.gatewaySeries ? (
            <LineChart
              points={health.gatewaySeries}
              format={formatMs}
              emptyText="No gateway samples in the last 24 hours."
            />
          ) : health?.errors?.gateway ? (
            <SectionError
              message={health.errors.gateway}
              onRetry={() => onRetry?.('gateway')}
            />
          ) : (
            <ChartSkeleton />
          )}
        </Card>

        <Card title="Database ping" subtitle="Last 24 hours.">
          {health?.databaseSeries ? (
            <LineChart
              points={health.databaseSeries}
              format={formatMs}
              emptyText="No database samples in the last 24 hours."
            />
          ) : health?.errors?.database ? (
            <SectionError
              message={health.errors.database}
              onRetry={() => onRetry?.('database')}
            />
          ) : (
            <ChartSkeleton />
          )}
        </Card>
      </div>

      <Card
        title="Workers"
        subtitle={
          health?.workers && health.workersSample
            ? 'Timers in the bot. Sample schedule until the bot reports worker timers.'
            : 'Timers reported by the bot.'
        }
      >
        {health?.workers ? (
          health.workers.length === 0 ? (
            <EmptyText>No workers reported.</EmptyText>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="text-left text-xs text-white/35">
                    <th className="pb-2 pr-4 font-medium">Job</th>
                    <th className="pb-2 pr-4 font-medium">State</th>
                    <th className="pb-2 pr-4 font-medium">Runs</th>
                    <th className="pb-2 pr-4 font-medium">Next run</th>
                    <th className="pb-2 font-medium">Last run</th>
                  </tr>
                </thead>
                <tbody>
                  {health.workers.map((worker) => (
                    <tr key={worker.id} className="border-t border-white/5">
                      <td className="py-2.5 pr-4 font-medium text-white/85">
                        {worker.label}
                      </td>
                      <td className="py-2.5 pr-4">
                        <WorkerState state={worker.state} />
                      </td>
                      <td className="py-2.5 pr-4 text-white/55">
                        {worker.schedule}
                      </td>
                      <td className="whitespace-nowrap py-2.5 pr-4 tabular-nums text-white/70">
                        {worker.nextRunAt == null
                          ? 'When due'
                          : now == null
                            ? '…'
                            : formatIn(worker.nextRunAt - now)}
                      </td>
                      <td className="whitespace-nowrap py-2.5 tabular-nums text-white/40">
                        {worker.lastRunAt == null
                          ? 'Not yet'
                          : now == null
                            ? '…'
                            : formatAgo(now - worker.lastRunAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : health?.errors?.workers ? (
          <SectionError
            message={health.errors.workers}
            onRetry={() => onRetry?.('workers')}
          />
        ) : (
          <WorkersSkeleton />
        )}
      </Card>

      <Card title="Shards" subtitle={`Gateway shards for this ${platformName} bot.`}>
        {health?.shards ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {health.shards.map((shard) => {
              const online =
                shard.status === 'online' ||
                shard.status === 'ready' ||
                shard.status === 'connected';
              return (
                <div
                  key={shard.id}
                  className="rounded-lg border border-white/10 bg-white/[0.02] p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-white">
                      Shard {shard.id}
                    </p>
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                        online ? 'text-emerald-300/90' : 'text-rose-300/90'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          online ? 'bg-emerald-400' : 'bg-rose-400'
                        }`}
                      />
                      {online ? 'Online' : 'Offline'}
                    </span>
                  </div>
                  <dl className="mt-3 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-white/40">Ping</dt>
                      <dd className="tabular-nums text-white/75">
                        {formatMs(shard.pingMs)}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-white/40">{noun}</dt>
                      <dd className="tabular-nums text-white/75">
                        {formatInt(shard.guilds)}
                      </dd>
                    </div>
                  </dl>
                </div>
              );
            })}
          </div>
        ) : health?.errors?.shards ? (
          <SectionError
            message={health.errors.shards}
            onRetry={() => onRetry?.('shards')}
          />
        ) : (
          <ShardsSkeleton />
        )}
      </Card>
    </div>
  );
}
