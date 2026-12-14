'use client';

import { useEffect, useState } from 'react';
import { normalizePlatform, type Platform } from '@/lib/platform';

export interface SessionPlatformState {
  loggedIn: boolean;
  platform: Platform | null;
}

const SIGNED_OUT: SessionPlatformState = { loggedIn: false, platform: null };

let cached: SessionPlatformState | null = null;
let inFlight: Promise<SessionPlatformState> | null = null;

async function fetchSessionState(): Promise<SessionPlatformState> {
  try {
    const res = await fetch('/api/auth/me', { credentials: 'include' });
    if (!res.ok) return SIGNED_OUT;
    const data = await res.json();
    if (!data?.user) return SIGNED_OUT;
    return {
      loggedIn: true,
      platform: normalizePlatform(data?.platform),
    };
  } catch {
    return SIGNED_OUT;
  }
}

function requestSessionState(): Promise<SessionPlatformState> {
  if (cached) return Promise.resolve(cached);
  if (!inFlight) {
    inFlight = fetchSessionState().finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}

export function useSessionPlatform(): SessionPlatformState {
  const [state, setState] = useState<SessionPlatformState>(cached ?? SIGNED_OUT);

  useEffect(() => {
    if (cached) return;
    let cancelled = false;
    void requestSessionState().then((resolved) => {
      cached = resolved;
      if (!cancelled) setState(resolved);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
