'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient, UserUsageResponse, MeterName, MeterUsageState } from '@/lib/apiClient';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Skeleton } from '@/components/ui/Skeleton';

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const val = parseFloat((bytes / Math.pow(k, i)).toFixed(1));
  return `${val} ${sizes[i]}`;
}

export function formatDate(isoString: string | null): string {
  if (!isoString) return 'Never';
  try {
    const d = new Date(isoString);
    return d.toLocaleDateString('en-IN', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return isoString;
  }
}

const METERS: Array<{ key: MeterName; label: string; description: string }> = [
  { key: 'analyses', label: 'Analyses & Rewrites', description: 'Resume checks, job matches and bullet rewrites' },
  { key: 'job_suggestions', label: 'Job Suggestions', description: 'Searches for jobs that suit a resume' },
  { key: 'resume_storage_bytes', label: 'Resume Storage', description: 'Space used by your uploaded files' },
];

const ALERTS = {
  100: {
    tone: 'error',
    title: '100% Limit Reached',
    text: 'This quota has reached its limit. Further requests will be blocked until reset.',
  },
  90: { tone: 'warn', title: '90% Quota Warning', text: 'You have used 90% or more of your allocation. Approaching limit.' },
  70: { tone: 'warn', title: '70% Quota Notice', text: 'You have crossed 70% of your usage limit for this period.' },
  50: { tone: 'info', title: '50% Quota Update', text: 'You have utilized half of your current allocation.' },
} as const;

interface UsagePanelProps {
  /** "stack" lists the meters one under another, for a narrow side column */
  layout?: 'row' | 'stack';
  className?: string;
}

export function UsagePanel({ layout = 'row', className = '' }: UsagePanelProps) {
  const {
    data: usage,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery<UserUsageResponse>({
    queryKey: ['usage'],
    queryFn: () => apiClient.usage.get(),
    refetchOnWindowFocus: true,
  });

  const columns = layout === 'row' ? 'grid gap-x-8 gap-y-6 md:grid-cols-3' : 'grid gap-6 sm:grid-cols-3 sm:gap-x-8 lg:grid-cols-1';

  if (isLoading) {
    return (
      <div className={`panel panel-pad ${className}`} data-testid="usage-loading">
        <Skeleton className="h-6 w-36" />
        <div className={`mt-6 ${columns}`}>
          {[1, 2, 3].map((i) => (
            <div key={i} className="space-y-3">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-2 w-full" />
              <Skeleton className="h-4 w-24" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className={`panel panel-pad ${className}`} data-testid="usage-error">
        <Notice tone="error" role="alert" title="Failed to load usage data">
          {error instanceof Error ? error.message : 'Please check your connection.'}
        </Notice>
        <Button variant="secondary" size="sm" className="mt-3" onClick={() => refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  if (!usage) {
    return null;
  }

  return (
    <section aria-label="Usage" className={`panel panel-pad ${className}`} data-testid="usage-panel">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="panel-title">Usage & Quotas</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">{usage.planName || usage.plan}</span>. Resets{' '}
            {formatDate(usage.resetAt)}.
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          aria-label="Refresh usage data"
          className="focus-ring -mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
        >
          <RefreshCw className={`h-[18px] w-[18px] ${isFetching ? 'animate-spin' : ''}`} aria-hidden="true" />
        </button>
      </div>

      <div className={`mt-5 ${columns}`}>
        {METERS.map(({ key, label, description }) => {
          const state: MeterUsageState | undefined = usage.meters[key];
          if (!state) return null;

          const show = (n: number) => (key === 'resume_storage_bytes' ? formatBytes(n) : n.toLocaleString('en-IN'));
          const isUnlimited = state.unlimited || state.limit === null;
          const percent =
            state.percent ?? (isUnlimited ? 0 : Math.min(100, Math.floor((state.used * 100) / (state.limit || 1))));
          const level = isUnlimited ? null : state.blocked ? 100 : state.activeThreshold;
          const alert = level ? ALERTS[level as keyof typeof ALERTS] : undefined;

          return (
            <div key={key} data-testid={`meter-${key}`}>
              <h3 className="font-bold">{label}</h3>
              <p className="text-sm text-muted-foreground">{description}</p>
              <div className="mt-2.5 flex items-baseline justify-between gap-2 text-sm">
                <p>
                  <span className="text-lg font-bold">{show(state.used)}</span>{' '}
                  <span className="text-muted-foreground">
                    {isUnlimited ? 'used' : `of ${show(state.limit as number)}`}
                  </span>
                </p>
                {isUnlimited ? (
                  <span className="chip chip-shown">Unlimited</span>
                ) : (
                  <span className="font-semibold">{percent}%</span>
                )}
              </div>
              {!isUnlimited && (
                <ProgressBar
                  value={percent}
                  label={`${label} usage progress`}
                  hideLabel
                  className="mt-1.5"
                  variant={level === 100 ? 'danger' : level === 90 || level === 70 ? 'warning' : 'brand'}
                />
              )}
              {alert && (
                <Notice
                  tone={alert.tone}
                  role="alert"
                  data-testid={`alert-${level}-${key}`}
                  title={alert.title}
                  className="mt-3"
                >
                  {alert.text}
                </Notice>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
