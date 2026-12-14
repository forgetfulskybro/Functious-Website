'use client';

import { useEffect, useState } from 'react';
import { InviteTrigger } from '@/components/ui/InviteDialog';

const className = [
  'group inline-flex items-center justify-center gap-3 rounded-2xl font-semibold',
  'bg-white/10 border border-white/20',
  'text-white/90 shadow-xl shadow-black/30',
  'hover:bg-white/15 hover:border-white/30 hover:text-white',
  'active:scale-[0.97]',
  'transition-all duration-200 ease-out',
  'focus-visible:ring-2 focus-visible:ring-orange-400 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950',
  'px-9 py-4 text-lg',
].join(' ');

function Content() {
  return (
    <>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        width="20"
        height="20"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="text-white/70 group-hover:text-white transition-colors"
        aria-hidden="true"
      >
        <rect x="3" y="3" width="7" height="7" rx="1" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="14" y="3" width="7" height="7" rx="1" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="3" y="14" width="7" height="7" rx="1" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="14" y="14" width="7" height="7" rx="1" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="group-hover:text-white transition-colors">Dashboard</span>
    </>
  );
}

export default function DashboardButton() {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/me', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active) setSignedIn(Boolean(data?.user));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (signedIn) {
    return (
      <a href="/dashboard" className={className}>
        <Content />
      </a>
    );
  }

  return (
    <InviteTrigger
      mode="login"
      next="/dashboard"
      ariaLabel="Choose a platform to open the dashboard"
      className={className}
    >
      <Content />
    </InviteTrigger>
  );
}
