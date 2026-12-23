import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdminPage from '../../app/admin/page';
import AdminPersonPage from '../../app/admin/[id]/page';
import { AdminGate, SiteFooter } from '../AdminGate';
import { Navbar } from '../Navbar';
import { apiClient } from '@/lib/apiClient';

const replace = vi.fn();
const router = { replace, push: vi.fn() };
let query = '';
let path = '/admin';
let auth: { user: { username: string; role?: string } | null; isAuthenticated: boolean; isLoading: boolean };

vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => path,
  useParams: () => ({ id: 'u1' }),
  useSearchParams: () => new URLSearchParams(query),
}));
vi.mock('@/lib/authContext', () => ({ useAuth: () => auth }));

const row = {
  id: 'u1', username: 'person_a', name: 'Person A', createdAt: '2026-12-20T00:00:00Z', blocked: false, lastLoginAt: null,
  resumes: 3, jobs: 2, matches: 5, storageBytes: 2048,
};
const summary = { totals: { people: 60, blocked: 4, resumes: 90, jobs: 40, matches: 70 }, joined: [{ date: '2026-12-22', people: 0 }, { date: '2026-12-23', people: 7 }] };
const list = { matching: 60, offset: 0, limit: 25, users: [row] };
const person = {
  ...row, email: null, sharePersonalInfoWithAi: false, checksThisMonth: 5, checksLimit: null, planKey: 'unlimited', plans: [{ key: 'demo', name: 'Demo' }, { key: 'unlimited', name: 'Unlimited' }], blockedAt: null, openSessions: 1,
  resumes: [{ id: 'r1', originalFilename: 'java.pdf', sizeBytes: 2048, status: 'PARSED', errorMessage: null, createdAt: row.createdAt, name: 'Person A', email: 'a@example.com', phone: '9000000000' }],
  jobCount: 1, jobs: [{ id: 'j1', title: 'Java Developer', company: 'Company A', location: 'Pune', createdAt: row.createdAt }],
  matchCount: 1, matches: [{ id: 'm1', score: 71.6, createdAt: row.createdAt, resume: 'java.pdf', job: 'Java Developer', company: 'Company A' }],
  activity: [{ id: 'a1', event: 'LOGIN_SUCCESS', createdAt: '2026-12-20T10:00:00Z' }],
};

const open = (page: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{page}</QueryClientProvider>);

describe('Admin page', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    replace.mockReset();
    query = '';
    path = '/admin';
    auth = { user: { username: 'admin', role: 'ADMIN' }, isAuthenticated: true, isLoading: false };
    vi.spyOn(apiClient.admin, 'summary').mockResolvedValue(summary);
    vi.spyOn(apiClient.admin, 'users').mockResolvedValue(list);
    vi.spyOn(apiClient.admin, 'user').mockResolvedValue(person);
  });

  it('sends logged-out visitors to log in and loads nothing', () => {
    auth = { user: null, isAuthenticated: false, isLoading: false };
    open(<AdminPage />);
    expect(replace).toHaveBeenCalledWith('/login?next=%2Fadmin');
    expect(apiClient.admin.users).not.toHaveBeenCalled();
  });

  it('turns normal users away and loads nothing', () => {
    auth = { user: { username: 'person_a', role: 'CANDIDATE' }, isAuthenticated: true, isLoading: false };
    open(<AdminPage />);
    expect(screen.getByText('Only the admin can open this page')).toBeTruthy();
    expect(apiClient.admin.users).not.toHaveBeenCalled();
  });

  it('lists people with counts, and searches and turns pages through the address', async () => {
    query = 'sort=most_resumes';
    open(<AdminPage />);
    const link = await screen.findByRole('link', { name: /Person A/ });
    expect(link.getAttribute('href')).toBe('/admin/u1?sort=most_resumes');
    expect(link.closest('li')?.textContent).toContain('3 resumes');
    expect(apiClient.admin.users).toHaveBeenCalledWith({ search: '', sort: 'most_resumes', show: 'all', offset: 0, limit: 25 });

    fireEvent.change(screen.getByLabelText('Find a person'), { target: { value: ' person ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(replace).toHaveBeenLastCalledWith('/admin?q=person&sort=most_resumes', { scroll: false });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(replace).toHaveBeenLastCalledWith('/admin?sort=most_resumes&page=2', { scroll: false });
  });

  it('shows one person in full', async () => {
    query = 'page=2';
    open(<AdminPersonPage />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Person A' })).toBeTruthy();
    for (const text of ['a@example.com', '9000000000', 'java.pdf', '72', 'Logged in']) expect(screen.getByText(text)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Everyone' }).getAttribute('href')).toBe('/admin?page=2');
  });

  it('filters by blocked people', async () => {
    open(<AdminPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Blocked' }));
    expect(replace).toHaveBeenLastCalledWith('/admin?show=blocked', { scroll: false });
  });

  it('deletes an account only after the username is typed', async () => {
    const del = vi.spyOn(apiClient.admin, 'deleteUser').mockResolvedValue({});
    open(<AdminPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Person A' }));
    const confirm = screen.getByRole('button', { name: 'Delete account' }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/to confirm/), { target: { value: 'person_a' } });
    fireEvent.click(confirm);
    expect(await screen.findByText('The account of Person A was deleted.')).toBeTruthy();
    expect(del).toHaveBeenCalledWith('u1');
    await waitFor(() => expect(apiClient.admin.users).toHaveBeenCalledTimes(2));
  });

  it('blocks, changes the plan and deletes a resume from the person page', async () => {
    const block = vi.spyOn(apiClient.admin, 'setBlocked').mockResolvedValue({});
    const plan = vi.spyOn(apiClient.admin, 'setPlan').mockResolvedValue({});
    const resume = vi.spyOn(apiClient.admin, 'deleteResume').mockRejectedValue(new Error('down'));
    open(<AdminPersonPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Block' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Block' }).at(-1)!);
    expect(await screen.findByText('Person A is blocked.')).toBeTruthy();
    expect(block).toHaveBeenCalledWith('u1', true);

    fireEvent.change(screen.getByLabelText('Plan'), { target: { value: 'demo' } });
    await waitFor(() => expect(plan).toHaveBeenCalledWith('u1', 'demo'));

    // A failed delete says so and keeps the dialog open
    fireEvent.click(screen.getByRole('button', { name: 'Delete java.pdf' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete resume' }));
    expect(await screen.findByText(/This did not work/)).toBeTruthy();
    expect(resume).toHaveBeenCalledWith('u1', 'r1');
  });

  it('gives the admin no user menu, user pages or footer, and leaves normal users alone', () => {
    path = '/dashboard';
    const all = (
      <>
        <Navbar />
        <AdminGate>
          <p>my resumes</p>
        </AdminGate>
        <SiteFooter />
      </>
    );
    const { unmount } = open(all);
    expect(replace).toHaveBeenCalledWith('/admin');
    expect(screen.queryByText('my resumes')).toBeNull();
    for (const name of ['Dashboard', 'Analyze', 'Improve', 'Account']) expect(screen.queryByRole('link', { name })).toBeNull();
    expect(screen.getByRole('button', { name: 'Log out' })).toBeTruthy();
    expect(screen.queryByRole('contentinfo')).toBeNull();
    unmount();

    auth = { user: { username: 'person_a', role: 'CANDIDATE' }, isAuthenticated: true, isLoading: false };
    open(all);
    expect(screen.getByText('my resumes')).toBeTruthy();
    expect(screen.getAllByRole('link', { name: 'Dashboard' }).length).toBeGreaterThan(0);
    expect(screen.queryByText('Admin')).toBeNull();
  });
});
