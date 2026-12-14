import type { Metadata } from 'next';
import { getSession, safeNextPath } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { platformLabel, type Platform } from '@/lib/platform';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Log in',
  description: 'Log in to the Functious dashboard with Fluxer or Strafe.',
};

function isAuthPath(path: string): boolean {
  return (
    path === '/login' ||
    path.startsWith('/auth') ||
    path.startsWith('/api/auth')
  );
}

function LoginOption({
  platform,
  href,
}: {
  platform: Platform;
  href: string;
}) {
  const strafe = platform === 'strafe';

  return (
    <a
      href={href}
      className="group flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4 transition-all hover:border-orange/40 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
    >
      <span
        className={[
          'flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl ring-1',
          strafe
            ? 'bg-sky-500/15 text-sky-300 ring-sky-400/25'
            : 'bg-orange/15 text-orange-warm ring-orange/25',
        ].join(' ')}
      >
        {strafe ? (
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M4 7h16M4 12h11M4 17h7" strokeLinecap="round" />
            <path d="M17 15l4 3-4 3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <circle cx="12" cy="12" r="8" />
            <path d="M8 14c2 2 6 2 8 0M9 9.5h.01M15 9.5h.01" strokeLinecap="round" />
          </svg>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-white">
          Continue with {platformLabel(platform)}
        </span>
        <span className="mt-0.5 block text-xs text-white/40">
          {strafe
            ? 'Manage Functious in your Strafe spaces.'
            : 'Manage Functious in your Fluxer communities.'}
        </span>
      </span>
      <svg viewBox="0 0 24 24" className="h-4 w-4 flex-shrink-0 text-white/20 transition-colors group-hover:text-orange/60" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </a>
  );
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const requested = safeNextPath(next);
  const destination =
    requested && !isAuthPath(requested) ? requested : '/dashboard';

  const session = await getSession();
  if (session) redirect(destination);

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg-dark px-4 py-16">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Log in to Functious
          </h1>
          <p className="mt-2 text-sm text-white/40">
            Choose the platform where you use Functious.
          </p>
        </div>

        <div className="space-y-3">
          <LoginOption
            platform="fluxer"
            href={`/api/auth/login?platform=fluxer&next=${encodeURIComponent(destination)}`}
          />
          <LoginOption
            platform="strafe"
            href={`/api/auth/login?platform=strafe&next=${encodeURIComponent(destination)}`}
          />
        </div>

        <p className="mt-8 text-center text-xs text-white/25">
          You can sign in with the other platform at any time.
        </p>
      </div>
    </main>
  );
}
