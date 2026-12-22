'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { apiClient, ResumeMatchHistoryItem, ApiProblemError } from '../lib/apiClient';
import { Button } from './ui/Button';
import { Notice } from './ui/Notice';
import { Skeleton } from './ui/Skeleton';

interface MatchHistoryListProps {
  resumeId: string;
  activeJobId?: string | null;
  onSelectMatch: (jobId: string) => void;
  onAddJobClick?: () => void;
  /** Bump after a new match finishes so the list reloads without a page refresh */
  refreshKey?: number;
}

export function MatchHistoryList({
  resumeId,
  activeJobId,
  onSelectMatch,
  onAddJobClick,
  refreshKey = 0,
}: MatchHistoryListProps) {
  const [matches, setMatches] = useState<ResumeMatchHistoryItem[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchMatches = useCallback(
    async (offset = 0, isLoadMore = false, quiet = false) => {
      // A quiet reload keeps the current list on screen instead of flashing the skeleton
      if (isLoadMore) setIsLoadingMore(true);
      else if (!quiet) setIsLoading(true);
      setError(null);

      try {
        const response = await apiClient.resumes.getMatches(resumeId, {
          limit: 10,
          offset,
        });

        if (isLoadMore) {
          setMatches((prev) => [...prev, ...response.matches]);
        } else {
          setMatches(response.matches);
        }
        setTotal(response.total);
      } catch (err: any) {
        if (err instanceof ApiProblemError) {
          setError(err.detail || 'Failed to load match history.');
        } else {
          setError(err?.message || 'Failed to load match history.');
        }
      } finally {
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    },
    [resumeId]
  );

  useEffect(() => {
    fetchMatches(0, false);
  }, [fetchMatches]);

  useEffect(() => {
    if (refreshKey > 0) fetchMatches(0, false, true);
  }, [refreshKey, fetchMatches]);

  if (isLoading) {
    return (
      <div className="panel panel-pad">
        <Skeleton className="h-6 w-44" />
        <div className="mt-5 space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="panel panel-pad">
        <Notice tone="error" role="alert" title="Error loading match history">
          {error}
        </Notice>
        <Button variant="secondary" size="sm" className="mt-3" onClick={() => fetchMatches(0, false)}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <section aria-labelledby="history-heading" className="panel panel-pad">
      <h2 id="history-heading" className="panel-title">
        Target Job Matches ({total})
      </h2>

      {matches.length === 0 ? (
        <div className="mt-2 text-muted-foreground">
          <p>No job descriptions have been matched against this resume yet.</p>
          <p className="mt-1 text-sm">Choose &ldquo;Resume + job description&rdquo; to run your first one.</p>
        </div>
      ) : (
        <>
          <ul className="mt-2 divide-y divide-border">
            {matches.map((item) => {
              const isActive = activeJobId === item.jobId;
              const formattedDate = new Date(item.createdAt).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              });
              const twoMode = item.item1Result?.twoMode;

              return (
                <li key={item.id} className="py-4 [overflow-wrap:anywhere]">
                  <p className="font-bold leading-snug">{item.job.title}</p>
                  <p className="text-sm text-muted-foreground">
                    <span>{item.job.company}</span>, <span>{formattedDate}</span>
                  </p>
                  {twoMode && (
                    <p data-testid="history-two-modes" className="mt-2 flex flex-wrap gap-1.5 text-sm font-medium">
                      <span className="rounded-md bg-strict px-2 py-0.5">Strict: {twoMode.strict}</span>
                      <span className="rounded-md bg-lenient px-2 py-0.5">Non-strict: {twoMode.non_strict}</span>
                    </p>
                  )}
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <p className="text-sm text-muted-foreground">
                      {item.matchScore === null ? (
                        <span>No match score</span>
                      ) : (
                        <>
                          {twoMode ? 'Older score' : 'Score'}{' '}
                          <span className="font-bold text-foreground">{`${item.matchScore}%`}</span>
                        </>
                      )}
                      {item.analysis?.llmStatus === 'SUCCESS' && <span className="block">AI Analyzed</span>}
                      {item.analysis?.llmStatus === 'UNAVAILABLE' && <span className="block">Score only</span>}
                    </p>
                    <Button
                      variant={isActive ? 'ghost' : 'secondary'}
                      size="sm"
                      className="shrink-0"
                      onClick={() => onSelectMatch(item.jobId)}
                      disabled={isActive}
                    >
                      {isActive ? 'Viewing' : 'View Results'}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
          {matches.length < total && (
            <Button
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => fetchMatches(matches.length, true)}
              disabled={isLoadingMore}
            >
              {isLoadingMore ? 'Loading more...' : `Load more (${total - matches.length} remaining)`}
            </Button>
          )}
        </>
      )}

      {onAddJobClick && (
        <Button variant="secondary" size="sm" className="mt-3 w-full" onClick={onAddJobClick}>
          Match a new job
        </Button>
      )}
    </section>
  );
}
