'use client';

import React, { useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, UserUsageResponse } from '@/lib/apiClient';
import type { AcceptedRewrites } from '@/lib/resumeExport';
import { BulletEditor } from '@/components/BulletEditor';
import { ResumeExport } from '@/components/ResumeExport';

interface RewriteWorkspaceProps {
  resumeId: string;
  /** A line to start with, for example one found by a resume check */
  initialBullet?: string;
}

const NONE: AcceptedRewrites = {};

/** Rewrite lines of one resume and download it. Chosen rewrites are shared by every page that shows this. */
export function RewriteWorkspace({ resumeId, initialBullet }: RewriteWorkspaceProps) {
  const queryClient = useQueryClient();
  const acceptedKey = ['accepted-rewrites', resumeId];

  const { data: detail } = useQuery({
    queryKey: ['resume-detail', resumeId],
    queryFn: () => apiClient.resumes.get(resumeId),
  });
  const { data: usage, refetch: refetchUsage } = useQuery<UserUsageResponse>({
    queryKey: ['usage'],
    queryFn: () => apiClient.usage.get(),
  });
  const { data: jobsList } = useQuery({
    queryKey: ['jobs-list'],
    queryFn: () => apiClient.jobs.list({ limit: 50 }),
  });
  // Kept in memory only, never sent or fetched, so moving between pages does not lose the choices
  const { data: accepted = NONE } = useQuery<AcceptedRewrites>({
    queryKey: acceptedKey,
    queryFn: () => NONE,
    enabled: false,
    gcTime: Infinity,
  });

  const bullets = useMemo(() => {
    const parsed = detail?.parsedResume;
    if (!parsed) return [];
    const jobs = parsed.experience as any[];
    if (Array.isArray(jobs)) {
      const found: string[] = jobs.flatMap((job: any) =>
        Array.isArray(job.bullets) ? job.bullets.filter((b: any) => typeof b === 'string' && b.trim().length > 0) : []
      );
      if (found.length > 0) return found;
    }
    return (parsed.rawText ?? '')
      .split('\n')
      .map((line: string) => line.trim().replace(/^[•\-\*]\s*/, ''))
      .filter((line: string) => line.length >= 20 && line.length <= 400);
  }, [detail]);

  return (
    <div className="space-y-5">
      <BulletEditor
        resumeId={resumeId}
        bullets={bullets}
        jobs={jobsList?.jobs ?? []}
        analysesMeter={usage?.meters?.analyses}
        onUsageChange={refetchUsage}
        initialBullet={initialBullet}
        acceptedRewrites={accepted}
        onAccept={(original, rewritten) =>
          queryClient.setQueryData<AcceptedRewrites>(acceptedKey, (prev) => ({ ...prev, [original]: rewritten }))
        }
      />
      <ResumeExport resumeId={resumeId} acceptedRewrites={accepted} />
    </div>
  );
}
