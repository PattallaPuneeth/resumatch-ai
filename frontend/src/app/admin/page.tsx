'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Ban, RotateCcw, Search, Trash2 } from 'lucide-react';
import { apiClient, type AdminShow, type AdminSort } from '@/lib/apiClient';
import { blockPerson, deletePerson, personLabel } from '@/components/admin/actions';
import { ConfirmDialog, type AdminAction } from '@/components/admin/ConfirmDialog';
import { JoinedChart } from '@/components/admin/JoinedChart';
import { PaperTile } from '@/components/admin/PaperTile';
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
const SHOWS: { value: AdminShow; label: string }[] = [
  { value: 'all', label: 'Everyone' },
  { value: 'with_resumes', label: 'Has resumes' },
  { value: 'no_resumes', label: 'No resumes' },
  { value: 'blocked', label: 'Blocked' },
];
const COLUMNS = 'md:grid md:grid-cols-[minmax(0,1fr)_7rem_7rem_5rem_4rem_4.5rem_6rem] md:items-center md:gap-4';
const ICON_BUTTON =
  'focus-ring flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary';

const count = (n: number) => n.toLocaleString('en-IN');

function Overview() {
  const { data, isError, refetch } = useQuery({ queryKey: ['admin', 'summary'], queryFn: () => apiClient.admin.summary() });
  if (isError && !data) {
    return (
      <p className="mt-6 text-white/80">
        Could not load the totals.{' '}
        <button type="button" onClick={() => refetch()} className="min-h-[44px] font-semibold text-white underline underline-offset-4">
          Try again
        </button>
      </p>
    );
  }
  if (!data) return <div className="mt-6 h-36" role="status"><span className="sr-only">Loading totals...</span></div>;
  const { totals } = data;
  return (
    <div className="mt-7 grid grid-cols-[minmax(0,1fr)] gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,1fr)_26rem]">
      <dl className="grid grid-cols-3 content-start gap-x-4 gap-y-5 sm:gap-x-8" data-testid="admin-totals">
        {(
          [
            ['Signed up', totals.people],
            ['Resumes', totals.resumes],
            ['Checks', totals.matches],
            ['Job posts', totals.jobs],
            ['Blocked', totals.blocked],
          ] as const
        ).map(([label, value]) => (
          <div key={label}>
            <dt className="text-white/80">{label}</dt>
            <dd className="hero-type text-3xl tabular-nums sm:text-4xl">{count(value)}</dd>
          </div>
        ))}
      </dl>
      <JoinedChart joined={data.joined} />
    </div>
  );
}

