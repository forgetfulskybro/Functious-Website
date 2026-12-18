import twemoji from 'twemoji';
import type { ReactNode } from 'react';

const TWEMOJI_BASE =
  'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/';

export function twemojiUrl(emoji: string): string | null {
  if (!emoji) return null;

  const parsed = twemoji.parse(emoji, {
    base: TWEMOJI_BASE,
    folder: 'svg',
    ext: '.svg',
  });

  const match = parsed.match(/src="([^"]+)"/);
  return match?.[1] ?? null;
}

export function isUnicodeEmoji(value: string): boolean {
  if (!value) return false;
  if (
    value.startsWith('<:') ||
    value.startsWith('<a:') ||
    value.startsWith('http')
  ) {
    return false;
  }
  return true;
}

const EMOJI_SPLIT_RE =
  /((?:\p{Extended_Pictographic}|[0-9#*]\uFE0F?\u20E3)(?:\uFE0F|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*)/gu;

export function TwemojiText({
  text,
  size = 16,
  className = '',
}: {
  text: string;
  size?: number;
  className?: string;
}) {
  const parts: ReactNode[] = text.split(EMOJI_SPLIT_RE).map((part, i) =>
    i % 2 === 1 ? (
      <span key={i} className={`inline-flex align-[-0.15em] ${className}`}>
        <TwemojiImg emoji={part} size={size} />
      </span>
    ) : (
      part
    )
  );

  return <>{parts}</>;
}

export function TwemojiImg({
  emoji,
  size = 22,
  className = '',
}: {
  emoji: string;
  size?: number;
  className?: string;
}) {
  const src = twemojiUrl(emoji);

  if (!src) {
    return (
      <span className={className} style={{ fontSize: size, lineHeight: 1 }}>
        {emoji}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={emoji}
      width={size}
      height={size}
      draggable={false}
      className={`block object-contain ${className}`}
      style={{ width: size, height: size, maxWidth: size, maxHeight: size }}
    />
  );
}
