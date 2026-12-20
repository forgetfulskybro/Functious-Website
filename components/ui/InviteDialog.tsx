'use client';

import Image from 'next/image';
import { useState, type ReactNode } from 'react';
import { platformInviteUrl, platformSupportInviteUrl, type Platform } from '@/lib/platform';
import { useSessionPlatform } from '@/hooks/useSessionPlatform';

type DialogMode = 'invite' | 'login';
type DialogTarget = 'bot' | 'support';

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

function dialogHref(
  platform: Platform,
  mode: DialogMode,
  guildId?: string | null,
  next = '/dashboard',
  target: DialogTarget = 'bot',
): string {
  if (mode === 'login') {
    return `/api/auth/login?platform=${platform}&next=${encodeURIComponent(next)}`;
  }

  if (target === 'support') return platformSupportInviteUrl(platform);
  return platformInviteUrl(platform, guildId);
}

export function InviteDialog({
  open,
  onClose,
  guildId,
  mode = 'invite',
  next = '/dashboard',
  target = 'bot',
}: {
  open: boolean;
  onClose: () => void;
  guildId?: string | null;
  mode?: DialogMode;
  next?: string;
  target?: DialogTarget;
}) {
  if (!open) return null;

  const login = mode === 'login';
  const support = !login && target === 'support';

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invite-heading"
    >
      <button
        type="button"
        aria-label="Close dialog"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/70 backdrop-blur-sm"
      />
      <div className="relative w-full max-w-md overflow-hidden rounded-t-2xl border border-white/10 bg-[#160a0a] shadow-2xl sm:rounded-2xl">
        <div className="relative border-b border-white/5 px-12 py-5 text-center">
          <h2 id="invite-heading" className="text-lg font-semibold text-white">
            {login
              ? 'Choose your platform'
              : support
                ? 'Join our support server'
                : 'Add Functious'}
          </h2>
          <p className="mt-1 text-xs text-white/40">
            {login
              ? 'Pick the platform you want to sign into.'
              : support
                ? 'Choose the support server you want to join.'
                : 'Choose the version of Functious you want to invite.'}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-4 top-4 rounded-lg p-1.5 text-white/30 transition-colors hover:bg-white/5 hover:text-white/70"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="space-y-2 p-4">
          {(['fluxer', 'strafe'] as Platform[]).map((platform) => (
            <a
              key={platform}
              href={dialogHref(platform, mode, guildId, next, target)}
              target={login ? undefined : '_blank'}
              rel={login ? undefined : 'noopener noreferrer'}
              onClick={onClose}
              className="group flex items-center gap-4 rounded-xl border border-white/[0.06] bg-white/[0.03] px-4 py-3.5 transition-colors hover:border-orange/30 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange"
            >
              <PlatformMark platform={platform} />
              <span className="min-w-0 flex-1 text-left">
                <span className="block text-sm font-semibold text-white/90 group-hover:text-white">
                  Continue with {platform === 'fluxer' ? 'Fluxer' : 'Strafe'}
                </span>
                <span className="mt-0.5 block text-xs text-white/35">
                  {login
                    ? platform === 'fluxer'
                      ? 'Sign in to manage your Fluxer communities.'
                      : 'Sign in to manage your Strafe spaces.'
                    : support
                      ? platform === 'fluxer'
                        ? 'Join the Functious support community on Fluxer.'
                        : 'Join the Functious support space on Strafe.'
                      : platform === 'fluxer'
                        ? 'Invite Functious to a Fluxer community.'
                        : 'Invite Functious to a Strafe space.'}
                </span>
              </span>
              <svg viewBox="0 0 24 24" className="h-4 w-4 flex-shrink-0 text-white/20 transition-colors group-hover:text-orange/60" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </a>
          ))}
        </div>

        <p className="border-t border-white/5 px-5 py-3 text-center text-[11px] text-white/25">
          {login
            ? 'You will be redirected to the platform to authorize Functious.'
            : support
              ? 'The support server invite opens in a new tab.'
              : `You will be asked to choose a ${guildId ? 'space or community' : 'server'} on the next screen.`}
        </p>
      </div>
    </div>
  );
}

export function InviteTrigger({
  children,
  className,
  guildId,
  ariaLabel,
  role,
  onOpen,
  onClose,
  mode = 'invite',
  next = '/dashboard',
}: {
  children: ReactNode;
  className?: string;
  guildId?: string | null;
  ariaLabel?: string;
  role?: string;
  onOpen?: () => void;
  onClose?: () => void;
  mode?: DialogMode;
  next?: string;
}) {
  const [open, setOpen] = useState(false);
  const session = useSessionPlatform();
  const directPlatform = mode === 'invite' ? session.platform : null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          onOpen?.();
          if (directPlatform) {
            window.open(
              platformInviteUrl(directPlatform, guildId),
              '_blank',
              'noopener,noreferrer',
            );
            onClose?.();
            return;
          }
          setOpen(true);
        }}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        role={role}
        className={className}
      >
        {children}
      </button>
      <InviteDialog
        open={open}
        onClose={() => {
          setOpen(false);
          onClose?.();
        }}
        guildId={guildId}
        mode={mode}
        next={next}
      />
    </>
  );
}
