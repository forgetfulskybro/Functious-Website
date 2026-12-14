import type { Metadata } from 'next';
import AuthCallbackClient from './AuthCallbackClient';

export const metadata: Metadata = { title: 'Signing in…' };

export default async function AuthCallbackPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; next?: string; platform?: string }>;
}) {
  const { code, next, platform } = await searchParams;
  return (
    <AuthCallbackClient
      code={code ?? null}
      next={next ?? null}
      platform={platform === 'strafe' ? 'strafe' : 'fluxer'}
    />
  );
}
