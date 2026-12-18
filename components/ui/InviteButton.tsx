'use client';

import { useState } from 'react';
import { InviteDialog } from './InviteDialog';
import { useSessionPlatform } from '@/hooks/useSessionPlatform';
import { platformInviteUrl } from '@/lib/platform';

interface InviteButtonProps {
  size?: 'eesm' | 'esm' | 'sm' | 'md' | 'lg';
  className?: string;
  guildId?: string | null;
  label?: string;
}

const sizeClasses = {
  eesm: 'px-3.5 py-2 text-xs max-w-none',
  esm: 'px-3 py-1.5 text-sm',
  sm: 'px-5 py-2.5 text-sm',
  md: 'px-7 py-3.5 text-base',
  lg: 'px-9 py-4 text-lg',
} as const;

export default function InviteButton({
  size = 'md',
  className = '',
  guildId,
  label = 'Add Functious',
}: InviteButtonProps) {
  const [open, setOpen] = useState(false);
  const compact = size === 'eesm';
  const session = useSessionPlatform();

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (session.platform) {
            window.open(
              platformInviteUrl(session.platform, guildId),
              '_blank',
              'noopener,noreferrer',
            );
            return;
          }
          setOpen(true);
        }}
        aria-haspopup="dialog"
        aria-label="Add Functious to Fluxer or Strafe"
        className={[
          'inline-flex items-center justify-center gap-3 font-semibold',
          compact ? 'rounded-xl' : 'rounded-2xl',
          'bg-gradient-to-br from-orange-light via-orange to-red-warm',
          compact ? 'text-white shadow-md shadow-orange/20' : 'text-white shadow-xl shadow-orange/40',
          'border border-white/20',
          'hover:brightness-110 active:scale-[0.97]',
          'transition duration-150',
          'focus-visible:ring-2 focus-visible:ring-orange-light focus-visible:ring-offset-2 focus-visible:ring-offset-bg-dark',
          sizeClasses[size],
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          width={compact ? 14 : 20}
          height={compact ? 14 : 20}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="text-white/90"
          aria-hidden="true"
        >
          <path d="M12 5v14M5 12h14" strokeLinecap="round" strokeLinejoin="round" />
        </svg>

        <span>{label}</span>
      </button>

      <InviteDialog
        open={open}
        onClose={() => setOpen(false)}
        guildId={guildId}
      />
    </>
  );
}
