import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { getBotWebForm } from '@/lib/api';
import PublicFormClient, { type PublicFormData } from './PublicFormClient';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ guildId: string; formId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { guildId, formId } = await params;

  try {
    const data = (await getBotWebForm(guildId, formId)) as PublicFormData;
    return {
      title: data.form.name ?? 'Form',
      description: data.form.description ?? undefined,
    };
  } catch {
    return { title: 'Form' };
  }
}

export default async function PublicFormPage({ params }: Props) {
  const { guildId, formId } = await params;
  const session = await getSession();

  let data: PublicFormData;
  try {
    data = (await getBotWebForm(
      guildId,
      formId,
      session?.user.id,
    )) as PublicFormData;
  } catch {
    notFound();
  }

  return <PublicFormClient data={data} user={session?.user ?? null} />;
}
