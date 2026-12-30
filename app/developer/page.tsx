import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { isDeveloper } from '@/lib/constants';
import { loadDeveloperTab } from '@/lib/developer';
import DeveloperDashboard from './DeveloperDashboard';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Developer',
};

export default async function DeveloperPage() {
  const session = await getSession();
  if (!session) {
    redirect(`/login?next=${encodeURIComponent('/developer')}`);
  }

  if (!isDeveloper(session.platform, session.user.id)) {
    notFound();
  }

  const initial = await loadDeveloperTab(session.platform, 'numbers');

  return <DeveloperDashboard platform={session.platform} initial={initial} />;
}
