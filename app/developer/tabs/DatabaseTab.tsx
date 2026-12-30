'use client';

import { useState } from 'react';
import type { DatabaseData, DatabaseTableInfo } from '@/lib/developerTypes';
import {
  formatBytes,
  formatInt,
  formatMicros,
  formatMs,
} from '@/lib/developerFormat';
import {
  BarList,
  Card,
  EmptyText,
  LineChart,
  Notice,
  Tile,
} from '../ui';

function DatabaseTable({ table }: { table: DatabaseTableInfo }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="py-4 first:pt-0 last:pb-0">
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 truncate text-sm font-medium text-white">
          {table.label}
          <span className="ml-2 font-mono text-[11px] font-normal text-white/30">
            {table.name}
          </span>
        </p>
        <p className="shrink-0 text-sm tabular-nums text-white/80">
          {formatBytes(table.totalSize)}
          <span className="ml-1.5 text-xs text-white/35">
            {table.sharePct}%
          </span>
        </p>
      </div>
      <p className="mt-1 text-xs text-white/40">
        {table.description} · {formatInt(table.docs)} row
        {table.docs === 1 ? '' : 's'}
      </p>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
        <div
          className="h-full rounded-full bg-orange"
          style={{
            width: `${Math.min(
              100,
              Math.max(table.totalSize > 0 ? 1.5 : 0, table.sharePct),
            )}%`,
          }}
        />
      </div>

      {table.fields.length > 0 && (
        <div className="mt-2">
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            className="inline-flex items-center gap-1.5 text-xs text-white/40 transition-colors hover:text-white/70 focus-visible:outline-none"
          >
            <svg
              className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
                open ? 'rotate-90' : ''
              }`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              aria-hidden="true"
            >
              <path
                d="M9 6l6 6-6 6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Biggest fields
          </button>
          {open && (
            <div className="mt-3 space-y-2">
              {table.fields.map((field) => (
                <div key={field.label}>
                  <div className="flex justify-between gap-3 text-xs">
                    <span className="truncate text-white/60">
                      {field.label}
                    </span>
                    <span className="shrink-0 tabular-nums text-white/35">
                      {formatBytes(field.size)} · {field.sharePct}%
                    </span>
                  </div>
                  <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/[0.05]">
                    <div
                      className="h-full rounded-full bg-orange/60"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(
                            field.size > 0 ? 1.5 : 0,
                            field.sharePct,
                          ),
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function DatabaseTab({ data }: { data: DatabaseData }) {
  const latestMemory = data.memorySeries.reduce<number | null>(
    (latest, point) => (point.value != null ? point.value : latest),
    null,
  );
  const cacheBytes = data.cacheItems.reduce(
    (sum, item) => sum + item.estimatedBytes,
    0,
  );

  return (
    <div className="space-y-4">
      {data.notes.map((note) => (
        <Notice key={note}>{note}</Notice>
      ))}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile
          label="Total size"
          value={formatBytes(data.summary.totalSize)}
          hint="Data and indexes"
        />
        <Tile
          label="Data size"
          value={formatBytes(data.summary.dataSize)}
          hint={`${formatInt(data.summary.objects)} records`}
        />
        <Tile
          label="Index size"
          value={formatBytes(data.summary.indexSize)}
          hint={`${formatInt(data.summary.collections)} tables`}
        />
        <Tile
          label="Storage size"
          value={formatBytes(data.summary.storageSize)}
          hint="Allocated on disk"
        />
        <Tile
          label="Database ping"
          value={formatMs(data.dbPingMs)}
          hint={data.dbName ? `Database ${data.dbName}` : 'Current ping'}
        />
        <Tile
          label="Cache ping"
          value={formatMicros(data.cachePingMs)}
          hint={
            data.runtimeAvailable
              ? 'Average cache lookup'
              : 'Waiting for bot update'
          }
        />
        <Tile
          label="Cache memory"
          value={formatBytes(cacheBytes)}
          hint={
            data.runtimeAvailable
              ? 'Estimated from records'
              : 'Estimated · bot update adds live data'
          }
        />
        <Tile
          label="Bot memory"
          value={latestMemory != null ? `${latestMemory} MB` : '—'}
          hint="Latest heap sample"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card
          title="Database growth"
          subtitle="Estimated total size by day · last 14 days."
        >
          <LineChart
            points={data.growth.map((point) => ({
              label: point.label,
              value: point.bytes,
            }))}
            format={formatBytes}
            zeroBaseline
            emptyText="No database growth data yet."
          />
        </Card>

        <Card title="Bot memory" subtitle="Heap used, daily average · last 14 days.">
          <LineChart
            points={data.memorySeries}
            format={(value) => `${value} MB`}
            emptyText="No memory samples yet."
          />
        </Card>
      </div>

      <Card
        title="What uses the most data"
        subtitle="Tables by size, with the biggest fields in each."
      >
        {data.tables.length === 0 ? (
          <EmptyText>No database tables found.</EmptyText>
        ) : (
          <div className="divide-y divide-white/5">
            {data.tables.map((table) => (
              <DatabaseTable key={table.name} table={table} />
            ))}
          </div>
        )}
      </Card>

      <Card
        title="Cache memory"
        subtitle={
          data.runtimeAvailable
            ? 'Entries in the bot cache and their estimated size in memory.'
            : 'Estimated from database records. Deploy the updated bot for live cache data.'
        }
      >
        {data.cacheItems.length === 0 ? (
          <EmptyText>No cache data.</EmptyText>
        ) : (
          <BarList
            items={data.cacheItems.map((item) => ({
              label: item.name,
              value: item.estimatedBytes,
              display: `${formatBytes(item.estimatedBytes)} · ${formatInt(
                item.entries,
              )}${item.limit ? ` / ${formatInt(item.limit)}` : ''} entries`,
            }))}
            format={formatBytes}
          />
        )}
      </Card>
    </div>
  );
}
