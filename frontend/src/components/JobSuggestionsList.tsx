'use client';

import React, { useState } from 'react';
import {
  apiClient,
  JobSuggestionsResponse,
  UserUsageResponse,
} from '@/lib/apiClient';
import { validateExternalUrl } from '@/lib/safeUrl';
import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Notice } from '@/components/ui/Notice';
import { IndiaJobSearch } from '@/components/IndiaJobSearch';

interface JobSuggestionsListProps {
  resumeId: string;
  targetJobId?: string | null;
  usageData?: UserUsageResponse | null;
  onQuotaConsumed?: () => void;
  className?: string;
}

export function JobSuggestionsList({
  resumeId,
  targetJobId,
  usageData,
  onQuotaConsumed,
  className = '',
}: JobSuggestionsListProps) {
  const [location, setLocation] = useState('India');
  const [seniority, setSeniority] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isQuotaExceeded, setIsQuotaExceeded] = useState(false);
  const [suggestionsData, setSuggestionsData] = useState<JobSuggestionsResponse | null>(null);

  const meter = usageData?.meters?.job_suggestions;
  const isMeterBlocked = meter?.blocked || false;
  const remainingQuota =
    meter?.limit !== null && meter?.limit !== undefined
      ? Math.max(0, meter.limit - meter.used)
      : 'Unlimited';

  const fetchSuggestions = async () => {
    setIsLoading(true);
    setError(null);
    setIsQuotaExceeded(false);

    try {
      const response = await apiClient.resumes.getSuggestions(resumeId, {
        limit: 10,
        location: location.trim() || undefined,
        seniority: seniority.trim() || undefined,
        jobId: targetJobId || undefined,
      });

      setSuggestionsData(response);
      if (onQuotaConsumed) {
        onQuotaConsumed();
      }
    } catch (err: any) {
      if (err.status === 429) {
        setIsQuotaExceeded(true);
        setError(
          err.detail ||
            err.message ||
            'Job suggestions monthly quota reached. Upgrade or wait until reset.'
        );
      } else if (err.status >= 500) {
        setError(
          `${err.detail || err.message || 'Job search service encountered a temporary error.'} Your quota was refunded. Please retry.`
        );
      } else {
        setError(err.detail || err.message || 'Failed to fetch job suggestions.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section
      data-testid="job-suggestions-panel"
      aria-labelledby="job-suggestions-title"
      id="result-jobs"
      className={`jump-target panel panel-pad ${className}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id="job-suggestions-title" className="panel-title">
          Suggested Job Listings
        </h2>
        <span data-testid="suggestions-quota-note" className="text-sm text-muted-foreground">
          Searches:{' '}
          <span className="font-semibold text-foreground">
            {typeof remainingQuota === 'number' ? `${remainingQuota} remaining` : remainingQuota}
          </span>
        </span>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_auto] xl:items-end">
        <Input
          id="suggest-location"
          label="Location (optional)"
          type="text"
          placeholder="e.g. Bengaluru, Hyderabad, Remote"
          maxLength={100}
          value={location}
          onChange={(e) => setLocation(e.target.value)}
        />
        <Input
          id="suggest-seniority"
          label="Seniority (optional)"
          type="text"
          placeholder="e.g. Fresher, Senior, Lead"
          maxLength={50}
          value={seniority}
          onChange={(e) => setSeniority(e.target.value)}
        />
        <Button
          className="sm:col-span-2 sm:justify-self-start xl:col-span-1"
          data-testid="fetch-suggestions-btn"
          onClick={fetchSuggestions}
          disabled={isMeterBlocked}
          isLoading={isLoading}
          loadingText="Searching & Scoring..."
        >
          Find Matched Jobs
        </Button>
      </div>

      <IndiaJobSearch key={resumeId} resumeId={resumeId} location={location} />

      {error && (
        <Notice
          tone={isQuotaExceeded ? 'warn' : 'error'}
          role="alert"
          data-testid="suggestions-error-banner"
          title={isQuotaExceeded ? 'Quota Exceeded' : 'Request Error'}
          className="mt-4"
        >
          <span className="block">{error}</span>
          {!isQuotaExceeded && (
            <button type="button" onClick={fetchSuggestions} className="text-link focus-ring min-h-[44px]">
              Retry Search
            </button>
          )}
        </Notice>
      )}

      {suggestionsData && suggestionsData.isSample && (
        <Notice
          data-testid="sample-data-badge-banner"
          className="mt-4"
          title={
            <>
              <span data-testid="sample-data-badge">Sample data</span>: <span>Demonstration Job Listings</span>
            </>
          }
        >
          These are synthetic demo job listings formatted from ATS fixtures, not real openings, because the live job
          search is not connected. The scores are real: they come from the same matching engine.
        </Notice>
      )}

      {suggestionsData && suggestionsData.suggestions.length === 0 && (
        <div data-testid="suggestions-empty-state" className="mt-5 border-t border-border pt-5">
          <p className="font-bold">{suggestionsData.message || 'No matching job suggestions found.'}</p>
          <p className="mt-1 text-muted-foreground">Try removing the location or seniority to see more results.</p>
        </div>
      )}

      {suggestionsData && suggestionsData.suggestions.length > 0 && (
        <div data-testid="suggestions-grid" className="mt-4 divide-y divide-border">
          {suggestionsData.suggestions.map((job, idx) => {
            const urlValidation = validateExternalUrl(job.sourceUrl);

            return (
              <article
                key={`${job.company}-${job.title}-${idx}`}
                data-testid={`suggestion-card-${idx}`}
                className="py-5 [overflow-wrap:anywhere] last:pb-0"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="font-bold leading-snug">{job.title}</h3>
                    <p className="text-sm text-muted-foreground">
                      <span>{job.company}</span>
                      {job.location && (
                        <>
                          , <span>{job.location}</span>
                        </>
                      )}
                    </p>
                  </div>
                  {/* Exact score, never rounded or altered */}
                  <div
                    data-testid={`suggestion-score-${idx}`}
                    className="shrink-0 text-xl font-bold"
                  >
                    {job.matchScore}%
                  </div>
                </div>

                {((job.matchedSkills?.length ?? 0) > 0 || (job.missingSkills?.length ?? 0) > 0) && (
                  <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-4">
                    {job.matchedSkills?.length > 0 && <Skills label="You have" skills={job.matchedSkills} tone="shown" />}
                    {job.missingSkills?.length > 0 && <Skills label="Missing" skills={job.missingSkills} tone="plain" />}
                  </dl>
                )}

                <p className="mt-2 flex flex-wrap items-center justify-between gap-x-4 text-sm text-muted-foreground">
                  <span>Found {new Date(job.fetchedAt).toLocaleDateString('en-IN')}</span>
                  {urlValidation.isValid ? (
                    <a
                      href={urlValidation.safeUrl}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      data-testid={`suggestion-link-${idx}`}
                      className="focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded font-semibold text-primary underline-offset-4 hover:underline"
                    >
                      <span>{urlValidation.hostname}</span>
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </a>
                  ) : (
                    <span>No verified URL</span>
                  )}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

function Skills({ label, skills, tone }: { label: string; skills: string[]; tone: 'shown' | 'plain' }) {
  return (
    <>
      <dt className="pt-0.5 font-semibold">{label}</dt>
      <dd className="flex flex-wrap gap-1.5">
        {skills.map((skill) => (
          <span key={skill} className={`chip ${tone === 'shown' ? 'chip-shown' : 'chip-plain'}`}>
            {skill}
          </span>
        ))}
      </dd>
    </>
  );
}
