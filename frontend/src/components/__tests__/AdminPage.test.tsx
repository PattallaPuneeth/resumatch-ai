import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdminPage from '../../app/admin/page';
import AdminPersonPage from '../../app/admin/[id]/page';
import { Navbar } from '../Navbar';
import { apiClient } from '@/lib/apiClient';

const replace = vi.fn();
const router = { replace, push: vi.fn() };
let query = '';
let auth: { user: { username: string; role?: string } | null; isAuthenticated: boolean; isLoading: boolean };

vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => '/admin',
  useParams: () => ({ id: 'u1' }),
  useSearchParams: () => new URLSearchParams(query),
}));
vi.mock('@/lib/authContext', () => ({ useAuth: () => auth }));

const row = {
  id: 'u1', username: 'person_a', name: 'Person A', createdAt: '2026-12-20T00:00:00Z', lastLoginAt: null,
  resumes: 3, jobs: 2, matches: 5, storageBytes: 2048,
};
const list = { totals: { people: 60, newThisWeek: 4, resumes: 90, jobs: 40, matches: 70 }, matching: 60, offset: 0, limit: 25, users: [row] };
const person = {
  ...row, email: null, sharePersonalInfoWithAi: false, checksThisMonth: 5, checksLimit: null, planName: 'Unlimited',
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
    auth = { user: { username: 'admin', role: 'ADMIN' }, isAuthenticated: true, isLoading: false };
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
    expect(link.textContent).toContain('3 resumes');
    expect(apiClient.admin.users).toHaveBeenCalledWith({ search: '', sort: 'most_resumes', offset: 0, limit: 25 });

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

  it('shows the Admin link in the menu only to the admin', async () => {
    const { unmount } = open(<Navbar />);
    await waitFor(() => expect(screen.getAllByRole('link', { name: 'Admin' }).length).toBeGreaterThan(0));
    unmount();
    auth = { user: { username: 'person_a', role: 'CANDIDATE' }, isAuthenticated: true, isLoading: false };
    open(<Navbar />);
    expect(screen.queryByRole('link', { name: 'Admin' })).toBeNull();
  });
});
