import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  experimental: {
    turbopackFileSystemCacheForDev: false,
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'fluxerusercontent.com' },
      { protocol: 'https', hostname: 'fluxerstatic.com' },
      { protocol: 'https', hostname: 'app.strafe.chat' },
      { protocol: 'https', hostname: '*.strafe.chat' },
    ],
  },
};

export default nextConfig;
