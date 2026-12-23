'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  apiClient,
  ResumeSummary,
  UserUsageResponse,
  ImprovementsResponse,
  AnalysisResult,
  MatchResult,
} from '@/lib/apiClient';
import { useAuth } from '@/lib/authContext';
import { UsagePanel } from '@/components/UsagePanel';
import { AiPrivacyChoice } from '@/components/AiPrivacyChoice';
import { ReadingSheet } from '@/components/ui/ReadingSheet';
import { PageHead } from '@/components/PageHead';
import { AnalyzeSelector, JDInputData, MatchHistoryItem } from '@/components/AnalyzeSelector';
import { ModeAResults } from '@/components/ModeAResults';
import { ModeBResults } from '@/components/ModeBResults';
import { JobSuggestionsList } from '@/components/JobSuggestionsList';
import { BulletEditor } from '@/components/BulletEditor';
import { ResumeExport } from '@/components/ResumeExport';
import { MatchHistoryList } from '@/components/MatchHistoryList';
import { Notice } from '@/components/ui/Notice';
import AnalyzeLoading from './loading';

// Scoring and the write-up run on a worker queue, so under load they can take a minute or more.
const MAX_RESULT_WAIT_MS = 120_000;
// A few failed checks in a row (busy server, short network drop) must not end the whole run.
const MAX_CONSECUTIVE_POLL_ERRORS = 5;

function isTransientPollError(err: unknown): boolean {
  const status = (err as { status?: number } | null)?.status;
  // 404 = result not stored yet; 408/5xx = timeout or server/network hiccup
  return status === 404 || status === 408 || (typeof status === 'number' && status >= 500);
}

/**
 * Check for a result with growing pauses until it arrives or maxWaitMs passes.
 * Returns null on timeout. Transient errors are tolerated (up to a few in a row).
 */
async function pollForResult<T>(
  fetchOnce: () => Promise<T | null>,
  opts: {
    sleep: (ms: number) => Promise<void>;
    isCancelled: () => boolean;
    onWaiting: (secondsWaited: number) => void;
    maxWaitMs?: number;
  }
): Promise<T | null> {
  const maxWaitMs = opts.maxWaitMs ?? MAX_RESULT_WAIT_MS;
  const start = Date.now();
  let delay = 1500;
  let consecutiveErrors = 0;

  while (Date.now() - start < maxWaitMs) {
    if (opts.isCancelled()) return null;
    await opts.sleep(delay);
    if (opts.isCancelled()) return null;

    try {
      const result = await fetchOnce();
      consecutiveErrors = 0;
      if (result) return result;
    } catch (err) {
      const status = (err as { status?: number } | null)?.status;
      if (status === 404) {
        // not stored yet: keep waiting, and it never counts toward the error limit
      } else if (isTransientPollError(err) && ++consecutiveErrors < MAX_CONSECUTIVE_POLL_ERRORS) {
        // short hiccup: try again
      } else {
        throw err;
      }
    }
    delay = Math.min(delay * 1.5, 6000);
    opts.onWaiting(Math.round((Date.now() - start) / 1000));
  }
  return null;
}

