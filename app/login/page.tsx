import type { Metadata } from 'next';
import Image from 'next/image';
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

function PlatformMark({ platform }: { platform: Platform }) {
  return (
    <span className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-white/5 ring-1 ring-white/15">
      <Image
        src={platform === 'fluxer' ? '/fluxer-icon.png' : '/strafe-icon.png'}
        alt=""
        width={40}
        height={40}
        className="h-full w-full object-cover"
      />
    </span>
  );
}

function LoginOption({
  platform,
  href,
}: {
  platform: Platform;
  href: string;
}) {
  return (
    <a
      href={href}
      className="group flex items-center gap-4 rounded-xl border border-white/[0.06] bg-white/[0.03] px-4 py-3.5 transition-colors hover:border-orange/30 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
    >
      <PlatformMark platform={platform} />
      <span className="min-w-0 flex-1 text-left">
        <span className="block text-sm font-semibold text-white/90 group-hover:text-white">
          Continue with {platformLabel(platform)}
        </span>
        <span className="mt-0.5 block text-xs text-white/35">
          {platform === 'fluxer'
            ? 'Sign in to manage your Fluxer communities.'
            : 'Sign in to manage your Strafe spaces.'}
        </span>
      </span>
      <svg
        viewBox="0 0 24 24"
        className="h-4 w-4 flex-shrink-0 text-white/20 transition-colors group-hover:text-orange/60"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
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
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-white/10 bg-[#160a0a] shadow-2xl">
        <div className="border-b border-white/5 px-5 py-5 text-center">
          <h1 className="text-lg font-semibold text-white">
            Choose your platform
          </h1>
          <p className="mt-1 text-xs text-white/40">
            Pick the platform you want to sign into.
          </p>
        </div>

        <div className="space-y-2 p-4">
          <LoginOption
            platform="fluxer"
            href={`/api/auth/login?platform=fluxer&next=${encodeURIComponent(destination)}`}
          />
          <LoginOption
            platform="strafe"
            href={`/api/auth/login?platform=strafe&next=${encodeURIComponent(destination)}`}
          />
        </div>

        <p className="border-t border-white/5 px-5 py-3 text-center text-[11px] text-white/25">
          You will be redirected to the platform to authorize Functious.
        </p>
      </div>
    </main>
  );
}
