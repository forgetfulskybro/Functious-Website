'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { FluxerUser, FormQuestion } from '@/lib/types';
import {
  platformAvatarUrl,
  platformGuildIconUrl,
  platformLabel,
  platformTerms,
  type Platform,
} from '@/lib/platform';

export interface PublicFormData {
  form: {
    id: string;
    guildId: string;
    name: string | null;
    description: string | null;
    status: string | null;
    color: string | null;
    imageUrl: string | null;
    anonymous: boolean;
    webFormEnabled: boolean;
    webFormAccess: 'members' | 'anyone';
    allowMultiple: boolean;
    allowApplicantChanges: boolean;
    questions: FormQuestion[];
    confirmationMessage: string | null;
  };
  guild: { id: string; name: string | null; icon: string | null };
  viewer: { userId: string | null; member: boolean };
  submission: {
    id: string;
    status: string | null;
    answers: { questionId: string; value: string }[];
    submittedAt: number | null;
    resubmitAllowed: boolean;
    resubmitAt: number | null;
    limitReached: boolean;
  } | null;
  canSubmit: boolean;
  reason: string | null;
}

function userHandle(user: FluxerUser, platform: Platform): string {
  if (platform === 'strafe') return `@${user.username}`;
  return `@${user.username}${user.discriminator ? `#${user.discriminator}` : ''}`;
}

function plainMessage(message: string) {
  return message.replace(/<t:(\d+):R>/g, (_match, seconds: string) => {
    const diff = Number(seconds) * 1000 - Date.now();
    if (diff <= 0) return 'now';
    const minutes = Math.ceil(diff / 60000);
    if (minutes < 60) return `in ${minutes} minute${minutes === 1 ? '' : 's'}`;
    const hours = Math.ceil(minutes / 60);
    if (hours < 24) return `in ${hours} hour${hours === 1 ? '' : 's'}`;
    const days = Math.ceil(hours / 24);
    return `in ${days} day${days === 1 ? '' : 's'}`;
  });
}

function formatRemaining(timestamp: number): string | null {
  const diff = timestamp - Date.now();
  if (diff <= 0) return null;
  const minutes = Math.ceil(diff / 60000);
  if (minutes <= 1) return 'less than a minute';
  if (minutes < 60) return `${minutes} minutes`;
  const hours = Math.ceil(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'}`;
  const days = Math.ceil(hours / 24);
  return `${days} day${days === 1 ? '' : 's'}`;
}

function gateCopy(reason: string | null, guildName: string, terms: ReturnType<typeof platformTerms>) {
  switch (reason) {
    case 'disabled':
      return {
        title: 'This form is offline',
        body: 'The hosted page for this form is not enabled right now.',
      };
    case 'closed':
      return {
        title: 'Responses are closed',
        body: 'This form is not accepting new responses. Check back later.',
      };
    case 'members':
      return {
        title: 'Members only',
        body: `Only members of ${guildName} can respond. Join this ${terms.noun}, then reload this page.`,
      };
    case 'roles':
      return {
        title: 'Role required',
        body: `You need one of the roles this form requires in ${guildName}. Ask a moderator to check your roles.`,
      };
    default:
      return {
        title: 'Responses unavailable',
        body: 'This form cannot accept responses right now. Please try again later.',
      };
  }
}

function LockIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <rect x="4" y="10" width="16" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 1 1 8 0v3" strokeLinecap="round" />
    </svg>
  );
}

function UserIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" strokeLinecap="round" />
    </svg>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      aria-hidden="true"
    >
      <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function XIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      aria-hidden="true"
    >
      <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function TrashIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const QUESTIONS_PER_PAGE = 10;

