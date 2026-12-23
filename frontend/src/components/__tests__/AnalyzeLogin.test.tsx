import React from 'react';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AnalyzePage from '../../app/analyze/page';
import { apiClient } from '@/lib/apiClient';

const replace = vi.fn();
const router = { replace, push: vi.fn() };
let query = '';
let auth = { user: null as { id: string; username: string } | null, isAuthenticated: false, isLoading: false };

vi.mock('next/navigation', () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(query),
}));
vi.mock('@/lib/authContext', () => ({ useAuth: () => auth }));

const open = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AnalyzePage />
    </QueryClientProvider>
  );

describe('Analyze page login check', () => {
  let list: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.restoreAllMocks();
    replace.mockReset();
    query = '';
    auth = { user: null, isAuthenticated: false, isLoading: false };
    list = vi.spyOn(apiClient.resumes, 'list').mockResolvedValue({ resumes: [] });
    vi.spyOn(apiClient.jobs, 'list').mockRejectedValue(new Error('not needed'));
    vi.spyOn(apiClient.usage, 'get').mockRejectedValue(new Error('not needed'));
  });

  it('sends a logged-out visitor to login and asks the server for nothing', () => {
    open();
    expect(replace).toHaveBeenCalledWith('/login?next=%2Fanalyze');
    expect(list).not.toHaveBeenCalled();
  });

  it('comes back to the same resume after login', () => {
    query = 'resumeId=abc-1';
    open();
    const next = new URLSearchParams(replace.mock.calls[0][0].split('?')[1]).get('next');
    expect(next).toBe('/analyze?resumeId=abc-1');
  });

  it('waits while the session is being checked', () => {
    auth = { ...auth, isLoading: true };
    open();
    expect(replace).not.toHaveBeenCalled();
    expect(list).not.toHaveBeenCalled();
  });

  it('opens for a logged-in user', async () => {
    auth = { user: { id: 'u1', username: 'person_a' }, isAuthenticated: true, isLoading: false };
    open();
    expect(await screen.findByRole('heading', { name: 'Analyze a resume' })).toBeTruthy();
    expect(replace).not.toHaveBeenCalled();
    expect(list).toHaveBeenCalled();
  });
});
