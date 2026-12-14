'use client';

import GradientBackground from '@/components/ui/GradientBackground';
import InviteButton from '@/components/ui/InviteButton';
import DashboardButton from '@/components/home/DashboardButton';

export default function HeroSection() {
  return (
    <section
      className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 text-center"
      aria-label="Hero"
    >
      <div className="absolute inset-0 z-0">
        <GradientBackground />
      </div>

      <div className="relative z-10 flex flex-col items-center gap-6">
        <h1 className="font-display text-6xl font-light tracking-tight text-white sm:text-7xl md:text-8xl">
          Functious
        </h1>

        <p className="max-w-xl text-base text-white/80 sm:text-lg md:text-xl">
          A simple yet useful companion for your community.
        </p>

        <div className="flex flex-col sm:flex-row items-center gap-3">
          <InviteButton size="lg" />
          <DashboardButton />
        </div>
      </div>
      <div
        className="absolute bottom-0 left-0 right-0 h-48 z-10 pointer-events-none"
        style={{
          background: 'linear-gradient(to bottom, transparent 0%, #0D0505 100%)',
        }}
        aria-hidden="true"
      />
    </section>
  );
}
