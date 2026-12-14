'use client';

import { useSyncExternalStore } from 'react';
import { platformTerms, readPlatformCookie, type Platform } from '@/lib/platform';

function subscribe(callback: () => void) {
  window.addEventListener('focus', callback);
  window.addEventListener('popstate', callback);
  return () => {
    window.removeEventListener('focus', callback);
    window.removeEventListener('popstate', callback);
  };
}

export function usePlatform(): Platform {
  return useSyncExternalStore(
    subscribe,
    readPlatformCookie,
    () => 'fluxer' as Platform,
  );
}

export function usePlatformTerms() {
  return platformTerms(usePlatform());
}
