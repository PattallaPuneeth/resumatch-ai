'use client';

import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ResumeSummary } from '@/lib/apiClient';
import Link from 'next/link';
import { ArrowRight, Wand2, RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/buttonClass';
import { Modal } from '@/components/ui/Modal';
import { Notice } from '@/components/ui/Notice';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatBytes, formatDate } from '@/components/UsagePanel';
import { useEventStream } from '@/hooks/useEventStream';

interface ResumeListProps {
  onDeleteSuccess?: () => void;
  className?: string;
}

export function ResumeList({ onDeleteSuccess, className }: ResumeListProps) {
  const queryClient = useQueryClient();
  const { isConnected: isSseConnected } = useEventStream();
  const [deleteCandidate, setDeleteCandidate] = useState<ResumeSummary | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [pollInterval, setPollInterval] = useState<number | false>(false);

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery<{ resumes: ResumeSummary[] }>({
    queryKey: ['resumes'],
    queryFn: () => apiClient.resumes.list(),
    refetchInterval: pollInterval,
    refetchOnWindowFocus: true,
  });

  const resumes = React.useMemo(() => data?.resumes || [], [data?.resumes]);

  // Determine if any resume is still processing and adjust bounded backoff polling
  useEffect(() => {
    // Anything not finished (uploaded, extracting, OCR, ...) is still being worked on
    const hasActiveJobs = resumes.some((r) => r.status !== 'PARSED' && r.status !== 'FAILED');

    if (hasActiveJobs && !isSseConnected) {
      setPollInterval((prev) => {
        if (!prev) return 2000;
        return Math.min(prev * 1.5, 10000);
      });
    } else {
      setPollInterval(false);
    }
  }, [resumes, isSseConnected]);

  const handleDelete = async () => {
    if (!deleteCandidate) return;

    setIsDeleting(true);
    setDeleteError(null);

    try {
      await apiClient.resumes.delete(deleteCandidate.id);
      setDeleteCandidate(null);
      await queryClient.invalidateQueries({ queryKey: ['resumes'] });
      await queryClient.invalidateQueries({ queryKey: ['usage'] });

      if (onDeleteSuccess) {
        onDeleteSuccess();
      }
    } catch (err: unknown) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to delete resume');
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <div className={`panel panel-pad ${className || ''}`} data-testid="resumes-loading">
        <Skeleton className="h-6 w-36" />
        <div className="mt-6 space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className={`panel panel-pad ${className || ''}`} data-testid="resumes-error">
        <Notice tone="error" role="alert" title="Failed to load resumes">
          {error instanceof Error ? error.message : 'Please check your connection and retry.'}
        </Notice>
        <Button variant="secondary" size="sm" className="mt-3" onClick={() => refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className={`panel panel-pad ${className || ''}`} data-testid="resume-list">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="panel-title">Your Resumes</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {resumes.length === 1 ? '1 resume uploaded' : `${resumes.length} resumes uploaded`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          aria-label="Refresh resumes list"
          className="focus-ring -mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
        >
          <RefreshCw className={`h-[18px] w-[18px] ${isFetching ? 'animate-spin' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {resumes.length === 0 ? (
        <div className="mt-4 border-t border-border py-8" data-testid="resumes-empty">
          <h3 className="text-lg font-bold">No resumes uploaded yet</h3>
          <p className="mt-1 max-w-md text-muted-foreground">
            Add your first one above. Once it is read, you can check it on its own or compare it with a job post.
          </p>
        </div>
      ) : (
        <ul className="mt-3 divide-y divide-border">
          {resumes.map((resume) => (
            <li
              key={resume.id}
              data-testid={`resume-row-${resume.id}`}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5 last:pb-0"
            >
              <div className="min-w-0 flex-1 basis-52">
                <p className="truncate font-bold" title={resume.originalFilename}>
                  {resume.originalFilename}
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {formatBytes(resume.sizeBytes)}, {formatDate(resume.createdAt)}
                </p>
              </div>
              <StatusBadge status={resume.status} />
              <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
                {resume.status === 'PARSED' && (
                  <>
                    <Link
                      href={`/analyze?resumeId=${resume.id}`}
                      data-testid={`analyze-resume-link-${resume.id}`}
                      aria-label={`Analyze ${resume.originalFilename}`}
                      className={buttonClass('secondary', 'sm')}
                    >
                      Analyze
                      <ArrowRight className="h-4 w-4 max-[379px]:hidden" aria-hidden="true" />
                    </Link>
                    <Link
                      href={`/improve?resumeId=${resume.id}`}
                      data-testid={`improve-resume-link-${resume.id}`}
                      aria-label={`Improve Resume: ${resume.originalFilename}`}
                      className={buttonClass('secondary', 'sm')}
                    >
                      Improve Resume
                      <Wand2 className="h-4 w-4 max-[379px]:hidden" aria-hidden="true" />
                    </Link>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setDeleteCandidate(resume)}
                  aria-label={`Delete resume ${resume.originalFilename}`}
                  data-testid={`delete-resume-${resume.id}`}
                  className="focus-ring -mr-2 flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive-soft hover:text-destructive"
                >
                  <Trash2 className="h-[18px] w-[18px]" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal
        isOpen={!!deleteCandidate}
        onClose={() => {
          if (isDeleting) return;
          setDeleteCandidate(null);
          setDeleteError(null);
        }}
        title="Delete Resume?"
        description={
          <>
            This permanently deletes{' '}
            <span className="font-semibold text-foreground">{deleteCandidate?.originalFilename}</span>, the text read from
            it, and its stored file. This action cannot be undone.
          </>
        }
      >
        {deleteError && (
          <Notice tone="error" role="alert" className="mb-4">
            {deleteError}
          </Notice>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={() => setDeleteCandidate(null)} disabled={isDeleting}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={handleDelete}
            isLoading={isDeleting}
            loadingText="Deleting..."
            data-testid="confirm-delete-button"
          >
            Delete Resume
          </Button>
        </div>
      </Modal>
    </div>
  );
}

function StatusBadge({ status }: { status: ResumeSummary['status'] }) {
  switch (status) {
    case 'UPLOAD_PENDING':
      return (
        <span data-testid="badge-uploading" className="chip chip-plain">
          <span className="pulse-dot h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
          Uploading
        </span>
      );
    case 'UPLOADED':
    case 'EXTRACTING':
    case 'NEEDS_OCR':
    case 'OCR_PROCESSING':
    case 'PROCESSING':
      return (
        <span data-testid="badge-processing" className="chip chip-warn">
          <span className="pulse-dot h-2 w-2 rounded-full bg-highlight-strong" aria-hidden="true" />
          Processing
        </span>
      );
    case 'PARSED':
      return (
        <span data-testid="badge-parsed" className="chip chip-shown">
          Parsed
        </span>
      );
    case 'FAILED':
      return (
        <span data-testid="badge-failed" className="chip bg-destructive-soft text-destructive">
          Failed
        </span>
      );
    default:
      return <span className="chip chip-plain">{status}</span>;
  }
}
