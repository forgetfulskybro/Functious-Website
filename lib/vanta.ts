import { Vanta } from "@vanta-dev/node";
import type { Platform } from "./platform";

const clients = new Map<Platform, Vanta>();
const missingKeys = new Set<Platform>();

function disabledVanta(): Vanta {
  const noop = () => Promise.resolve();
  return {
    track: noop,
    identify: noop,
    group: noop,
    groupBy: noop,
    measure: noop,
    increment: noop,
    decrement: noop,
    error: noop,
    queryEvents: async () => undefined,
    metrics: {
      query: async () => null,
      current: async () => null,
      timeseries: async () => ({ buckets: [] }),
    },
    uptime: {
      listMonitors: async () => [],
      getIncidents: async () => [],
    },
    shutdown: () => Promise.resolve(),
  } as unknown as Vanta;
}

function apiKeyFor(platform: Platform): string | undefined {
  if (platform === "strafe") {
    return (
      process.env.STRAFE_VANTA ??
      process.env.STRAFE_VANTA_API_KEY ??
      process.env.VANTA_STRAFE
    );
  }

  return process.env.FLUXER_VANTA ?? process.env.VANTA;
}

export function isVantaConfigured(platform: Platform): boolean {
  return Boolean(apiKeyFor(platform));
}

export function getVanta(platform: Platform = "fluxer"): Vanta {
  const cached = clients.get(platform);
  if (cached) return cached;

  const apiKey = apiKeyFor(platform);
  if (!apiKey) {
    if (!missingKeys.has(platform)) {
      console.log(
        `VANTA is not set for ${platform}; Vanta tracking is disabled for that platform`,
      );
      missingKeys.add(platform);
    }

    const client = disabledVanta();
    clients.set(platform, client);
    return client;
  }

  const client = new Vanta({
    apiKey,
    onDeliveryError: (error) => {
      console.error(error, "Failed to deliver events to Vanta");
    },
  });
  clients.set(platform, client);
  return client;
}

export const vanta = getVanta("fluxer");

export function reportError(error: unknown): void {
  void vanta.error(error instanceof Error ? error : String(error));
}

export async function flushVanta(): Promise<void> {
  await (vanta as unknown as { flush: () => Promise<boolean> }).flush();
}
