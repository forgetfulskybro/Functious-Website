import Image from 'next/image';
import Link from 'next/link';
import { NumbersSkeleton, Skeleton } from './Skeletons';

export default function DeveloperLoading() {
  return (
    <div className="min-h-screen bg-bg-dark text-white">
      <header className="border-b border-white/10 bg-bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
          >
            <Image
              src="/Functious.png"
              alt="Functious"
              width={28}
              height={28}
              className="h-7 w-7 rounded-lg"
              priority
            />
            <span className="text-base font-semibold text-white">Functious</span>
            <span className="rounded-md border border-white/10 px-2 py-0.5 text-xs text-white/50">
              Developer
            </span>
          </Link>
          <Link
            href="/"
            className="flex items-center gap-1.5 rounded-lg text-xs text-white/45 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
          >
            Back to site
            <svg
              className="h-3.5 w-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M7 17L17 7M8 7h9v9" />
            </svg>
          </Link>
        </div>

        <div className="mx-auto flex max-w-6xl gap-6 px-4 sm:px-6">
          <div className="flex items-center border-b-2 border-orange py-2.5">
            <Skeleton className="h-3.5 w-14" />
          </div>
          <div className="flex items-center border-b-2 border-transparent py-2.5">
            <Skeleton className="h-3.5 w-14" />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-8 w-20 rounded-lg" />
            ))}
          </div>
          <Skeleton className="h-7 w-36 rounded-lg" />
        </div>

        <div className="mt-5">
          <NumbersSkeleton />
        </div>
      </main>
    </div>
  );
}
