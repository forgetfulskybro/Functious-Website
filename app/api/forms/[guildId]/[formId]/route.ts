import { NextRequest, NextResponse } from 'next/server';
import {
  deleteBotWebFormSubmission,
  submitBotWebForm,
  updateBotWebFormSubmission,
} from '@/lib/api';
import { botApiError, requireSession } from '@/lib/dashboardRouteAuth';

type Params = { params: Promise<{ guildId: string; formId: string }> };

function normalizeAnswers(raw: unknown) {
  const answers = Array.isArray(raw) ? raw : [];
  return answers.map((answer: { questionId?: unknown; value?: unknown }) => ({
    questionId: String(answer?.questionId ?? ''),
    value: String(answer?.value ?? ''),
  }));
}

export async function POST(req: NextRequest, { params }: Params) {
  const auth = await requireSession();
  if (auth.error) return auth.error;

  const { guildId, formId } = await params;
  const body = await req.json().catch(() => ({}));

  try {
    const result = await submitBotWebForm(
      guildId,
      formId,
      normalizeAnswers(body.answers),
      String(auth.session?.user.id ?? ''),
    );

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return botApiError(error, 'Failed to submit form');
  }
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const auth = await requireSession();
  if (auth.error) return auth.error;

  const { guildId, formId } = await params;
  const body = await req.json().catch(() => ({}));
  const submissionId = String(body.submissionId ?? '');
  if (!submissionId) {
    return NextResponse.json({ error: 'submissionId is required' }, { status: 400 });
  }

  try {
    const result = await updateBotWebFormSubmission(
      guildId,
      formId,
      submissionId,
      normalizeAnswers(body.answers),
      String(auth.session?.user.id ?? ''),
    );

    return NextResponse.json(result);
  } catch (error) {
    return botApiError(error, 'Failed to update response');
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  const auth = await requireSession();
  if (auth.error) return auth.error;

  const { guildId, formId } = await params;
  const body = await req.json().catch(() => ({}));
  const submissionId = String(body.submissionId ?? '');
  if (!submissionId) {
    return NextResponse.json({ error: 'submissionId is required' }, { status: 400 });
  }

  try {
    const result = await deleteBotWebFormSubmission(
      guildId,
      formId,
      submissionId,
      String(auth.session?.user.id ?? ''),
    );

    return NextResponse.json(result);
  } catch (error) {
    return botApiError(error, 'Failed to delete response');
  }
}
