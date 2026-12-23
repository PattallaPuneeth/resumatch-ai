import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ImprovePage from '../../app/improve/page';
import { apiClient } from '@/lib/apiClient';

const replace = vi.fn();
const router = { replace, push: vi.fn() };
let query = '';
let auth = { isAuthenticated: true, isLoading: false };

vi.mock('next/navigation', () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(query),
}));
vi.mock('@/lib/authContext', () => ({ useAuth: () => auth }));

const resume = (id: string, status = 'PARSED') => ({ id, originalFilename: `${id}.pdf`, status, sizeBytes: 1, createdAt: '2026-12-20T00:00:00Z' });
const LINE: Record<string, string> = { a: 'Built billing services in Java', b: 'Responsible for testing the app' };

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const open = (qc = client()) => render(<QueryClientProvider client={qc}><ImprovePage /></QueryClientProvider>);

describe('Improve Resume page', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    replace.mockReset();
    query = '';
    auth = { isAuthenticated: true, isLoading: false };
    vi.spyOn(apiClient.resumes, 'list').mockResolvedValue({ resumes: [resume('a'), resume('b'), resume('c', 'PROCESSING')] } as never);
    vi.spyOn(apiClient.resumes, 'get').mockImplementation(
      async (id: string) => ({ parsedResume: { rawText: '', skills: [], education: [], experience: [{ bullets: [LINE[id]] }] } }) as never
    );
    vi.spyOn(apiClient.jobs, 'list').mockResolvedValue({ jobs: [] } as never);
    vi.spyOn(apiClient.usage, 'get').mockRejectedValue(new Error('not needed'));
  });

  it('opens the resume named in the link, and switches to another', async () => {
    query = 'resumeId=b';
    open();
    expect(await screen.findByRole('option', { name: LINE.b })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Resume'), { target: { value: 'a' } });
    expect(await screen.findByRole('option', { name: LINE.a })).toBeTruthy();
    expect(screen.queryByRole('option', { name: LINE.b })).toBeNull();
  });

  it('falls back to a ready resume when the link names one that is not ready', async () => {
    query = 'resumeId=c';
    open();
    expect(((await screen.findByLabelText('Resume')) as HTMLSelectElement).value).toBe('a');
  });

  it('keeps a chosen rewrite after leaving the page and coming back', async () => {
    vi.spyOn(apiClient.rewriter, 'rewriteBullet').mockResolvedValue({ originalBullet: LINE.a, options: [{ text: 'Built billing services using Java', evidenceSpans: [] }] } as never);
    const qc = client();
    const first = open(qc);
    await screen.findByRole('option', { name: LINE.a });
    fireEvent.click(screen.getByRole('button', { name: /Rewrite Bullet/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Use in exported resume' }));
    expect(await screen.findByText(/1 improved bullet will be included/)).toBeTruthy();
    first.unmount();
    open(qc);
    expect(await screen.findByText(/1 improved bullet will be included/)).toBeTruthy();
  });

  it('points to the dashboard when there is no resume', async () => {
    vi.spyOn(apiClient.resumes, 'list').mockResolvedValue({ resumes: [] });
    open();
    expect(await screen.findByText('No resumes uploaded yet')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Rewrite Bullet/ })).toBeNull();
  });

  it('sends a logged-out visitor to login and back to the same resume', async () => {
    auth = { isAuthenticated: false, isLoading: false };
    query = 'resumeId=b';
    open();
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/login?next=%2Fimprove%3FresumeId%3Db'));
    expect(apiClient.resumes.list).not.toHaveBeenCalled();
  });
});
