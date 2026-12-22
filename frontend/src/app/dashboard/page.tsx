'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/lib/authContext';
import { UsagePanel } from '@/components/UsagePanel';
import { ResumeUpload } from '@/components/ResumeUpload';
import { ResumeList } from '@/components/ResumeList';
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
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10" data-testid="dashboard-page">
      <h1 className="font-display text-3xl [overflow-wrap:anywhere] sm:text-[2.5rem]">{`Welcome back, ${user?.username}`}</h1>
      <p className="mt-2 text-muted-foreground">Upload a resume, then compare it with a job.</p>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-5 sm:mt-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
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
