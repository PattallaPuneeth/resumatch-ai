'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { apiClient, type AdminSort } from '@/lib/apiClient';
import { PageHead } from '@/components/PageHead';
import { RequireAdmin } from '@/components/RequireAdmin';
import { formatDate } from '@/components/UsagePanel';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Skeleton } from '@/components/ui/Skeleton';

const PAGE_SIZE = 25;
const SORTS: { value: AdminSort; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'most_resumes', label: 'Most resumes' },
];
const COLUMNS = 'md:grid md:grid-cols-[minmax(0,1fr)_7rem_7rem_5rem_4rem_4.5rem_1.25rem] md:items-center md:gap-4';

const count = (n: number) => n.toLocaleString('en-IN');

function AdminPageContent() {
  const router = useRouter();
  const params = useSearchParams();
  const search = params.get('q') ?? '';
  const sort = SORTS.find((s) => s.value === params.get('sort'))?.value ?? 'newest';
  const page = Math.max(1, Math.floor(Number(params.get('page'))) || 1);
  const [typed, setTyped] = useState(search);

  useEffect(() => {
    document.title = 'Admin | ResuMatch AI';
  }, []);

  // The list position lives in the address, so Back from a person returns to the same place
  const go = (next: { q?: string; sort?: string; page?: number }) => {
    const q = new URLSearchParams();
    const to = { q: search, sort, page: 1, ...next };
    if (to.q) q.set('q', to.q);
    if (to.sort !== 'newest') q.set('sort', to.sort);
    if (to.page > 1) q.set('page', String(to.page));
    router.replace(q.size ? `/admin?${q}` : '/admin', { scroll: false });
  };

  const { data, isError, refetch, isPlaceholderData } = useQuery({
    queryKey: ['admin', 'users', search, sort, page],
    queryFn: () => apiClient.admin.users({ search, sort, offset: (page - 1) * PAGE_SIZE, limit: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });

  const from = data && data.users.length ? data.offset + 1 : 0;
  const to = data ? data.offset + data.users.length : 0;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-9 sm:px-6 sm:py-14" data-testid="admin-page">
      <PageHead title="Admin" art="private">
        <p>Everyone who uses the site, and what they have uploaded.</p>
      </PageHead>

      <div className="relative space-y-5">
        {data && (
          <dl className="panel panel-pad flex flex-wrap gap-x-10 gap-y-4" data-testid="admin-totals">
            {(
              [
                ['People', data.totals.people],
                ['Joined this week', data.totals.newThisWeek],
                ['Resumes', data.totals.resumes],
                ['Job posts', data.totals.jobs],
                ['Resume checks', data.totals.matches],
              ] as const
            ).map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="hero-type text-3xl tabular-nums">{count(value)}</dd>
              </div>
            ))}
          </dl>
        )}

        <section className="panel" aria-label="People">
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              go({ q: typed.trim() });
            }}
            className="panel-pad flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="min-w-0 flex-1">
              <label htmlFor="admin-search" className="field-label">
                Find a person
              </label>
              <input
                id="admin-search"
                type="search"
                enterKeyHint="search"
                autoCapitalize="none"
                maxLength={100}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder="Username or name on the resume"
                className="field"
              />
            </div>
            <Button type="submit" variant="secondary">
              Search
            </Button>
            <div className="sm:w-48">
              <label htmlFor="admin-sort" className="field-label">
                Order
              </label>
              <select id="admin-sort" value={sort} onChange={(e) => go({ sort: e.target.value })} className="field">
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </form>

          {isError ? (
            <div className="px-4 pb-5 sm:px-6">
              <Notice tone="error" role="alert" title="Could not load the list">
                <Button variant="secondary" size="sm" className="mt-2" onClick={() => refetch()}>
                  Try again
                </Button>
              </Notice>
            </div>
          ) : !data ? (
            <div className="space-y-3 px-4 pb-5 sm:px-6" role="status">
              <span className="sr-only">Loading people...</span>
              {[1, 2, 3, 4].map((n) => (
                <Skeleton key={n} className="h-14 w-full" />
              ))}
            </div>
          ) : data.users.length === 0 ? (
            <p className="px-4 pb-6 text-muted-foreground sm:px-6" data-testid="admin-empty">
              {search ? `No one matches “${search}”.` : 'No one has signed up yet.'}
            </p>
          ) : (
            <>
              <div className={`hidden border-t border-border px-6 py-2.5 text-sm text-muted-foreground ${COLUMNS}`} aria-hidden="true">
                <span>Person</span>
                <span>Joined</span>
                <span>Last login</span>
                <span className="text-right">Resumes</span>
                <span className="text-right">Jobs</span>
                <span className="text-right">Checks</span>
              </div>
              <ul className={isPlaceholderData ? 'opacity-60 transition-opacity' : ''}>
                {data.users.map((u) => (
                  <li key={u.id} className="border-t border-border">
                    <Link
                      href={`/admin/${u.id}${params.size ? `?${params}` : ''}`}
                      className={`focus-ring relative block px-4 py-3.5 pr-12 transition-colors hover:bg-secondary/60 sm:px-6 ${COLUMNS}`}
                    >
                      <span className="block min-w-0">
                        <span className="block truncate font-bold">{u.name ?? u.username ?? 'No name'}</span>
                        {u.name && <span className="block truncate text-sm text-muted-foreground">{u.username ?? 'No username'}</span>}
                      </span>
                      <span className="mt-1 block text-sm text-muted-foreground md:mt-0">
                        <span className="md:sr-only">Joined </span>
                        {formatDate(u.createdAt)}
                      </span>
                      <span className="block text-sm text-muted-foreground">
                        <span className="md:sr-only">Last login </span>
                        {u.lastLoginAt ? formatDate(u.lastLoginAt) : 'not known'}
                      </span>
                      {(
                        [
                          ['resumes', u.resumes],
                          ['jobs', u.jobs],
                          ['checks', u.matches],
                        ] as const
                      ).map(([label, value]) => (
                        <span key={label} className="mr-4 mt-1.5 inline-block tabular-nums md:mr-0 md:mt-0 md:block md:text-right">
                          <strong>{count(value)}</strong>
                          <span className="text-sm text-muted-foreground md:sr-only"> {label}</span>
                        </span>
                      ))}
                      <ChevronRight
                        className="absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground md:static md:translate-y-0"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}

          {data && (data.matching > PAGE_SIZE || page > 1) && (
            <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-4 sm:px-6">
              <p className="text-sm text-muted-foreground" role="status">
                Showing {count(from)} to {count(to)} of {count(data.matching)}
              </p>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => go({ page: page - 1 })}>
                  Previous
                </Button>
                <Button variant="secondary" size="sm" disabled={to >= data.matching} onClick={() => go({ page: page + 1 })}>
                  Next
                </Button>
              </div>
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}

export default function AdminPage() {
  return (
    <RequireAdmin path="/admin">
      <AdminPageContent />
    </RequireAdmin>
  );
}
