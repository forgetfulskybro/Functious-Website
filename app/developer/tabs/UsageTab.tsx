import type { Platform } from '@/lib/platform';
import type { UsageData } from '@/lib/developerTypes';
import {
  formatAgo,
  formatDate,
  formatInt,
} from '@/lib/developerFormat';
import {
  BarChart,
  BarList,
  Card,
  EmptyText,
  Notice,
  Tile,
  useNow,
} from '../ui';

export default function UsageTab({
  platform,
  data,
}: {
  platform: Platform;
  data: UsageData;
}) {
  const now = useNow();
  const plural = platform === 'strafe' ? 'spaces' : 'communities';
  const single = platform === 'strafe' ? 'space' : 'community';
  const missingNames = data.busiest.some((entry) => !entry.name);
  const maxBusiest = data.busiest[0]?.count ?? 1;

  return (
    <div className="space-y-4">
      {!data.hasCommandData && (
        <Notice>
          Command usage data is unavailable right now. Counts may be
          incomplete.
        </Notice>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile
          label={`Active ${plural} (24h)`}
          value={formatInt(data.activeServers24h)}
          hint="Ran a command in 24 hours"
        />
        <Tile
          label={`Active ${plural} (7d)`}
          value={formatInt(data.activeServers7d)}
          hint="Ran a command this week"
        />
        <Tile
          label="Commands this week"
          value={formatInt(data.commandsThisWeek)}
          hint="Last 7 days"
        />
        <Tile
          label="Commands per day"
          value={data.commandsPerDay == null ? '—' : String(data.commandsPerDay)}
          hint={
            data.busiestHour == null
              ? '7 day average'
              : `7 day average · busiest ${String(data.busiestHour).padStart(2, '0')}:00 EST`
          }
        />
      </div>

      <Card
        title="Commands by hour"
        subtitle="Commands per hour of day · last 7 days · EST."
      >
        <BarChart
          points={data.commandsByHour.map((point) => ({
            label: `${String(point.hour).padStart(2, '0')}:00`,
            value: point.count,
          }))}
          emptyText="No commands used in the last 7 days."
        />
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Most used commands" subtitle="Last 7 days.">
          {data.topCommands.length ? (
            <BarList
              items={data.topCommands.map((entry) => ({
                label: entry.command,
                value: entry.count,
                sub:
                  entry.aliases && entry.aliases.length > 0
                    ? `Includes ${entry.aliases.join(', ')}`
                    : undefined,
              }))}
            />
          ) : (
            <EmptyText>No commands used in the last 7 days.</EmptyText>
          )}
        </Card>

        <Card
          title={`Busiest ${plural}`}
          subtitle={`By commands in the last 7 days.${
            missingNames ? ' Deploy the updated bot to load server names.' : ''
          }`}
        >
          {data.busiest.length ? (
            <ol className="space-y-3">
              {data.busiest.map((entry, index) => (
                <li key={entry.id}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate text-white/80">
                      <span className="mr-1.5 tabular-nums text-white/30">
                        {index + 1}.
                      </span>
                      {entry.name ?? `Unknown ${single}`}
                    </span>
                    <span className="shrink-0 tabular-nums text-white/50">
                      {formatInt(entry.count)}
                    </span>
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-white/25">
                    {entry.id}
                  </p>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full bg-orange"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(2, (entry.count / maxBusiest) * 100),
                        )}%`,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <EmptyText>No commands in the last 7 days.</EmptyText>
          )}
        </Card>
      </div>

      <Card
        title="What servers made"
        subtitle={`Everything created in ${plural}. Totals from the database; new items in the last 7 days where timestamps exist.`}
      >
        {data.made.length === 0 ? (
          <Notice>
            Database access is not available, so created items cannot be
            counted.
          </Notice>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {data.made.map((item) => (
              <div
                key={item.id}
                className="min-w-0 rounded-lg border border-white/10 bg-white/[0.02] p-3"
              >
                <p className="truncate text-xs text-white/40">{item.label}</p>
                <p className="mt-1.5 text-xl font-semibold tabular-nums tracking-tight text-white">
                  {formatInt(item.count)}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-white/30">
                  {item.weekCount == null
                    ? '\u00a0'
                    : `+${formatInt(item.weekCount)} this week`}
                </p>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="Recent errors" subtitle="Last 7 days. Newest first.">
        {data.errors.length === 0 ? (
          <EmptyText>No errors in the last 7 days.</EmptyText>
        ) : (
          <ul className="divide-y divide-white/5">
            {data.errors.map((error) => (
              <li
                key={error.id}
                className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
              >
                <div className="min-w-0">
                  <p className="break-words font-mono text-xs text-rose-200/80">
                    {error.message}
                  </p>
                  <p className="mt-0.5 text-[11px] text-white/30">
                    {error.source}
                  </p>
                </div>
                <p className="shrink-0 text-[11px] tabular-nums text-white/35">
                  {now == null
                    ? formatDate(error.timestamp)
                    : formatAgo(now - error.timestamp)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
