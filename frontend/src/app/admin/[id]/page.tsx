'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { apiClient, ApiProblemError } from '@/lib/apiClient';
import { AdminLoading, RequireAdmin } from '@/components/RequireAdmin';
import { formatBytes, formatDate } from '@/components/UsagePanel';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { buttonClass } from '@/components/ui/buttonClass';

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

function Section({ title, total, shown, empty, children }: { title: string; total: number; shown: number; empty: string; children: React.ReactNode }) {
  return (
    <section className="panel panel-pad">
      <h2 className="panel-title">
        {title} <span className="tabular-nums text-muted-foreground">({total.toLocaleString('en-IN')})</span>
      </h2>
      {shown ? <ul className="mt-3 divide-y divide-border">{children}</ul> : <p className="mt-2 text-muted-foreground">{empty}</p>}
      {total > shown && shown > 0 && <p className="mt-3 text-sm text-muted-foreground">Showing the latest {shown}.</p>}
    </section>
  );
}

function PersonContent({ id }: { id: string }) {
  const list = useSearchParams();
  const { data, error, refetch } = useQuery({
    queryKey: ['admin', 'user', id],
    queryFn: () => apiClient.admin.user(id),
  });
  const title = data?.name ?? data?.username ?? 'No name';

  useEffect(() => {
    document.title = 'Person | Admin | ResuMatch AI';
  }, []);

  if (!data && !error) return <AdminLoading />;

  // The list passes its search and page number along, so Back returns to the same place
  const back = (
    <Link
      href={list.size ? `/admin?${list}` : '/admin'}
      className={buttonClass('ghost', 'sm', '-ml-3')}
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      Everyone
    </Link>
  );

  if (!data) {
    const missing = error instanceof ApiProblemError && error.status === 404;
    return (
      <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-9 sm:px-6 sm:py-14">
        {back}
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

  const latest = data.resumes.find((r) => r.email || r.phone);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-9 sm:px-6 sm:py-14" data-testid="admin-person">
      <header>
        {back}
        <h1 className="font-display mt-2 text-4xl [overflow-wrap:anywhere] sm:text-5xl">{title}</h1>
      </header>

      <section className="panel panel-pad" aria-label="Details">
        <dl className="grid grid-cols-1 gap-x-8 gap-y-4 min-[420px]:grid-cols-2 lg:grid-cols-4">
          <Fact label="Username">{data.username ?? 'None'}</Fact>
          <Fact label="Email">{data.email ?? latest?.email ?? 'Not found'}</Fact>
          <Fact label="Phone">{latest?.phone ?? 'Not found'}</Fact>
          <Fact label="Joined">{formatDate(data.createdAt)}</Fact>
          <Fact label="Last login">{data.lastLoginAt ? dateTime(data.lastLoginAt) : 'Not known'}</Fact>
          <Fact label="Checks this month">
            {data.checksThisMonth}
            {data.checksLimit !== null && ` of ${data.checksLimit}`}
          </Fact>
          <Fact label="Plan">{data.planName}</Fact>
          <Fact label="Personal details to AI">{data.sharePersonalInfoWithAi ? 'Allowed' : 'Hidden'}</Fact>
        </dl>
        <p className="mt-4 text-sm text-muted-foreground">Name, email and phone are read from their resume, so they can be wrong.</p>
      </section>

      <Section title="Resumes" total={data.resumes.length} shown={data.resumes.length} empty="No resumes uploaded.">
        {data.resumes.map((r) => {
          const status = STATUS[r.status] ?? { label: 'Being read', chip: 'chip-warn' };
          return (
            <li key={r.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1.5 py-3">
              <div className="min-w-0">
                <p className="font-bold [overflow-wrap:anywhere]">{r.originalFilename}</p>
                <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
                  {[formatBytes(r.sizeBytes), dateTime(r.createdAt), r.name, r.email, r.phone].filter(Boolean).join(', ')}
                </p>
                {r.status === 'FAILED' && r.errorMessage && <p className="text-sm text-destructive">{r.errorMessage}</p>}
              </div>
              <span className={`chip ${status.chip}`}>{status.label}</span>
            </li>
          );
        })}
      </Section>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Section title="Resume checks" total={data.matchCount} shown={data.matches.length} empty="No resume checked against a job.">
          {data.matches.map((m) => (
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
          ))}
        </Section>

        <Section title="Job posts" total={data.jobCount} shown={data.jobs.length} empty="No job posts added.">
          {data.jobs.map((j) => (
            <li key={j.id} className="py-3">
              <p className="font-bold [overflow-wrap:anywhere]">{j.title}</p>
              <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
                {[j.company, j.location, formatDate(j.createdAt)].filter(Boolean).join(', ')}
              </p>
            </li>
          ))}
        </Section>
      </div>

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
