'use client';

import { useEffect, useState } from 'react';
import type { NumbersData } from '@/lib/developerTypes';
import { formatBytes, formatInt } from '@/lib/developerFormat';
import {
  BarChart,
  BarList,
  Card,
  CrossIcon,
  EmptyText,
  LineChart,
  Notice,
  Tile,
} from '../ui';

const PREVIEW_COUNT = 5;

export default function NumbersTab({ data }: { data: NumbersData }) {
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    if (!showAll) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowAll(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showAll]);

  const commandItems = data.topCommands.map((entry) => ({
    label: entry.command,
    value: entry.count,
    sub:
      entry.aliases && entry.aliases.length > 0
        ? `Includes ${entry.aliases.join(', ')}`
        : undefined,
  }));

  return (
    <>
      <div className="space-y-4">
        {data.errors.length > 0 && (
          <div className="space-y-2">
            {data.errors.map((message) => (
              <Notice key={message}>{message}</Notice>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {data.tiles.map((tile) => (
            <Tile
              key={tile.label}
              label={tile.label}
              value={tile.value}
              hint={tile.hint}
            />
          ))}
        </div>

        <Card
          title="Most used commands"
          subtitle="All-time command uses across the whole bot."
          right={
            data.topCommands.length > PREVIEW_COUNT ? (
              <button
                type="button"
                onClick={() => setShowAll(true)}
                className="rounded-md px-2 py-1 text-xs text-white/45 transition-colors hover:bg-white/5 hover:text-white focus-visible:outline-none"
              >
                View all
              </button>
            ) : undefined
          }
        >
          {commandItems.length ? (
            <BarList items={commandItems.slice(0, PREVIEW_COUNT)} />
          ) : (
            <EmptyText>No commands recorded yet.</EmptyText>
          )}
        </Card>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card title="Memory" subtitle="Heap used, daily average · last 14 days.">
            <LineChart
              points={data.memorySeries}
              format={(value) => `${value} MB`}
            />
          </Card>

          <Card
            title="Database growth"
            subtitle="Estimated total size by day · last 14 days."
          >
            <LineChart
              points={data.growthSeries}
              format={formatBytes}
              zeroBaseline
            />
          </Card>
        </div>

        <Card title="Commands per day" subtitle="Last 14 days.">
          <BarChart
            points={data.commandsPerDay.map((point) => ({
              label: point.label,
              value: point.count,
            }))}
            height={280}
            emptyText="No commands recorded in the last 14 days."
          />
        </Card>

      </div>

      {showAll && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="most-used-commands-title"
        >
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setShowAll(false)}
          />

          <div className="relative flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-white/5 bg-[#160a0a] shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#2A1313] px-6 pb-4 pt-5">
              <div className="min-w-0">
                <h2
                  id="most-used-commands-title"
                  className="text-lg font-bold text-white"
                >
                  Most used commands
                </h2>
                <p className="mt-0.5 text-xs text-white/30">
                  All-time command uses across the whole bot.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAll(false)}
                className="rounded-md p-1 text-white/40 transition-colors hover:bg-white/5 hover:text-white focus-visible:outline-none"
                aria-label="Close"
              >
                <CrossIcon />
              </button>
            </div>

            <div className="overflow-y-auto px-6 py-5">
              <BarList items={commandItems} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
