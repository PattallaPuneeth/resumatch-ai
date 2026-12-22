'use client';

import React, { useState, useId, useEffect } from 'react';
import { apiClient, RewriterResponse, ApiProblemError } from '../lib/apiClient';
import { computeWordDiff } from '../lib/wordDiff';
import { Check, Copy } from 'lucide-react';
import { Button } from './ui/Button';
import { Notice } from './ui/Notice';

const ADDED = 'rounded bg-agree/50 px-0.5 font-semibold underline decoration-primary decoration-2 underline-offset-4';
const REMOVED = 'rounded px-0.5 text-muted-foreground line-through decoration-destructive decoration-2';

interface BulletEditorProps {
  resumeId: string;
  bullets: string[];
  jobs?: Array<{ id: string; title: string; company: string }>;
  analysesMeter?: { used: number; limit: number | null };
  onUsageChange?: () => void;
  /** Called when the user picks a rewrite to use in the exported resume */
  onAccept?: (original: string, rewritten: string) => void;
  /** Rewrites already chosen, keyed by the original bullet text */
  acceptedRewrites?: Record<string, string>;
  /** Optional bullet pre-selected from external trigger (e.g. Content Finding Fix with AI) */
  initialBullet?: string;
}

export function BulletEditor({
  resumeId,
  bullets,
  jobs = [],
  analysesMeter,
  onUsageChange,
  onAccept,
  acceptedRewrites = {},
  initialBullet,
}: BulletEditorProps) {
  const [selectedBullet, setSelectedBullet] = useState<string>(initialBullet || bullets[0] || '');
  // The bullets arrive after the resume loads, so the first one is selected once they do
  useEffect(() => {
    if (initialBullet) {
      if (bullets.includes(initialBullet)) {
        setSelectedBullet(initialBullet);
        setUseCustom(false);
      } else {
        setUseCustom(true);
        setCustomBullet(initialBullet);
      }
    } else {
      setSelectedBullet((current) => (current && bullets.includes(current) ? current : bullets[0] || ''));
    }
  }, [bullets, initialBullet]);

  const [customBullet, setCustomBullet] = useState<string>('');
  const [useCustom, setUseCustom] = useState<boolean>(false);
  const [targetSkill, setTargetSkill] = useState<string>('');
  const [selectedJobId, setSelectedJobId] = useState<string>('');

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [result, setResult] = useState<RewriterResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isHallucination, setIsHallucination] = useState<boolean>(false);
  const [isUnavailable, setIsUnavailable] = useState<boolean>(false);
  const [isQuotaExceeded, setIsQuotaExceeded] = useState<boolean>(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const bulletSelectId = useId();
  const targetSkillId = useId();
  const jobIdSelectId = useId();

  const activeBullet = useCustom ? customBullet.trim() : selectedBullet;

  const handleRewrite = async () => {
    if (!activeBullet) {
      setErrorMessage('Please select or enter a bullet point to rewrite.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setIsHallucination(false);
    setIsUnavailable(false);
    setIsQuotaExceeded(false);
    setResult(null);

    try {
      const response = await apiClient.rewriter.rewriteBullet({
        resumeId,
        originalBullet: activeBullet,
        targetSkill: targetSkill.trim() || undefined,
        jobId: selectedJobId || undefined,
      });

      setResult(response);
      if (onUsageChange) onUsageChange();
    } catch (err: any) {
      if (onUsageChange) onUsageChange(); // Refetch usage in case of refund

      if (err instanceof ApiProblemError) {
        if (err.status === 429) {
          setIsQuotaExceeded(true);
          setErrorMessage(err.detail || 'Analyses usage limit reached.');
        } else if (err.status === 422 && (err.type?.includes('hallucination') || err.detail?.includes('HALLUCINATION_DETECTED'))) {
          setIsHallucination(true);
          setErrorMessage(
            'The rewrite was rejected because it contained facts not found in your resume; you were not charged.'
          );
        } else if (
          err.status === 503 ||
          err.status === 408 ||
          err.detail?.toLowerCase().includes('unavailable') ||
          err.detail?.toLowerCase().includes('timeout') ||
          err.detail?.toLowerCase().includes('timed out')
        ) {
          setIsUnavailable(true);
          setErrorMessage('AI bullet rewriter timed out or is currently unavailable. Please try again.');
        } else {
          setErrorMessage(err.detail || 'Failed to rewrite bullet. Please try again.');
        }
      } else if (
        err?.message?.toLowerCase().includes('timeout') ||
        err?.message?.toLowerCase().includes('timed out')
      ) {
        setIsUnavailable(true);
        setErrorMessage('AI bullet rewriter timed out. Please try again.');
      } else {
        setErrorMessage(err?.message || 'An unexpected error occurred.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = async (text: string, index: number) => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        setCopiedIndex(index);
        setTimeout(() => setCopiedIndex(null), 3000);
      }
    } catch {
      // Fallback for clipboard
    }
  };

  return (
    <section aria-labelledby="bullet-editor-heading" id="bullet-editor" className="jump-target panel panel-pad">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id="bullet-editor-heading" className="panel-title">
          Improve a Resume Bullet
        </h2>
        {analysesMeter && (
          <p className="text-sm text-muted-foreground">
            Analyses:{' '}
            <span className="font-semibold text-foreground">
              {analysesMeter.limit === null
                ? 'Unlimited'
                : `${analysesMeter.used} / ${analysesMeter.limit} used (${Math.max(0, analysesMeter.limit - analysesMeter.used)} remaining)`}
            </span>
          </p>
        )}
      </div>
      <p className="mt-1 text-muted-foreground">
        Get stronger versions of one bullet point, written only from facts already in your resume.
      </p>

      <div className="mt-5 space-y-5">
        {bullets.length > 0 && !useCustom ? (
          <div>
            <label htmlFor={bulletSelectId} className="field-label">
              Select an experience bullet from your resume:
            </label>
            <select
              id={bulletSelectId}
              value={selectedBullet}
              onChange={(e) => setSelectedBullet(e.target.value)}
              className="field"
            >
              {bullets.map((b, idx) => (
                <option key={idx} value={b}>
                  {b.length > 90 ? `${b.slice(0, 90)}...` : b}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                setUseCustom(true);
                setCustomBullet(selectedBullet);
              }}
              className="text-link focus-ring min-h-[44px] text-sm"
            >
              Or paste a line yourself
            </button>
          </div>
        ) : (
          <div>
            <label htmlFor={bulletSelectId} className="field-label">
              Experience bullet (must be an exact substring of your resume):
            </label>
            <textarea
              id={bulletSelectId}
              rows={3}
              value={customBullet}
              onChange={(e) => setCustomBullet(e.target.value)}
              placeholder="Paste the exact line from your resume"
              className="field leading-relaxed"
            />
            {bullets.length > 0 && (
              <button
                type="button"
                onClick={() => setUseCustom(false)}
                className="text-link focus-ring min-h-[44px] text-sm"
              >
                Choose from my resume instead
              </button>
            )}
          </div>
        )}

        <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
          <div>
            <label htmlFor={targetSkillId} className="field-label">
              Target Skill (Optional):
            </label>
            <input
              id={targetSkillId}
              type="text"
              maxLength={100}
              value={targetSkill}
              onChange={(e) => setTargetSkill(e.target.value)}
              placeholder="e.g. Distributed Systems, PostgreSQL"
              className="field"
            />
          </div>
          <div>
            <label htmlFor={jobIdSelectId} className="field-label">
              Target Job Description (Optional context):
            </label>
            <select
              id={jobIdSelectId}
              value={selectedJobId}
              onChange={(e) => setSelectedJobId(e.target.value)}
              className="field"
            >
              <option value="">None (Resume context only)</option>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title} at {j.company}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button
            onClick={handleRewrite}
            disabled={!activeBullet}
            isLoading={isLoading}
            loadingText="Rewriting and Verifying Facts..."
          >
            Rewrite Bullet (1 Analysis Credit)
          </Button>
        </div>
      </div>

      <div aria-live="polite" className="mt-4 empty:hidden">
        {isQuotaExceeded && (
          <Notice tone="warn" role="alert" title="Usage Limit Exceeded">
            You have reached your analyses limit. Upgrade your plan or wait for your cycle reset.
          </Notice>
        )}
        {isHallucination && (
          <Notice tone="warn" role="alert" title="Factual Verification Guard Triggered">
            {errorMessage}
          </Notice>
        )}
        {isUnavailable && (
          <Notice tone="info" role="alert" title="AI Rewriter Unavailable">
            <span className="block">{errorMessage}</span>
            <button type="button" onClick={handleRewrite} className="text-link focus-ring min-h-[44px]">
              Retry
            </button>
          </Notice>
        )}
        {!isQuotaExceeded && !isHallucination && !isUnavailable && errorMessage && (
          <Notice tone="error" role="alert" title="Error">
            {errorMessage}
          </Notice>
        )}
      </div>

      {result && result.options && result.options.length > 0 && (
        <div className="rise-in mt-8 border-t border-border pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-bold tracking-tight">Suggested Rewrites ({result.options.length})</h3>
            <span className="chip chip-shown">Uses only facts from your resume</span>
          </div>

          <p className="mt-3 text-sm font-semibold text-muted-foreground">Original Bullet</p>
          <p className="mt-1 max-w-[75ch] leading-relaxed">{result.originalBullet}</p>

          <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
            <span className="sr-only">Diff Legend:</span>
            <ins className={ADDED}>+ Added words (underlined)</ins>
            <del className={REMOVED}>- Removed words (strikethrough)</del>
          </p>

          <div className="mt-2 divide-y divide-border">
            {result.options.map((opt, idx) => {
              const diffTokens = computeWordDiff(result.originalBullet, opt.text);
              const isAccepted = acceptedRewrites[result.originalBullet] === opt.text;

              return (
                <div key={idx} className="py-5 last:pb-0">
                  <h4 className="text-sm font-bold">Option {idx + 1}</h4>
                  <p className="mt-1.5 max-w-[75ch] text-[1.0625rem] leading-loose">
                    {diffTokens.map((token, tIdx) =>
                      token.type === 'added' ? (
                        <ins key={tIdx} className={ADDED}>
                          {token.text}
                        </ins>
                      ) : token.type === 'removed' ? (
                        <del key={tIdx} className={REMOVED}>
                          {token.text}
                        </del>
                      ) : (
                        <span key={tIdx}>{token.text}</span>
                      )
                    )}
                  </p>

                  {opt.evidenceSpans && opt.evidenceSpans.length > 0 && (
                    <div className="mt-3 text-sm">
                      <span className="font-semibold">Grounded Evidence in Source Resume:</span>
                      <ul className="mt-1 space-y-1 text-muted-foreground">
                        {opt.evidenceSpans.map((span, sIdx) => (
                          <li key={sIdx} className="flex items-start gap-2">
                            <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={3} aria-hidden="true" />
                            <span>
                              &ldquo;{span.quote}&rdquo;{' '}
                              <span>
                                [chars {span.startChar}–{span.endChar}]
                              </span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                    {onAccept && (
                      <Button
                        variant={isAccepted ? 'primary' : 'secondary'}
                        size="sm"
                        onClick={() => onAccept(result.originalBullet, opt.text)}
                        aria-pressed={isAccepted}
                        leftIcon={isAccepted ? <Check className="h-4 w-4" strokeWidth={3} /> : undefined}
                      >
                        {isAccepted ? 'Used in export' : 'Use in exported resume'}
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleCopy(opt.text, idx)}
                      leftIcon={copiedIndex === idx ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    >
                      {copiedIndex === idx ? 'Copied to Clipboard!' : 'Copy Rewritten Bullet'}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