export default function PublicFormClient({
  data,
  user,
  platform,
}: {
  data: PublicFormData;
  user: FluxerUser | null;
  platform: Platform;
}) {
  const form = data.form;
  const terms = platformTerms(platform);
  const platformName = platformLabel(platform);
  const guildName = data.guild.name ?? `this ${terms.noun}`;
  const userAvatar = user ? platformAvatarUrl(platform, user.id, user.avatar) : null;
  const [answers, setAnswers] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const answer of data.submission?.answers ?? []) {
      initial[answer.questionId] = answer.value;
    }
    return initial;
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(!!data.submission);
  const [submissionId, setSubmissionId] = useState<string | null>(
    data.submission?.id ?? null,
  );
  const [submissionStatus, setSubmissionStatus] = useState<string | null>(
    data.submission?.status ?? null,
  );
  const [deleted, setDeleted] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [page, setPage] = useState(0);
  const formRef = useRef<HTMLElement | null>(null);

  const nextPath = `/forms/${form.guildId}/${form.id}`;
  const loginHref = `/api/auth/login?next=${encodeURIComponent(nextPath)}`;
  const guildIcon = platformGuildIconUrl(platform, data.guild.id, data.guild.icon);

  const totalQuestions = form.questions.length;
  const answeredCount = form.questions.filter(
    (question) => (answers[question.id] ?? '').trim().length > 0,
  ).length;
  const progress =
    totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;
  const pageCount = Math.max(1, Math.ceil(totalQuestions / QUESTIONS_PER_PAGE));
  const pageQuestions = form.questions.slice(
    page * QUESTIONS_PER_PAGE,
    (page + 1) * QUESTIONS_PER_PAGE,
  );
  const isLastPage = page >= pageCount - 1;
  const blockedCopy =
    data.reason && data.reason !== 'login' && !data.canSubmit
      ? gateCopy(data.reason, guildName, terms)
      : null;
  const resolvedStatus =
    submissionStatus === 'accepted' || submissionStatus === 'declined';
  const pendingStatus = submissionStatus === 'pending';
  const loadedPending = pendingStatus && !!data.submission;
  const resubmitWait =
    resolvedStatus && data.submission?.resubmitAt
      ? formatRemaining(data.submission.resubmitAt)
      : null;

  function setAnswer(questionId: string, value: string) {
    setAnswers((previous) => ({ ...previous, [questionId]: value }));
    setErrors((previous) => {
      if (!previous[questionId]) return previous;
      const next = { ...previous };
      delete next[questionId];
      return next;
    });
  }

  function collectErrors(questions: FormQuestion[]) {
    const nextErrors: Record<string, string> = {};
    for (const question of questions) {
      const value = (answers[question.id] ?? '').trim();
      if (!value) {
        if (question.required) {
          nextErrors[question.id] = 'This question needs an answer.';
        }
      } else if (value.length < question.minLength) {
        nextErrors[question.id] = `Answer must be at least ${question.minLength} characters.`;
      } else if (value.length > question.maxLength) {
        nextErrors[question.id] = `Answer must be ${question.maxLength} characters or fewer.`;
      }
    }
    return nextErrors;
  }

  function scrollToForm() {
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function goToPage(nextPage: number) {
    setPage(nextPage);
    setBanner(null);
    scrollToForm();
  }

  function handleNext() {
    if (!data.canSubmit || submitting) return;
    const nextErrors = collectErrors(pageQuestions);
    if (Object.keys(nextErrors).length) {
      setErrors((previous) => ({ ...previous, ...nextErrors }));
      setBanner('Answer the highlighted questions to continue.');
      scrollToForm();
      return;
    }
    if (page < pageCount - 1) goToPage(page + 1);
  }

  function handleBack() {
    if (page > 0) goToPage(page - 1);
  }

  function startEdit() {
    setSubmitted(false);
    setDeleted(false);
    setConfirmDelete(false);
    setSubmissionStatus('pending');
    setBanner(null);
    setErrors({});
    setPage(0);
  }

  function startAnother() {
    setSubmitted(false);
    setDeleted(false);
    setConfirmDelete(false);
    setSubmissionId(null);
    setSubmissionStatus(null);
    setAnswers({});
    setErrors({});
    setPage(0);
    setBanner(null);
  }

  async function handleDelete() {
    if (!submissionId || deleting) return;
    setDeleting(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/forms/${form.guildId}/${form.id}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ submissionId }),
      });

      if (res.status === 401) {
        window.location.href = loginHref;
        return;
      }

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(plainMessage(json.message || json.error || 'Failed to delete response'));
      }

      setSubmitted(false);
      setDeleted(true);
      setSubmissionId(null);
      setSubmissionStatus(null);
      setAnswers({});
      setErrors({});
      setPage(0);
      setConfirmDelete(false);
      scrollToForm();
    } catch (error) {
      setBanner(
        error instanceof Error
          ? error.message
          : 'Failed to delete response. Please try again.',
      );
    } finally {
      setDeleting(false);
    }
  }

  async function handleSubmit() {
    if (!data.canSubmit || submitting) return;

    const nextErrors = collectErrors(form.questions);
    if (Object.keys(nextErrors).length) {
      const firstErrorIndex = form.questions.findIndex((question) => nextErrors[question.id]);
      const errorPage = firstErrorIndex >= 0 ? Math.floor(firstErrorIndex / QUESTIONS_PER_PAGE) : 0;
      setErrors(nextErrors);
      setPage(errorPage);
      scrollToForm();
      setBanner('Answer the highlighted questions before submitting.');
      return;
    }

    const updating = !!submissionId;
    setSubmitting(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/forms/${form.guildId}/${form.id}`, {
        method: updating ? 'PATCH' : 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(updating ? { submissionId } : {}),
          answers: form.questions.map((question) => ({
            questionId: question.id,
            value: answers[question.id] ?? '',
          })),
        }),
      });

      if (res.status === 401) {
        window.location.href = loginHref;
        return;
      }

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(plainMessage(json.message || json.error || 'Failed to submit form'));
      }

      if (json.submissionId) setSubmissionId(String(json.submissionId));
      setSubmissionStatus('pending');
      setSubmitted(true);
      setDeleted(false);
      setConfirmDelete(false);
      scrollToForm();
    } catch (error) {
      setBanner(
        error instanceof Error ? error.message : 'Failed to submit form. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  function renderQuestion(question: FormQuestion, value: string) {
    const invalid = !!errors[question.id];
    const fieldClass = [
      'mt-3 w-full rounded-xl border bg-black/20 px-3.5 py-3 text-sm text-white placeholder-white/20 transition-colors',
      'focus:border-orange/40 focus:outline-none focus:ring-1 focus:ring-orange/30',
      'disabled:cursor-not-allowed disabled:border-white/[0.06] disabled:text-white/40',
      invalid ? 'border-red-500/40' : 'border-white/[0.08]',
    ].join(' ');

    if (question.type === 'choice') {
      return (
        <div className="mt-3 space-y-2" role="radiogroup" aria-label={question.prompt}>
          {question.choices.map((choice, index) => {
            const selected = value === choice.label;
            return (
              <label
                key={`${choice.label}-${index}`}
                className={[
                  'flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 transition-colors',
                  selected
                    ? 'border-orange/40 bg-orange/[0.07]'
                    : 'border-white/[0.06] bg-black/10 hover:border-white/10 hover:bg-white/[0.03]',
                  !data.canSubmit ? 'cursor-not-allowed opacity-60' : '',
                ].join(' ')}
              >
                <input
                  type="radio"
                  name={question.id}
                  value={choice.label}
                  checked={selected}
                  disabled={!data.canSubmit}
                  onChange={() => setAnswer(question.id, choice.label)}
                  className="sr-only"
                />
                <span
                  className={[
                    'flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full border transition-colors',
                    selected ? 'border-orange' : 'border-white/20',
                  ].join(' ')}
                  aria-hidden="true"
                >
                  {selected && <span className="h-2 w-2 rounded-full bg-orange" />}
                </span>
                <span className="text-sm text-white/75">
                  {choice.emoji ? `${choice.emoji} ` : ''}
                  {choice.label}
                </span>
              </label>
            );
          })}
        </div>
      );
    }

    if (question.type === 'paragraph') {
      return (
        <div className="mt-3">
          <textarea
            value={value}
            onChange={(event) => setAnswer(question.id, event.target.value)}
            rows={5}
            maxLength={question.maxLength}
            disabled={!data.canSubmit}
            placeholder="Type your answer"
            className={`${fieldClass} mt-0 resize-y leading-relaxed`}
          />
          <p className="mt-1 text-right text-[10px] tabular-nums text-white/20">
            {value.length} / {question.maxLength}
          </p>
        </div>
      );
    }

    return (
      <input
        type="text"
        value={value}
        onChange={(event) => setAnswer(question.id, event.target.value)}
        maxLength={question.maxLength}
        disabled={!data.canSubmit}
        placeholder="Type your answer"
        autoComplete="off"
        className={fieldClass}
      />
    );
  }

  return (
    <div className="min-h-screen bg-bg-dark pb-16 pt-8 sm:pt-12">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:items-start">
          <aside className="lg:sticky lg:top-6">
            <div className="overflow-hidden rounded-3xl border border-white/[0.06] bg-bg-card/80 shadow-2xl shadow-black/30 backdrop-blur-sm">
              {!blockedCopy && (
                <div className="border-b border-white/[0.06] px-6 py-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[11px] text-white/45">
                      <span className="font-medium tabular-nums text-white/80">
                        {answeredCount} / {totalQuestions}
                      </span>{' '}
                      answered
                    </p>
                    {pageCount > 1 && (
                      <p className="text-[10px] tabular-nums text-white/25">
                        Page {page + 1} of {pageCount}
                      </p>
                    )}
                  </div>
                  <div
                    className="mt-2.5 h-1 overflow-hidden rounded-full bg-white/[0.05]"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={totalQuestions}
                    aria-valuenow={answeredCount}
                    aria-label="Questions answered"
                  >
                    <div
                      className="h-full rounded-full bg-orange transition-[width] duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}
              <div className="p-6">
                <div className="flex items-center gap-3">
                  {guildIcon ? (
                    <Image
                      src={guildIcon}
                      alt=""
                      width={36}
                      height={36}
                      className="h-9 w-9 rounded-xl"
                      unoptimized
                    />
                  ) : (
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange/15 text-sm font-bold text-orange-warm">
                      {guildName.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/25">
                      Hosted by
                    </p>
                    <p className="truncate text-xs font-medium text-white/60">{guildName}</p>
                  </div>
                </div>

                <h1 className="mt-5 font-display text-3xl font-light leading-[1.12] tracking-tight text-white">
                  {form.name || 'Untitled form'}
                </h1>

                {form.description && (
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-white/45">
                    {form.description}
                  </p>
                )}

                {form.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={form.imageUrl}
                    alt=""
                    className="mt-5 max-h-52 w-full rounded-2xl border border-white/5 object-cover"
                  />
                )}

                <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-white/[0.06] pt-5">
                  <div>
                    <dt className="text-[9px] font-semibold uppercase tracking-[0.18em] text-white/20">
                      Status
                    </dt>
                    <dd className="mt-1 text-[11px] text-white/60">
                      {form.status === 'open' ? 'Accepting responses' : 'Not accepting responses'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[9px] font-semibold uppercase tracking-[0.18em] text-white/20">
                      Questions
                    </dt>
                    <dd className="mt-1 text-[11px] text-white/60">
                      {totalQuestions} question{totalQuestions === 1 ? '' : 's'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[9px] font-semibold uppercase tracking-[0.18em] text-white/20">
                      Visibility
                    </dt>
                    <dd className="mt-1 text-[11px] text-white/60">
                      {form.anonymous ? 'Anonymous' : 'Named'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[9px] font-semibold uppercase tracking-[0.18em] text-white/20">
                      Access
                    </dt>
                    <dd className="mt-1 text-[11px] text-white/60">
                      {form.webFormAccess === 'anyone' ? 'Anyone with link' : `${terms.Noun} members`}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 flex gap-2.5 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3">
                  {form.anonymous ? (
                    <LockIcon className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-emerald-300/60" />
                  ) : (
                    <UserIcon className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-orange-warm/60" />
                  )}
                  <p className="text-[10px] leading-relaxed text-white/35">
                    {form.anonymous
                      ? `Reviewers see your answers, not your name or ${platformName} account.`
                      : `Your ${platformName} account is attached so reviewers know who responded.`}
                  </p>
                </div>
              </div>
            </div>
          </aside>

          <section
            ref={formRef}
            className="scroll-mt-8 rounded-3xl border border-white/[0.06] bg-bg-card/90 shadow-2xl shadow-black/30"
          >
            <div className="p-5 sm:p-7">
              {blockedCopy && !data.submission ? (
                <div className="flex flex-col items-center px-2 py-16 text-center sm:px-10">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-500/20 bg-amber-500/[0.06] text-amber-200/70">
                    <LockIcon className="h-5 w-5" />
                  </div>
                  <h2 className="mt-5 font-display text-2xl font-light text-white">
                    {blockedCopy.title}
                  </h2>
                  <p className="mt-2 max-w-sm text-sm leading-relaxed text-white/40">
                    {blockedCopy.body}
                  </p>
                </div>
              ) : deleted ? (
                <div className="flex flex-col items-center px-2 py-14 text-center sm:px-10">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full border border-white/10 bg-white/[0.03]">
                    <TrashIcon className="h-6 w-6 text-white/40" />
                  </div>
                  <h2 className="mt-5 font-display text-3xl font-light text-white">
                    Response deleted
                  </h2>
                  <p className="mt-3 max-w-md text-sm leading-relaxed text-white/45">
                    Your response to {form.name || 'this form'} has been removed.
                  </p>
                  {data.canSubmit && (
                    <button
                      type="button"
                      onClick={() => {
                        setDeleted(false);
                        setAnswers({});
                        setErrors({});
                        setPage(0);
                        setBanner(null);
                      }}
                      className="mt-6 rounded-xl border border-white/[0.08] px-4 py-2 text-xs font-medium text-white/60 transition-colors hover:border-white/15 hover:text-white/85"
                    >
                      Fill out form again
                    </button>
                  )}
                </div>
              ) : submitted ? (
                <div className="flex flex-col items-center px-2 py-14 text-center sm:px-10">
                  <div
                    className={[
                      'flex h-14 w-14 items-center justify-center rounded-full border',
                      submissionStatus === 'declined'
                        ? 'border-red-500/20 bg-red-500/10'
                        : 'border-emerald-500/20 bg-emerald-500/10',
                    ].join(' ')}
                  >
                    {submissionStatus === 'declined' ? (
                      <XIcon className="h-6 w-6 text-red-300/90" />
                    ) : (
                      <CheckIcon className="h-6 w-6 text-emerald-300/90" />
                    )}
                  </div>
                  <h2 className="mt-5 font-display text-3xl font-light text-white">
                    {resolvedStatus
                      ? `Response ${submissionStatus}`
                      : loadedPending
                        ? 'Response pending'
                        : 'Response recorded'}
                  </h2>
                  <p className="mt-3 max-w-md text-sm leading-relaxed text-white/45">
                    {resolvedStatus
                      ? `Your response to ${form.name || 'this form'} was ${submissionStatus}.`
                      : loadedPending
                        ? 'You already have a pending submission for this form.'
                        : form.confirmationMessage
                          ? form.confirmationMessage
                              .replace(/\{form\}/g, form.name || 'this form')
                              .replace(/\{user\}/g, user ? userHandle(user, platform) : 'you')
                          : `Thanks for filling out ${form.name || 'this form'}.`}
                  </p>
                  {resolvedStatus && data.submission?.limitReached && (
                    <p className="mt-4 text-xs text-white/35">
                      This form has reached its submission limit.
                    </p>
                  )}
                  {resolvedStatus && data.submission?.resubmitAllowed && (
                    <p className="mt-4 text-xs text-white/40">
                      {resubmitWait
                        ? `You can submit again in ${resubmitWait}.`
                        : 'You can submit again now.'}
                    </p>
                  )}
                  {form.anonymous && (
                    <p className="mt-3 text-[10px] text-emerald-200/50">
                      Your name is hidden from reviewers.
                    </p>
                  )}
                  {data.form.allowApplicantChanges && submissionId && pendingStatus && data.canSubmit && (
                    confirmDelete ? (
                      <div className="mt-6 w-fit max-w-sm rounded-xl border border-red-500/20 bg-red-500/[0.06] p-4 text-left">
                        <p className="text-xs text-white/65">
                          Delete this response? This cannot be undone.
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={handleDelete}
                            disabled={deleting}
                            className="rounded-lg bg-red-500/80 px-3 py-2 text-[11px] font-semibold text-white transition-colors hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {deleting ? 'Deleting…' : 'Delete response'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(false)}
                            disabled={deleting}
                            className="rounded-lg border border-white/[0.08] px-3 py-2 text-[11px] font-medium text-white/55 transition-colors hover:border-white/15 hover:text-white/80 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={startEdit}
                          className="rounded-xl bg-orange px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-bright"
                        >
                          Edit response
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(true)}
                          className="rounded-xl border border-white/[0.08] px-4 py-2 text-xs font-medium text-white/55 transition-colors hover:border-red-500/25 hover:bg-red-500/[0.06] hover:text-red-200/80"
                        >
                          Delete response
                        </button>
                      </div>
                    )
                  )}
                  {form.allowMultiple && submissionId && pendingStatus && data.canSubmit && !confirmDelete && (
                    <button
                      type="button"
                      onClick={startAnother}
                      className="mt-4 text-[11px] font-medium text-white/35 transition-colors hover:text-white/65"
                    >
                      Submit another response
                    </button>
                  )}
                  {resolvedStatus && data.submission?.resubmitAllowed && !resubmitWait && (
                    <button
                      type="button"
                      onClick={startAnother}
                      className="mt-4 text-[11px] font-medium text-white/35 transition-colors hover:text-white/65"
                    >
                      Submit another response
                    </button>
                  )}
                  {banner && (
                    <div className="mt-4 w-full max-w-md rounded-xl border border-red-500/20 bg-red-500/[0.06] px-3.5 py-2.5 text-[11px] text-red-200/80">
                      {banner}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {!user ? (
                    <div className="flex flex-col gap-3 rounded-2xl border border-orange/20 bg-orange/[0.05] p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-orange/15 text-orange-warm">
                          <UserIcon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-white/85">Sign in to respond</p>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-white/35">
                            {platformName} confirms who you are. Answers are only shared with
                            the review team.
                          </p>
                        </div>
                      </div>
                      <a
                        href={loginHref}
                        className="inline-flex w-full flex-shrink-0 items-center justify-center rounded-xl bg-orange px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-orange-bright sm:w-auto"
                      >
                        Continue with {platformName}
                      </a>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
                      {userAvatar ? (
                        <Image
                          src={userAvatar}
                          alt={user.username}
                          width={28}
                          height={28}
                          className="h-7 w-7 rounded-full ring-1 ring-white/10"
                          unoptimized={userAvatar.includes('.gif')}
                        />
                      ) : (
                        <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-orange/15 text-[10px] font-bold text-orange-warm ring-1 ring-white/10">
                          {(user.global_name ?? user.username ?? '?').slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-white/75">
                          {user.global_name ?? user.username}
                        </p>
                        <p className="truncate text-[10px] text-white/30">
                          {userHandle(user, platform)}
                          {form.anonymous ? ' · anonymous to reviewers' : ''}
                        </p>
                      </div>
                      <form action="/api/auth/logout" method="POST" className="flex-shrink-0">
                        <input type="hidden" name="next" value={nextPath} />
                        <button
                          type="submit"
                          className="rounded-lg border border-white/[0.08] px-2.5 py-1.5 text-[11px] font-medium text-white/45 transition-colors hover:border-white/15 hover:bg-white/[0.04] hover:text-white/80"
                        >
                          Sign out
                        </button>
                      </form>
                    </div>
                  )}

                  {banner && (
                    <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/[0.06] px-3.5 py-2.5 text-[11px] text-red-200/80">
                      {banner}
                    </div>
                  )}

                  <fieldset disabled={!data.canSubmit || submitting} className="mt-2">
                    <div className="divide-y divide-white/[0.06]">
                      {pageQuestions.map((question, index) => (
                        <div key={question.id} className="py-6 first:pt-5">
                          <div className="flex items-center justify-between gap-3">
                            <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-white/20">
                              Question{' '}
                              {String(page * QUESTIONS_PER_PAGE + index + 1).padStart(2, '0')}
                            </p>
                            {!question.required && (
                              <span className="text-[9px] uppercase tracking-[0.16em] text-white/20">
                                Optional
                              </span>
                            )}
                          </div>
                          <p className="mt-2 text-[15px] leading-relaxed text-white/85">
                            {question.prompt}
                          </p>
                          {renderQuestion(question, answers[question.id] ?? '')}
                          {errors[question.id] && (
                            <p className="mt-1.5 text-[11px] text-red-400">{errors[question.id]}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </fieldset>

                  <div className="flex justify-end border-t border-white/[0.06] pt-5">
                    <div className="flex w-full gap-2 sm:w-auto">
                      {page > 0 && (
                        <button
                          type="button"
                          onClick={handleBack}
                          disabled={submitting}
                          className="flex-1 rounded-xl border border-white/[0.08] px-5 py-3 text-sm font-medium text-white/60 transition-colors hover:border-white/15 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none"
                        >
                          Back
                        </button>
                      )}
                      {isLastPage ? (
                        <button
                          type="button"
                          onClick={handleSubmit}
                          disabled={!data.canSubmit || submitting}
                          className="flex-1 rounded-xl bg-orange px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-orange-bright disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none"
                        >
                          {submitting
                            ? 'Saving…'
                            : submissionId
                              ? 'Save changes'
                              : 'Submit response'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleNext}
                          disabled={!data.canSubmit || submitting}
                          className="flex-1 rounded-xl bg-orange px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-orange-bright disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none"
                        >
                          Next
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </section>
        </div>

        <p className="mt-8 text-center text-[10px] text-white/20">
          Powered by{' '}
          <Link
            href="/"
            className="text-white/35 transition-colors hover:text-orange-warm"
          >
            Functious
          </Link>
        </p>
      </div>
    </div>
  );
}
