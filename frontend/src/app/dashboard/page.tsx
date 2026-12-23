'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/lib/authContext';
import { UsagePanel } from '@/components/UsagePanel';
import { ResumeUpload } from '@/components/ResumeUpload';
import { ResumeList } from '@/components/ResumeList';
import { PageHead } from '@/components/PageHead';
import { SessionCheck } from '@/components/ui/SessionCheck';

export default function DashboardPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuth();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace('/login?next=/dashboard');
    }
  }, [isLoading, isAuthenticated, router]);

  useEffect(() => {
    document.title = 'Dashboard | ResuMatch AI';
  }, []);

  if (isLoading || !isAuthenticated) {
    return <SessionCheck />;
  }

  const handleUploadSuccess = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['resumes'] }),
      queryClient.invalidateQueries({ queryKey: ['usage'] }),
    ]);
  };

  const handleDeleteSuccess = async () => {
    await queryClient.invalidateQueries({ queryKey: ['usage'] });
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-9 sm:px-6 sm:py-14" data-testid="dashboard-page">
      <PageHead title={`Welcome back, ${user?.username}`} art="resume">
        <p>Upload a resume, then compare it with a job.</p>
      </PageHead>

      <div className="relative grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="space-y-5">
          <section aria-label="Resume upload section">
            <ResumeUpload onUploadSuccess={handleUploadSuccess} />
          </section>
          <section aria-label="Uploaded resumes repository">
            <ResumeList onDeleteSuccess={handleDeleteSuccess} />
          </section>
        </div>
        <UsagePanel layout="stack" />
      </div>
    </div>
  );
}
