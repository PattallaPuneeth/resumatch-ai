'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { apiClient, ResumeSummary } from '@/lib/apiClient';
import { PageHead } from '@/components/PageHead';
import { RequireLogin } from '@/components/RequireLogin';
import { RewriteWorkspace } from '@/components/RewriteWorkspace';
import { UsagePanel } from '@/components/UsagePanel';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Skeleton } from '@/components/ui/Skeleton';
import { buttonClass } from '@/components/ui/buttonClass';
import ImproveLoading from './loading';

function ImprovePageContent() {
  const asked = useSearchParams().get('resumeId');
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Improve Resume | ResuMatch AI';
  }, []);

  const { data, isLoading, isError, refetch } = useQuery<{ resumes: ResumeSummary[] }>({
    queryKey: ['resumes'],
    queryFn: () => apiClient.resumes.list(),
  });

  const resumes = data?.resumes ?? [];
  const ready = resumes.filter((r) => r.status === 'PARSED');
  const current = ready.find((r) => r.id === (picked ?? asked)) ?? ready[0];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-9 sm:px-6 sm:py-14" data-testid="improve-page">
      <PageHead title="Improve Resume" art="resume">
        <p>Make weak lines stronger, then download your resume.</p>
      </PageHead>

      <div className="relative grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-5">
          <section className="panel panel-pad" aria-label="Pick a resume">
            {isLoading ? (
              <Skeleton className="h-20 w-full" />
            ) : isError && !data ? (
              <Notice tone="error" role="alert" title="Could not load your resumes">
                <Button variant="secondary" size="sm" className="mt-2" onClick={() => refetch()}>
                  Try again
                </Button>
              </Notice>
            ) : current ? (
              <>
                <label htmlFor="improve-resume" className="field-label">
                  Resume
                </label>
                <select
                  id="improve-resume"
                  value={current.id}
                  onChange={(e) => setPicked(e.target.value)}
                  className="field font-medium"
                >
                  {resumes.map((r) => (
                    <option key={r.id} value={r.id} disabled={r.status !== 'PARSED'}>
                      {r.originalFilename}
                      {r.status !== 'PARSED' ? ' (not ready)' : ''}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <div data-testid="improve-empty">
                <h2 className="panel-title">{resumes.length ? 'No resume is ready yet' : 'No resumes uploaded yet'}</h2>
                <p className="mt-1 text-muted-foreground">
                  {resumes.length
                    ? 'We can improve a resume once it has been read. Check its status on the dashboard.'
                    : 'Upload a resume first, then come back here to improve it.'}
                </p>
                <Link href="/dashboard" className={buttonClass('primary', 'md', 'mt-4')}>
                  Go to Dashboard
                </Link>
              </div>
            )}
          </section>

          {/* The key clears the last rewrite when another resume is picked */}
          {current && <RewriteWorkspace key={current.id} resumeId={current.id} />}
        </div>
        <UsagePanel layout="stack" />
      </div>
    </div>
  );
}

export default function ImprovePage() {
  return (
    <Suspense fallback={<ImproveLoading />}>
      <RequireLogin path="/improve" fallback={<ImproveLoading />}>
        <ImprovePageContent />
      </RequireLogin>
    </Suspense>
  );
}
