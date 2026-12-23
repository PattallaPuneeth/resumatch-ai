'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ResumeSummary, UserUsageResponse } from '@/lib/apiClient';
import { Check, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/buttonClass';
import { Input } from '@/components/ui/Input';
import { Notice } from '@/components/ui/Notice';
import { SkillChipsInput, addSkills } from './SkillChipsInput';

export interface JDInputData {
  title: string;
  company: string;
  rawDescription: string;
  location?: string;
  jobType?: string;
  requiredSkills?: string[];
  preferredSkills?: string[];
}

export interface MatchHistoryItem {
  jobId: string;
  title: string;
  company: string;
  matchScore: number | null;
  date: string;
}

interface AnalyzeSelectorProps {
  resumes: ResumeSummary[];
  selectedResumeId: string | null;
  onSelectResume: (id: string) => void;
  selectedMode: 'A' | 'B';
  onSelectMode: (mode: 'A' | 'B') => void;
  onSubmitModeA: () => void;
  onSubmitModeB: (data: JDInputData) => void;
  isSubmitting: boolean;
  historyMatches: MatchHistoryItem[];
  onSelectHistoryMatch?: (item: MatchHistoryItem) => void;
  usageData?: UserUsageResponse | null;
  /** The "send my personal details to AI" choice, shown once a resume is picked */
  privacyChoice?: React.ReactNode;
  className?: string;
}

export function AnalyzeSelector({
  resumes,
  selectedResumeId,
  onSelectResume,
  selectedMode,
  onSelectMode,
  onSubmitModeA,
  onSubmitModeB,
  isSubmitting,
  historyMatches,
  onSelectHistoryMatch,
  usageData,
  privacyChoice,
  className = '',
}: AnalyzeSelectorProps) {
  // JD Form State
  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [rawDescription, setRawDescription] = useState('');
  const [location, setLocation] = useState('');
  const [jobType, setJobType] = useState('');
  const [requiredSkills, setRequiredSkills] = useState<string[]>([]);
  const [preferredSkills, setPreferredSkills] = useState<string[]>([]);
  const [validationError, setValidationError] = useState<string | null>(null);

  const selectedResume = resumes.find((r) => r.id === selectedResumeId);
  const isResumeParsed = selectedResume?.status === 'PARSED';

  const analysesMeter = usageData?.meters?.analyses;
  const isAnalysesBlocked = analysesMeter?.blocked || false;
  const remainingAnalyses =
    analysesMeter?.limit !== null && analysesMeter?.limit !== undefined
      ? Math.max(0, analysesMeter.limit - analysesMeter.used)
      : 'Unlimited';

  const handleModeBSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const cleanTitle = title.trim();
    const cleanCompany = company.trim();
    const cleanDesc = rawDescription.trim();

    if (!cleanTitle) {
      setValidationError('Job Title is required (1-200 characters).');
      return;
    }
    if (cleanTitle.length > 200) {
      setValidationError('Job Title exceeds maximum 200 characters.');
      return;
    }
    if (!cleanCompany) {
      setValidationError('Company Name is required (1-200 characters).');
      return;
    }
    if (cleanCompany.length > 200) {
      setValidationError('Company Name exceeds maximum 200 characters.');
      return;
    }
    if (cleanDesc.length < 20) {
      setValidationError(
        `Job description must be at least 20 characters (currently ${cleanDesc.length}).`
      );
      return;
    }

    onSubmitModeB({
      title: cleanTitle,
      company: cleanCompany,
      rawDescription: cleanDesc,
      location: location.trim() || undefined,
      jobType: jobType.trim() || undefined,
      // Empty lists are left out: the ML worker then reads required vs preferred from the text.
      requiredSkills: requiredSkills.length > 0 ? requiredSkills : undefined,
      preferredSkills: preferredSkills.length > 0 ? preferredSkills : undefined,
    });
  };

  const moveToPreferred = (skill: string) => {
    setRequiredSkills((cur) => cur.filter((s) => s !== skill));
    setPreferredSkills((cur) => addSkills(cur, [skill]));
  };

  const moveToRequired = (skill: string) => {
    setPreferredSkills((cur) => cur.filter((s) => s !== skill));
    setRequiredSkills((cur) => addSkills(cur, [skill]));
  };

  const handleResetJD = () => {
    setTitle('');
    setCompany('');
    setRawDescription('');
    setLocation('');
    setJobType('');
    setRequiredSkills([]);
    setPreferredSkills([]);
    setValidationError(null);
  };

  const quota = typeof remainingAnalyses === 'number' ? `${remainingAnalyses} remaining` : remainingAnalyses;
  const ready = Boolean(selectedResumeId && isResumeParsed);
  const cost = <p className="text-sm text-muted-foreground">Uses 1 of your monthly analyses.</p>;

  return (
    <div data-testid="analyze-selector-container" className={`panel panel-pad ${className}`}>
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <label htmlFor="resume-select" className="field-label !text-base">
            Resume
          </label>
          <span data-testid="analyses-quota-indicator" className="mb-1.5 text-sm text-muted-foreground">
            Analyses: <span className="font-semibold text-foreground">{quota}</span>
          </span>
        </div>

        {resumes.length === 0 ? (
          <div className="rounded-lg bg-accent p-5">
            <p className="font-bold">No resumes uploaded yet.</p>
            <p className="mt-1">Please upload a resume first to begin analysis.</p>
            <Link href="/dashboard" className={buttonClass('primary', 'md', 'mt-4')}>
              Upload a resume
            </Link>
          </div>
        ) : (
          <select
            id="resume-select"
            data-testid="resume-select-dropdown"
            value={selectedResumeId || ''}
            onChange={(e) => onSelectResume(e.target.value)}
            className="field font-medium"
          >
            <option value="" disabled>
              Select a parsed resume...
            </option>
            {resumes.map((r) => (
              <option key={r.id} value={r.id} disabled={r.status !== 'PARSED'}>
                {r.originalFilename}
                {r.status !== 'PARSED' ? ` (${r.status}, not ready)` : ''}
              </option>
            ))}
          </select>
        )}

        {selectedResume && !isResumeParsed && (
          <Notice tone="warn" role="alert" data-testid="resume-not-parsed-alert" className="mt-3">
            This resume is currently in <strong>{selectedResume.status}</strong> status. Only PARSED resumes can be
            analyzed.
          </Notice>
        )}
      </div>

      {ready && (
        <div className="mt-6">
          <p id="mode-label" className="field-label !text-base">
            What to check
          </p>
          <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-labelledby="mode-label">
            <ModeOption
              testId="mode-a-btn"
              checked={selectedMode === 'A'}
              onSelect={() => onSelectMode('A')}
              title="Resume only"
              text="Weak lines, layout problems, and roles that fit your experience."
            />
            <ModeOption
              testId="mode-b-btn"
              checked={selectedMode === 'B'}
              onSelect={() => onSelectMode('B')}
              title="Resume + job description"
              text="Two readings of your match, what is missing, and what to fix first."
            />
          </div>
        </div>
      )}

      {ready && privacyChoice && <div className="mt-6 rounded-lg bg-secondary p-4">{privacyChoice}</div>}

      {ready && selectedMode === 'A' && (
        <div className="mt-6 flex flex-col gap-3 sm:flex-row-reverse sm:items-center sm:justify-between">
          <Button
            size="lg"
            data-testid="run-mode-a-btn"
            onClick={onSubmitModeA}
            disabled={isAnalysesBlocked}
            isLoading={isSubmitting}
            loadingText="Analyzing Resume..."
          >
            Run Resume Analysis
          </Button>
          {cost}
        </div>
      )}

      {ready && selectedMode === 'B' && (
        <div className="mt-6 space-y-6">
          {historyMatches && historyMatches.length > 0 && (
            <div data-testid="jd-history-section">
              <div className="flex flex-wrap items-center justify-between gap-x-4">
                <p className="text-sm font-semibold">
                  Job Descriptions Matched with this Resume ({historyMatches.length})
                </p>
                <button
                  type="button"
                  onClick={handleResetJD}
                  data-testid="add-another-jd-btn"
                  className="text-link focus-ring min-h-[44px] text-sm"
                >
                  Add another JD
                </button>
              </div>
              <div className="no-scrollbar -mx-5 flex snap-x gap-2 overflow-x-auto px-5 pb-1 sm:-mx-6 sm:px-6">
                {historyMatches.map((m, idx) => (
                  <button
                    key={`${m.jobId}-${idx}`}
                    type="button"
                    data-testid={`history-match-item-${idx}`}
                    onClick={() => onSelectHistoryMatch && onSelectHistoryMatch(m)}
                    className="focus-ring w-60 shrink-0 snap-start rounded-xl bg-secondary p-3 text-left hover:bg-muted active:bg-muted"
                  >
                    <span className="block truncate font-bold">{m.title}</span>
                    <span className="block truncate text-sm text-muted-foreground">{m.company}</span>
                    <span className="mt-1 flex justify-between text-sm">
                      <span className="font-semibold">{m.matchScore === null ? 'No score' : `${m.matchScore}%`}</span>
                      <span className="text-muted-foreground">{m.date}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={handleModeBSubmit} className="space-y-5" data-testid="jd-input-form">
            <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
              <Input
                id="jd-title"
                label="Job Title *"
                type="text"
                required
                maxLength={200}
                enterKeyHint="next"
                placeholder="e.g. Java Developer"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <Input
                id="jd-company"
                label="Company Name *"
                type="text"
                required
                maxLength={200}
                enterKeyHint="next"
                placeholder="e.g. Company A"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
              />
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-3">
                <label htmlFor="jd-raw-description" className="field-label">
                  Job Description Text *
                </label>
                <span data-testid="jd-char-counter" className="text-sm text-muted-foreground">
                  {rawDescription.length} chars (min 20)
                </span>
              </div>
              <textarea
                id="jd-raw-description"
                rows={7}
                required
                placeholder="Paste the whole job post: requirements, qualifications, responsibilities."
                value={rawDescription}
                onChange={(e) => setRawDescription(e.target.value)}
                className="field resize-y leading-relaxed"
              />
            </div>

            <details className="disclosure border-y border-border">
              <summary className="focus-ring font-semibold">
                Location, job type and skills (optional)
                <Plus className="disclosure-icon h-5 w-5" aria-hidden="true" />
              </summary>
              <div className="space-y-5 pb-5 pt-2">
                <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
                  <Input
                    id="jd-location"
                    label="Location"
                    type="text"
                    maxLength={200}
                    placeholder="e.g. Pune, Bengaluru or Remote"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                  />
                  <Input
                    id="jd-job-type"
                    label="Job Type"
                    type="text"
                    maxLength={50}
                    placeholder="e.g. Full-time, Contract"
                    value={jobType}
                    onChange={(e) => setJobType(e.target.value)}
                  />
                </div>
                <p className="text-sm text-muted-foreground">
                  Required skills matter more than preferred ones. Leave both empty to have them read from the
                  description.
                </p>
                <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
                  <SkillChipsInput
                    id="jd-required-skills"
                    label="Required Skills"
                    skills={requiredSkills}
                    onChange={setRequiredSkills}
                    onMove={moveToPreferred}
                    moveLabel="Move to preferred"
                    tone="required"
                  />
                  <SkillChipsInput
                    id="jd-preferred-skills"
                    label="Preferred Skills"
                    skills={preferredSkills}
                    onChange={setPreferredSkills}
                    onMove={moveToRequired}
                    moveLabel="Move to required"
                    tone="preferred"
                  />
                </div>
              </div>
            </details>

            {validationError && (
              <Notice tone="error" role="alert" data-testid="jd-validation-error">
                {validationError}
              </Notice>
            )}

            <div className="flex flex-col gap-3 sm:flex-row-reverse sm:items-center sm:justify-between">
              <Button
                type="submit"
                size="lg"
                data-testid="run-mode-b-btn"
                disabled={isAnalysesBlocked}
                isLoading={isSubmitting}
                loadingText="Matching & Analyzing..."
              >
                Match & Analyze JD
              </Button>
              {cost}
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function ModeOption({
  testId,
  checked,
  onSelect,
  title,
  text,
}: {
  testId: string;
  checked: boolean;
  onSelect: () => void;
  title: string;
  text: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      data-testid={testId}
      onClick={onSelect}
      className={`focus-ring flex gap-3 rounded-lg border-2 p-4 text-left transition-colors duration-150 ${
        checked ? 'border-primary bg-accent' : 'border-border hover:border-input active:bg-secondary'
      }`}
    >
      <span
        aria-hidden="true"
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
          checked ? 'border-primary bg-primary text-white' : 'border-input'
        }`}
      >
        {checked && <Check className="h-3 w-3" strokeWidth={4} />}
      </span>
      <span>
        <span className="block font-bold leading-snug">{title}</span>
        <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">{text}</span>
      </span>
    </button>
  );
}
