'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Ban, LogOut, RotateCcw, Trash2 } from 'lucide-react';
import { apiClient, ApiProblemError, type AdminUserDetails } from '@/lib/apiClient';
import { blockPerson, deleteJob, deletePerson, deleteResume, logOutPerson, personLabel } from '@/components/admin/actions';
import { ConfirmDialog, type AdminAction } from '@/components/admin/ConfirmDialog';
import { PaperTile } from '@/components/admin/PaperTile';
import { AdminLoading, RequireAdmin } from '@/components/RequireAdmin';
import { formatBytes, formatDate } from '@/components/UsagePanel';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';

const STATUS: Record<string, { label: string; chip: string }> = {
  PARSED: { label: 'Read', chip: 'chip-shown' },
  FAILED: { label: 'Failed', chip: 'chip-missing' },
  UPLOADED: { label: 'Uploaded, not read', chip: 'chip-plain' },
};

const EVENTS: Record<string, string> = {
  REGISTER: 'Signed up',
  LOGIN_SUCCESS: 'Logged in',
  LOGIN_FAILURE: 'Failed login',
  LOCKOUT: 'Locked out after failed logins',
  LOGOUT: 'Logged out',
  LOGOUT_ALL: 'Logged out of all devices',
  RECOVERY_USED: 'Reset the password with a recovery code',
  RECOVERY_CODES_REGENERATED: 'Made new recovery codes',
  AI_PERSONAL_INFO_CHOICE: 'Changed the AI privacy choice',
  LOGIN_BLOCKED: 'Tried to log in while blocked',
  REFRESH_REUSE_DETECTED: 'Logged out because an old login was reused',
};

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="font-bold [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

const FIRST = 8;

/** A list that starts short: some people have more than a hundred resumes */
function Section<T>({ title, total, items, empty, children }: { title: string; total: number; items: T[]; empty: string; children: (item: T) => React.ReactNode }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, FIRST);
  return (
    <section className="panel panel-pad">
      <h2 className="panel-title">
        {title} <span className="tabular-nums text-muted-foreground">({total.toLocaleString('en-IN')})</span>
      </h2>
      {shown.length ? <ul className="mt-3 divide-y divide-border">{shown.map(children)}</ul> : <p className="mt-2 text-muted-foreground">{empty}</p>}
      {items.length > shown.length && (
        <Button variant="secondary" size="sm" className="mt-3" onClick={() => setAll(true)}>
          {items.length === total ? `Show all ${items.length}` : `Show the latest ${items.length}`}
        </Button>
      )}
    </section>
  );
}

function DeleteButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title="Delete"
      className="focus-ring -my-1 -mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-destructive"
    >
      <Trash2 className="h-[18px] w-[18px]" aria-hidden="true" />
    </button>
  );
}

function PlanPicker({ person }: { person: AdminUserDetails }) {
  const queryClient = useQueryClient();
  const { mutate, isPending, isError, isSuccess, variables } = useMutation({
    mutationFn: (planKey: string) => apiClient.admin.setPlan(person.id, planKey),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'user', person.id] }),
  });
  return (
    <div>
      <label htmlFor="admin-plan" className="field-label">
        Plan
      </label>
      <select
        id="admin-plan"
        className="field"
        value={isPending ? variables : person.planKey}
        disabled={isPending}
        onChange={(e) => mutate(e.target.value)}
      >
        {person.plans.map((p) => (
          <option key={p.key} value={p.key}>
            {p.name}
          </option>
        ))}
      </select>
      <p className={`mt-1.5 text-sm ${isError ? 'text-destructive' : 'text-muted-foreground'}`} role="status">
        {isError
          ? 'Could not change the plan. Try again.'
          : isPending
            ? 'Saving...'
            : `${isSuccess ? 'Saved. ' : ''}${person.checksThisMonth} checks used this month, ${person.checksLimit === null ? 'no limit' : `limit ${person.checksLimit}`}.`}
      </p>
    </div>
  );
}