function AnalyzePageContent() {
  const searchParams = useSearchParams();
  const queryResumeId = searchParams.get('resumeId');
  const queryClient = useQueryClient();

  const [selectedResumeId, setSelectedResumeId] = useState<string | null>(null);
  const [acceptedByResume, setAcceptedByResume] = useState<Record<string, Record<string, string>>>({});
  const [selectedMode, setSelectedMode] = useState<'A' | 'B'>('A');

  // Operation States
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [progressStep, setProgressStep] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Result States
  const [modeAResults, setModeAResults] = useState<ImprovementsResponse | null>(null);
  const [modeBAnalysis, setModeBAnalysis] = useState<AnalysisResult | null>(null);
  const [modeBMatch, setModeBMatch] = useState<MatchResult | null>(null);
  const [currentJobId, setCurrentJobId] = useState<string | null>(null);
  const [bulletToEdit, setBulletToEdit] = useState<string | undefined>(undefined);

  // Client-tracked per-resume match history (stored by resumeId)
  const [resumeMatchHistory, setResumeMatchHistory] = useState<Record<string, MatchHistoryItem[]>>({});
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);

  // Cancellation ref for leave-safe polling
  const isCancelledRef = useRef(false);
  // The job a timed-out run left behind, so "Try again" with the same job text picks it up
  // instead of creating a duplicate job and a second analysis charge
  const inFlightRef = useRef<{
    key: string;
    jobId: string;
    matchQueued: boolean;
    analysisQueued: boolean;
  } | null>(null);
  const resultsRegionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.title = 'Analyze & Match | ResuMatch AI';
    isCancelledRef.current = false;
    return () => {
      isCancelledRef.current = true;
    };
  }, []);

  // Move focus to result region when results arrive for screen readers
  useEffect(() => {
    if (modeAResults || modeBAnalysis) {
      // Focusing a region taller than the screen would scroll to its middle, past the verdict
      resultsRegionRef.current?.focus({ preventScroll: true });
      resultsRegionRef.current?.scrollIntoView?.({ block: 'start' });
    }
  }, [modeAResults, modeBAnalysis]);

  // 1. Fetch user's resumes
  const {
    data: resumesData,
    isLoading: isResumesLoading,
    refetch: refetchResumes,
  } = useQuery<{ resumes: ResumeSummary[] }>({
    queryKey: ['resumes'],
    queryFn: () => apiClient.resumes.list(),
  });

  const resumes = React.useMemo(() => resumesData?.resumes || [], [resumesData?.resumes]);

  // Auto-select resume from query param if available and parsed
  useEffect(() => {
    if (queryResumeId && resumes.length > 0) {
      const match = resumes.find((r) => r.id === queryResumeId);
      if (match && match.status === 'PARSED') {
        setSelectedResumeId(match.id);
      }
    } else if (!selectedResumeId && resumes.length > 0) {
      // Pick first PARSED resume by default
      const firstParsed = resumes.find((r) => r.status === 'PARSED');
      if (firstParsed) {
        setSelectedResumeId(firstParsed.id);
      }
    }
  }, [queryResumeId, resumes, selectedResumeId]);

  // 2. Fetch usage limits and meters
  const { data: usageData, refetch: refetchUsage } = useQuery<UserUsageResponse>({
    queryKey: ['usage'],
    queryFn: () => apiClient.usage.get(),
  });

  // 3. Fetch active resume detail (to extract parsed experience bullets for BulletEditor)
  const { data: resumeDetailData } = useQuery({
    queryKey: ['resume-detail', selectedResumeId],
    queryFn: () => (selectedResumeId ? apiClient.resumes.get(selectedResumeId) : null),
    enabled: !!selectedResumeId,
  });

  const resumeBullets = React.useMemo(() => {
    if (!resumeDetailData?.parsedResume) return [];
    const exp = resumeDetailData.parsedResume.experience as any[];
    if (Array.isArray(exp) && exp.length > 0) {
      const extracted = exp.flatMap((item: any) =>
        Array.isArray(item.bullets) ? item.bullets.filter((b: any) => typeof b === 'string' && b.trim().length > 0) : []
      );
      if (extracted.length > 0) return extracted;
    }
    if (resumeDetailData.parsedResume.rawText) {
      return resumeDetailData.parsedResume.rawText
        .split('\n')
        .map((l: string) => l.trim().replace(/^[•\-\*]\s*/, ''))
        .filter((l: string) => l.length >= 20 && l.length <= 400);
    }
    return [];
  }, [resumeDetailData]);

  // 4. Fetch jobs list for context selection
  const { data: jobsListData } = useQuery({
    queryKey: ['jobs-list'],
    queryFn: () => apiClient.jobs.list({ limit: 50 }),
  });

  const jobsList = React.useMemo(() => jobsListData?.jobs || [], [jobsListData?.jobs]);

  // Switch resume resets active results for previous resume
  const handleSelectResume = (id: string) => {
    setSelectedResumeId(id);
    setModeAResults(null);
    setModeBAnalysis(null);
    setModeBMatch(null);
    setCurrentJobId(null);
    setErrorMessage(null);
    setBulletToEdit(undefined);
  };

  // Helper: Sleep with cancellation check
  const sleep = (ms: number): Promise<void> => {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        resolve();
      }, ms);
      // Clean up if unmounted
      if (isCancelledRef.current) {
        clearTimeout(timer);
        resolve();
      }
    });
  };

  // -------------------------------------------------------------------------
  // RUN MODE A: Resume Only Improvements
  // -------------------------------------------------------------------------
  const handleRunModeA = async () => {
    if (!selectedResumeId) return;

    setIsSubmitting(true);
    setProgressStep('Checking your resume...');
    setErrorMessage(null);
    setModeAResults(null);

    try {
      const res = await apiClient.resumes.getImprovements(selectedResumeId);
      if (isCancelledRef.current) return;

      setModeAResults(res);
      await refetchUsage();
    } catch (err: any) {
      if (isCancelledRef.current) return;
      setErrorMessage(
        err.detail || err.message || 'Failed to complete resume analysis. Please try again.'
      );
    } finally {
      if (!isCancelledRef.current) {
        setIsSubmitting(false);
        setProgressStep(null);
      }
    }
  };

  // -------------------------------------------------------------------------
  // RUN MODE B: Resume + Job Description Matching & Analysis
  // -------------------------------------------------------------------------
  const handleRunModeB = async (jdData: JDInputData) => {
    if (!selectedResumeId) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    setModeBAnalysis(null);
    setModeBMatch(null);

    try {
      // 1. Create the job record, unless a timed-out run for the same resume + job text already did
      const runKey = `${selectedResumeId}|${JSON.stringify(jdData)}`;
      let flight = inFlightRef.current?.key === runKey ? inFlightRef.current : null;
      if (!flight) {
        setProgressStep('Step 1/3: Saving the job post...');
        const createdJob = await apiClient.jobs.create(jdData);
        if (isCancelledRef.current) return;
        flight = { key: runKey, jobId: createdJob.id, matchQueued: false, analysisQueued: false };
        inFlightRef.current = flight;
      }

      const jobId = flight.jobId;
      setCurrentJobId(jobId);

      // 2. Enqueue match scoring (once per job)
      setProgressStep('Step 2/3: Comparing your resume with the job...');
      if (!flight.matchQueued) {
        await apiClient.jobs.match(jobId, selectedResumeId);
        flight.matchQueued = true;
        if (isCancelledRef.current) return;
      }

      // 3. Wait for the match result (up to 2 minutes; short errors are tolerated)
      const matchResult = await pollForResult(
        () => apiClient.jobs.getMatch(jobId, selectedResumeId),
        {
          sleep,
          isCancelled: () => isCancelledRef.current,
          onWaiting: (s) =>
            setProgressStep(`Step 2/3: Comparing your resume with the job (${s}s${s >= 20 ? ', busy servers can take a minute' : ''})...`),
        }
      );
      if (isCancelledRef.current) return;

      if (!matchResult) {
        throw new Error(
          'This is taking longer than usual, but your job is still being scored. Submit the same job text again to keep waiting, or come back later and find it in your match history. You will not be charged twice.'
        );
      }

      setModeBMatch(matchResult);

      // 4. Enqueue structured analysis (consumes analyses meter, once per job)
      setProgressStep('Step 3/3: Writing up your skills and gaps...');
      if (!flight.analysisQueued) {
        await apiClient.jobs.createAnalysis(jobId, selectedResumeId);
        flight.analysisQueued = true;
        if (isCancelledRef.current) return;
      }

      // 5. Wait for the analysis result
      const analysisResult = await pollForResult(
        () => apiClient.jobs.getAnalysis(jobId, selectedResumeId),
        {
          sleep,
          isCancelled: () => isCancelledRef.current,
          onWaiting: (s) =>
            setProgressStep(`Step 3/3: Writing up your skills and gaps (${s}s${s >= 20 ? ', busy servers can take a minute' : ''})...`),
        }
      );
      if (isCancelledRef.current) return;

      if (!analysisResult) {
        throw new Error(
          'The write-up is taking longer than usual but is still being prepared. Submit the same job text again to keep waiting, or come back later and find it in your match history. You will not be charged twice.'
        );
      }

      inFlightRef.current = null;
      setModeBAnalysis(analysisResult);

      // 6. Record match in client history list
      const historyItem: MatchHistoryItem = {
        jobId,
        title: jdData.title,
        company: jdData.company,
        matchScore: matchResult.item1Result?.score ?? null,
        date: new Date().toLocaleDateString('en-IN'),
      };

      setResumeMatchHistory((prev) => {
        const existing = prev[selectedResumeId] || [];
        // Avoid duplicate by jobId
        const filtered = existing.filter((item) => item.jobId !== jobId);
        return {
          ...prev,
          [selectedResumeId]: [historyItem, ...filtered],
        };
      });
      // The saved match history (server side) now includes this job; reload it
      setHistoryRefreshKey((k) => k + 1);

      // 7. Refetch usage
      await refetchUsage();
    } catch (err: any) {
      if (isCancelledRef.current) return;
      setErrorMessage(
        err.detail || err.message || 'Failed to complete job description analysis. Please retry.'
      );
    } finally {
      if (!isCancelledRef.current) {
        setIsSubmitting(false);
        setProgressStep(null);
      }
    }
  };

  // Select an existing match from history to display its results immediately
  const handleSelectHistoryMatch = async (jobIdOrItem: string | MatchHistoryItem) => {
    if (!selectedResumeId) return;

    const jobId = typeof jobIdOrItem === 'string' ? jobIdOrItem : jobIdOrItem.jobId;

    setIsSubmitting(true);
    setProgressStep('Loading your match results...');
    setErrorMessage(null);
    setCurrentJobId(jobId);
    setSelectedMode('B');

    try {
      const match = await apiClient.jobs.getMatch(jobId, selectedResumeId);
      setModeBMatch(match);

      try {
        const analysis = await apiClient.jobs.getAnalysis(jobId, selectedResumeId);
        setModeBAnalysis(analysis);
      } catch {
        setModeBAnalysis(null);
      }
    } catch (err: any) {
      setErrorMessage(
        err.detail || err.message || 'Failed to load historical match details.'
      );
    } finally {
      setIsSubmitting(false);
      setProgressStep(null);
    }
  };

  const showA = selectedMode === 'A' && modeAResults;
  const showB = selectedMode === 'B' && modeBAnalysis;
  const jumpLinks = showB
    ? [
        ['result-overview', 'Result'],
        ...(modeBMatch
          ? [
              ['result-skills', 'Skills'],
              ['result-passages', 'Passages'],
            ]
          : []),
        ...(modeBAnalysis.result?.prioritized_improvements?.length || modeBAnalysis.result?.gaps?.length
          ? [['result-fixes', 'Fixes']]
          : []),
        ['result-jobs', 'Jobs'],
        ['bullet-editor', 'Rewrite'],
      ]
    : showA
      ? [
          ...(modeAResults.contentFindings?.length ? [['result-findings', 'Lines to fix']] : []),
          ...(modeAResults.suggestedRoles?.length ? [['result-roles', 'Roles']] : []),
          ['result-jobs', 'Jobs'],
          ['bullet-editor', 'Rewrite'],
        ]
      : [];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-9 sm:px-6 sm:py-14">
      <PageHead title="Analyze a resume" art="pair">
        <p>Check it on its own, or read it next to a job post.</p>
      </PageHead>

      {/* One column on phones, in reading order: set up, results, history, tools. On laptops the
          history and usage sit beside everything else. */}
      <div className="relative grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_auto_1fr]">
        <div className="space-y-5 lg:col-start-1 lg:row-start-1">
          <AnalyzeSelector
            resumes={resumes}
            selectedResumeId={selectedResumeId}
            onSelectResume={handleSelectResume}
            selectedMode={selectedMode}
            onSelectMode={(mode) => {
              setSelectedMode(mode);
              setErrorMessage(null);
            }}
            onSubmitModeA={handleRunModeA}
            onSubmitModeB={handleRunModeB}
            isSubmitting={isSubmitting}
            historyMatches={selectedResumeId ? resumeMatchHistory[selectedResumeId] || [] : []}
            onSelectHistoryMatch={handleSelectHistoryMatch}
            usageData={usageData}
            privacyChoice={<AiPrivacyChoice />}
          />

          {isSubmitting && (
            <div
              data-testid="analysis-progress-banner"
              role="status"
              className="rise-in panel flex items-center gap-5 p-5 sm:gap-8 sm:p-7"
            >
              <ReadingSheet />
              <div>
                <p className="font-display text-2xl sm:text-3xl">Reading your resume</p>
                <p className="mt-1.5">{progressStep || 'Processing your request...'}</p>
              </div>
            </div>
          )}

          {errorMessage && (
            <Notice tone="error" role="alert" data-testid="analyze-error-alert" title="Analysis Failed">
              {errorMessage}
            </Notice>
          )}
        </div>

        {(showA || showB) && (
          <div
            ref={resultsRegionRef}
            tabIndex={-1}
            role="region"
            aria-label={showA ? 'Resume check results' : 'Job match results'}
            className="results-region space-y-5 focus:outline-none lg:col-start-1 lg:row-start-2"
          >
            <nav
              aria-label="Jump to a result"
              className="sticky top-[calc(var(--header-h)+env(safe-area-inset-top,0px))] z-20 -mx-4 bg-card px-4 py-1.5 shadow-[0_10px_18px_-14px_rgb(13_42_36/0.5)] sm:mx-0 sm:rounded-[3px] sm:px-3"
            >
              <ul className="no-scrollbar flex gap-1 overflow-x-auto">
                {jumpLinks.map(([id, label]) => (
                  <li key={id} className="shrink-0">
                    <a
                      href={`#${id}`}
                      className="focus-ring flex min-h-[44px] items-center rounded-lg px-3 text-sm font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground active:bg-agree"
                    >
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            {showA && (
              <ModeAResults
                data={modeAResults}
                onFixBullet={(bullet) => {
                  setBulletToEdit(bullet);
                  document.getElementById('bullet-editor')?.scrollIntoView();
                }}
              />
            )}
            {showB && <ModeBResults analysis={modeBAnalysis} matchResult={modeBMatch} />}

            {selectedResumeId && (
              <JobSuggestionsList
                resumeId={selectedResumeId}
                targetJobId={showB ? currentJobId : undefined}
                usageData={usageData}
                onQuotaConsumed={refetchUsage}
              />
            )}
          </div>
        )}

        {/* Scrolls until its end shows, then stays, so past matches are in reach beside a long result */}
        <aside
          aria-label="Past matches and usage"
          className="space-y-5 lg:sticky lg:bottom-5 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:self-end"
        >
          {selectedResumeId && (
            <MatchHistoryList
              resumeId={selectedResumeId}
              activeJobId={currentJobId}
              refreshKey={historyRefreshKey}
              onSelectMatch={handleSelectHistoryMatch}
              onAddJobClick={() => {
                setSelectedMode('B');
                // The form is above on phones, so take the person to it
                requestAnimationFrame(() => document.getElementById('jd-title')?.focus());
              }}
            />
          )}
          <UsagePanel layout="stack" />
        </aside>

        {selectedResumeId && (
          <div className="space-y-5 lg:col-start-1 lg:row-start-3">
            <BulletEditor
              resumeId={selectedResumeId}
              bullets={resumeBullets}
              jobs={jobsList}
              analysesMeter={usageData?.meters?.analyses}
              onUsageChange={refetchUsage}
              initialBullet={bulletToEdit}
              acceptedRewrites={acceptedByResume[selectedResumeId] ?? {}}
              onAccept={(original, rewritten) =>
                setAcceptedByResume((prev) => ({
                  ...prev,
                  [selectedResumeId]: { ...(prev[selectedResumeId] ?? {}), [original]: rewritten },
                }))
              }
            />
            <ResumeExport resumeId={selectedResumeId} acceptedRewrites={acceptedByResume[selectedResumeId] ?? {}} />
          </div>
        )}
      </div>
    </div>
  );
}

/** Sends logged-out visitors to log in. The page inside loads data at once, so it mounts only after that check. */
function RequireLogin({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const resumeId = useSearchParams().get('resumeId');
  const { isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      const back = resumeId ? `/analyze?resumeId=${encodeURIComponent(resumeId)}` : '/analyze';
      router.replace(`/login?next=${encodeURIComponent(back)}`);
    }
  }, [isLoading, isAuthenticated, resumeId, router]);

  return isAuthenticated ? children : <AnalyzeLoading />;
}

export default function AnalyzePage() {
  return (
    <Suspense fallback={<AnalyzeLoading />}>
      <RequireLogin>
        <AnalyzePageContent />
      </RequireLogin>
    </Suspense>
  );
}