function AdminPageContent() {
  const router = useRouter();
  const params = useSearchParams();
  const search = params.get('q') ?? '';
  const sort = SORTS.find((s) => s.value === params.get('sort'))?.value ?? 'newest';
  const show = SHOWS.find((s) => s.value === params.get('show'))?.value ?? 'all';
  const page = Math.max(1, Math.floor(Number(params.get('page'))) || 1);
  const [typed, setTyped] = useState(search);
  const [action, setAction] = useState<AdminAction | null>(null);
  const [done, setDone] = useState('');

  useEffect(() => {
    document.title = 'Admin | ResuMatch AI';
  }, []);

  // The list position lives in the address, so Back from a person returns to the same place
  const go = (next: { q?: string; sort?: string; show?: string; page?: number }) => {
    const q = new URLSearchParams();
    const to = { q: search, sort, show, page: 1, ...next };
    if (to.q) q.set('q', to.q);
    if (to.show !== 'all') q.set('show', to.show);
    if (to.sort !== 'newest') q.set('sort', to.sort);
    if (to.page > 1) q.set('page', String(to.page));
    router.replace(q.size ? `/admin?${q}` : '/admin', { scroll: false });
  };

  const { data, isError, refetch, isPlaceholderData } = useQuery({
    queryKey: ['admin', 'users', search, sort, show, page],
    queryFn: () => apiClient.admin.users({ search, sort, show, offset: (page - 1) * PAGE_SIZE, limit: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });

  const from = data && data.users.length ? data.offset + 1 : 0;
  const to = data ? data.offset + data.users.length : 0;

  return (
    <div data-testid="admin-page">
      <div className="bg-deep text-white">
        <div className="mx-auto w-full max-w-6xl px-4 pb-24 pt-9 sm:px-6 sm:pt-12">
          <h1 className="font-display text-[2.6rem] sm:text-6xl">People</h1>
          <Overview />
        </div>
      </div>

      <div className="relative mx-auto -mt-14 w-full max-w-6xl space-y-4 px-4 pb-14 sm:px-6">
        {done && (
          <Notice tone="ok" role="status">
            {done}
          </Notice>
        )}

        <section className="sheet" aria-label="People">
          <div className="panel-pad space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row">
              <form
                role="search"
                onSubmit={(e) => {
                  e.preventDefault();
                  go({ q: typed.trim() });
                }}
                className="flex min-w-0 flex-1 gap-2"
              >
                <label htmlFor="admin-search" className="sr-only">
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
                  className="field min-w-0"
                />
                <Button type="submit" leftIcon={<Search className="h-[18px] w-[18px]" />}>
                  Search
                </Button>
              </form>
              <label htmlFor="admin-sort" className="sr-only">
                Order
              </label>
              <select id="admin-sort" value={sort} onChange={(e) => go({ sort: e.target.value })} className="field sm:!w-44">
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div role="group" aria-label="Show" className="flex flex-wrap gap-1.5">
              {SHOWS.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  aria-pressed={show === s.value}
                  onClick={() => go({ show: s.value })}
                  className={`focus-ring min-h-[44px] rounded-lg px-3.5 text-[0.9375rem] font-semibold transition-colors ${
                    show === s.value ? 'bg-deep text-white' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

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
              {search ? `No one matches “${search}”.` : show === 'all' ? 'No one has signed up yet.' : 'No one here.'}
            </p>
          ) : (
            <>
              <div className={`hidden border-t border-border bg-secondary/60 px-6 py-2 text-sm text-muted-foreground ${COLUMNS}`} aria-hidden="true">
                <span>Person</span>
                <span>Joined</span>
                <span>Last login</span>
                <span className="text-right">Resumes</span>
                <span className="text-right">Jobs</span>
                <span className="text-right">Checks</span>
              </div>
              <ul className={isPlaceholderData ? 'opacity-60 transition-opacity' : ''}>
                {data.users.map((u) => {
                  const label = personLabel(u);
                  return (
                    <li
                      key={u.id}
                      className={`relative border-t border-border px-4 py-3 transition-colors hover:bg-accent/60 sm:px-6 ${COLUMNS}`}
                    >
                      <div className="flex min-w-0 items-center gap-3 pr-24 md:pr-0">
                        <PaperTile label={label} />
                        <div className="min-w-0">
                          <p className="flex items-center gap-2">
                            {/* The link covers the whole row */}
                            <Link
                              href={`/admin/${u.id}${params.size ? `?${params}` : ''}`}
                              className="truncate font-bold after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary"
                            >
                              {label}
                            </Link>
                            {u.blocked && <span className="chip chip-missing shrink-0">Blocked</span>}
                          </p>
                          {u.name && <p className="truncate text-sm text-muted-foreground">{u.username ?? 'No username'}</p>}
                        </div>
                      </div>
                      <p className="mt-2 inline-block text-sm text-muted-foreground md:mt-0 md:block">
                        <span className="md:sr-only">Joined </span>
                        {formatDate(u.createdAt)}
                      </p>
                      <p className="ml-3 inline-block text-sm text-muted-foreground md:ml-0 md:block">
                        <span className="md:sr-only">Last login </span>
                        {u.lastLoginAt ? formatDate(u.lastLoginAt) : 'not known'}
                      </p>
                      <div className="mt-1 flex gap-4 md:contents">
                        {(
                          [
                            ['resumes', u.resumes],
                            ['jobs', u.jobs],
                            ['checks', u.matches],
                          ] as const
                        ).map(([name, value]) => (
                          <p key={name} className={`tabular-nums md:text-right ${value ? '' : 'text-muted-foreground'}`}>
                            <span className={value ? 'font-bold' : ''}>{count(value)}</span>
                            <span className="text-sm text-muted-foreground md:sr-only"> {name}</span>
                          </p>
                        ))}
                      </div>
                      <div className="absolute right-2 top-2.5 z-10 flex justify-end md:static">
                        <button
                          type="button"
                          onClick={() => setAction(blockPerson(u, !u.blocked))}
                          aria-label={`${u.blocked ? 'Unblock' : 'Block'} ${label}`}
                          title={u.blocked ? 'Unblock' : 'Block'}
                          className={`${ICON_BUTTON} hover:text-foreground`}
                        >
                          {u.blocked ? <RotateCcw className="h-[18px] w-[18px]" aria-hidden="true" /> : <Ban className="h-[18px] w-[18px]" aria-hidden="true" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => setAction(deletePerson(u))}
                          aria-label={`Delete ${label}`}
                          title="Delete"
                          className={`${ICON_BUTTON} hover:text-destructive`}
                        >
                          <Trash2 className="h-[18px] w-[18px]" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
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
      <ConfirmDialog action={action} onClose={() => setAction(null)} onDone={setDone} />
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