function PersonContent({ id }: { id: string }) {
  const list = useSearchParams();
  const router = useRouter();
  const [action, setAction] = useState<AdminAction | null>(null);
  const [done, setDone] = useState('');
  const { data, error, refetch } = useQuery({
    queryKey: ['admin', 'user', id],
    queryFn: () => apiClient.admin.user(id),
  });

  useEffect(() => {
    document.title = 'Person | Admin | ResuMatch AI';
  }, []);

  if (!data && !error) return <AdminLoading />;

  // The list passes its search and page number along, so Back returns to the same place
  const backTo = list.size ? `/admin?${list}` : '/admin';

  if (!data) {
    const missing = error instanceof ApiProblemError && error.status === 404;
    return (
      <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-9 sm:px-6 sm:py-14">
        <Link href={backTo} className="text-link focus-ring inline-flex min-h-[44px] items-center gap-1.5 font-semibold">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Everyone
        </Link>
        <Notice tone="error" role="alert" title={missing ? 'This person was not found' : 'Could not load this person'}>
          {missing ? (
            'The account may have been deleted.'
          ) : (
            <Button variant="secondary" size="sm" className="mt-2" onClick={() => refetch()}>
              Try again
            </Button>
          )}
        </Notice>
      </div>
    );
  }

  const title = personLabel(data);
  const blocked = data.blockedAt !== null;
  const contact = data.resumes.find((r) => r.email || r.phone);

  return (
    <div data-testid="admin-person">
      <div className="bg-deep text-white">
        <div className="mx-auto w-full max-w-6xl px-4 pb-24 pt-5 sm:px-6 sm:pt-7">
          <Link
            href={backTo}
            className="-ml-1 inline-flex min-h-[44px] items-center gap-1.5 rounded px-1 font-semibold text-white/80 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Everyone
          </Link>
          <div className="mt-3 flex items-center gap-5 sm:gap-7">
            <PaperTile label={title} big />
            <div className="min-w-0">
              <h1 className="font-display text-3xl [overflow-wrap:anywhere] sm:text-5xl">{title}</h1>
              <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-white/80 [overflow-wrap:anywhere]">
                {data.username ?? 'No username'}
                {blocked && <span className="chip chip-missing">Blocked</span>}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="relative mx-auto -mt-14 w-full max-w-6xl px-4 pb-14 sm:px-6">
        {done && (
          <Notice tone="ok" role="status" className="mb-4">
            {done}
          </Notice>
        )}
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[20rem_minmax(0,1fr)]">
          <div className="space-y-5">
            <section className="sheet panel-pad">
              <h2 className="panel-title">Details</h2>
              <dl className="mt-4 space-y-3.5">
                <Fact label="Email">{data.email ?? contact?.email ?? 'Not found'}</Fact>
                <Fact label="Phone">{contact?.phone ?? 'Not found'}</Fact>
                <Fact label="Joined">{formatDate(data.createdAt)}</Fact>
                <Fact label="Last login">{data.lastLoginAt ? dateTime(data.lastLoginAt) : 'Not known'}</Fact>
                <Fact label="Logged in now on">
                  {data.openSessions === 0 ? 'No device' : data.openSessions === 1 ? '1 device' : `${data.openSessions} devices`}
                </Fact>
                <Fact label="Personal details to AI">{data.sharePersonalInfoWithAi ? 'Allowed' : 'Hidden'}</Fact>
              </dl>
              <p className="mt-4 text-sm text-muted-foreground">Name, email and phone are read from their resume, so they can be wrong.</p>
            </section>

            <section className="panel panel-pad space-y-4">
              <h2 className="panel-title">Controls</h2>
              <PlanPicker person={data} />
              <div className="grid gap-2">
                <Button
                  variant="secondary"
                  disabled={data.openSessions === 0}
                  leftIcon={<LogOut className="h-[18px] w-[18px]" />}
                  onClick={() => setAction(logOutPerson(data))}
                >
                  Log out everywhere
                </Button>
                <Button
                  variant="secondary"
                  leftIcon={blocked ? <RotateCcw className="h-[18px] w-[18px]" /> : <Ban className="h-[18px] w-[18px]" />}
                  onClick={() => setAction(blockPerson(data, !blocked))}
                >
                  {blocked ? 'Unblock' : 'Block'}
                </Button>
                <Button
                  variant="danger"
                  leftIcon={<Trash2 className="h-[18px] w-[18px]" />}
                  onClick={() => setAction(deletePerson(data, () => router.replace(backTo)))}
                >
                  Delete account
                </Button>
              </div>
            </section>
          </div>

          <div className="space-y-5">
            <Section title="Resumes" total={data.resumes.length} items={data.resumes} empty="No resumes uploaded.">
              {(r) => {
                const status = STATUS[r.status] ?? { label: 'Being read', chip: 'chip-warn' };
                return (
                  <li key={r.id} className="flex items-start gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold [overflow-wrap:anywhere]">{r.originalFilename}</p>
                      <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
                        {[formatBytes(r.sizeBytes), dateTime(r.createdAt), r.name, r.email, r.phone].filter(Boolean).join(', ')}
                      </p>
                      {r.status === 'FAILED' && r.errorMessage && <p className="text-sm text-destructive">{r.errorMessage}</p>}
                    </div>
                    <span className={`chip mt-0.5 shrink-0 ${status.chip}`}>{status.label}</span>
                    <DeleteButton label={`Delete ${r.originalFilename}`} onClick={() => setAction(deleteResume(data, r))} />
                  </li>
                );
              }}
            </Section>

            <Section title="Resume checks" total={data.matchCount} items={data.matches} empty="No resume checked against a job.">
              {(m) => (
                <li key={m.id} className="flex items-start justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="font-bold [overflow-wrap:anywhere]">
                      {m.job}, {m.company}
                    </p>
                    <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
                      {m.resume}, {formatDate(m.createdAt)}
                    </p>
                  </div>
                  <p className="shrink-0 tabular-nums">
                    <strong className="hero-type text-2xl">{Math.round(m.score)}</strong>
                    <span className="text-sm text-muted-foreground"> / 100</span>
                  </p>
                </li>
              )}
            </Section>

            <Section title="Job posts" total={data.jobCount} items={data.jobs} empty="No job posts added.">
              {(j) => (
                <li key={j.id} className="flex items-start gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold [overflow-wrap:anywhere]">{j.title}</p>
                    <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
                      {[j.company, j.location, formatDate(j.createdAt)].filter(Boolean).join(', ')}
                    </p>
                  </div>
                  <DeleteButton label={`Delete ${j.title}`} onClick={() => setAction(deleteJob(data, j))} />
                </li>
              )}
            </Section>

            <section className="panel panel-pad">
              <h2 className="panel-title">Recent activity</h2>
              {data.activity.length ? (
                <ul className="mt-3 divide-y divide-border">
                  {data.activity.map((a) => (
                    <li key={a.id} className="flex flex-wrap justify-between gap-x-4 py-2.5">
                      <span>{EVENTS[a.event] ?? a.event}</span>
                      <span className="text-sm text-muted-foreground">{dateTime(a.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-muted-foreground">Nothing yet.</p>
              )}
            </section>
          </div>
        </div>
      </div>
      <ConfirmDialog action={action} onClose={() => setAction(null)} onDone={setDone} />
    </div>
  );
}

export default function AdminPersonPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <RequireAdmin path={`/admin/${id}`}>
      <PersonContent id={id} />
    </RequireAdmin>
  );
}
