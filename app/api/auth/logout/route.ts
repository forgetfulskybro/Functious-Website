import { NextRequest, NextResponse } from 'next/server';
import { clearSession } from '@/lib/auth';

export async function POST(req: NextRequest) {
  await clearSession();

  const form = await req.formData().catch(() => null);
  const next = String(form?.get('next') ?? '');
  const isFormsPath = next === '/forms' || next.startsWith('/forms/');
  const destination = isFormsPath && !next.startsWith('//') ? next : '/';

  return NextResponse.redirect(
    new URL(destination, process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3000'),
    { status: 303 }
  );
}
