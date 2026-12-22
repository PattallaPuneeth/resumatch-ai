'use client';

import React from 'react';
import Link from 'next/link';
import { AnalysisResult, MatchResult } from '@/lib/apiClient';
import { MatchVisualizer } from '@/components/MatchVisualizer';
import { TwoModePanel } from '@/components/TwoModePanel';
import { Notice } from '@/components/ui/Notice';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Check, Plus } from 'lucide-react';

interface ModeBResultsProps {
  analysis: AnalysisResult;
  matchResult: MatchResult | null;
  className?: string;
}

const BAND_DESCRIPTIONS: Record<string, string> = {
  'Good Fit': 'Your resume covers most of what this job asks for.',
  'Potential Fit': 'You meet some of what this job asks for; check the gaps below.',
  'No Fit': 'Your resume is missing much of what this job asks for.',
};

/** With two readings on screen, the older score is kept only as a folded-away reference so the page has one verdict. */
function OldScoreWrap({ fold, children }: { fold: boolean; children: React.ReactNode }) {
  if (!fold) return <div className="panel panel-pad">{children}</div>;
  return (
    <details data-testid="older-score" className="disclosure panel panel-pad">
      <summary className="focus-ring font-bold">
        Older score (reference only, can differ from the readings)
        <Plus className="disclosure-icon h-5 w-5" aria-hidden="true" />
      </summary>
      <div className="mt-4">{children}</div>
    </details>
  );
}

export function ModeBResults({ analysis, matchResult, className = '' }: ModeBResultsProps) {
  const result = analysis.result || {};
  const item1Result = matchResult?.item1Result ?? null;
  const isNewMatch = matchResult !== null;
  const matchScore = isNewMatch
    ? (item1Result?.score ?? null)
    : (result.match_score ?? analysis.score);
  const verdictBand = isNewMatch
    ? item1Result?.verdict ?? null
    : result.verdict_band ||
      (typeof matchScore !== 'number'
        ? 'medium'
        : matchScore >= 70
          ? 'strong'
          : matchScore >= 40
            ? 'medium'
            : 'weak');

  const twoMode = item1Result?.twoMode ?? null;

  const verdictConfig = {
    strong: {
      label: 'Strong Match',
      description: 'Your resume and this job overlap on most of the skills and experience that matter.',
    },
    medium: {
      label: 'Moderate Match',
      description: 'You meet core requirements but have noticeable gaps in the secondary ones.',
    },
    weak: {
      label: 'Low Match / Gap',
      description: 'Look at the missing keywords and experience gaps below first.',
    },
  }[verdictBand as 'strong' | 'medium' | 'weak'] || {
    label: verdictBand || (item1Result?.verdict_withheld ? 'Verdict withheld' : 'No score available'),
    description:
      item1Result?.withheld_reason ||
      (typeof matchScore === 'number'
        ? BAND_DESCRIPTIONS[String(verdictBand)] || 'See the score, the skills you match and the gaps below.'
        : 'This match has no score.'),
  };

  const score = (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-8">
      {typeof matchScore === 'number' ? (
        <div className="w-full shrink-0 sm:w-56">
          <div className="flex items-baseline gap-3">
            <div data-testid="mode-b-match-score" className="font-display text-5xl">
              {matchScore}%
            </div>
            <span data-testid="mode-b-verdict-band" className="font-bold">
              {verdictConfig.label}
            </span>
          </div>
          <ProgressBar value={matchScore} label={twoMode ? 'Older score' : 'Match score'} hideLabel className="mt-3" />
        </div>
      ) : (
        <div className="shrink-0">
          <p data-testid="mode-b-match-score" className="text-2xl font-extrabold tracking-tight">
            Not scored
          </p>
          <p data-testid="item1-no-score" className="text-sm text-muted-foreground">
            No match score.{' '}
            <span data-testid="mode-b-verdict-band">{verdictConfig.label}</span>
          </p>
        </div>
      )}
      {!twoMode && (
        <div className="space-y-2 leading-relaxed">
          <p>{verdictConfig.description}</p>
          {item1Result && (
            <p data-testid="item1-confidence" className="text-sm text-muted-foreground">
              Confidence: {item1Result.confidence}
              {item1Result.score_range && (
                <>
                  . Likely range {item1Result.score_range[0]}–{item1Result.score_range[1]}
                </>
              )}
            </p>
          )}
          {item1Result?.tier === 'Tentative' && (
            <p data-testid="item1-tentative" className="text-sm font-medium text-highlight-foreground">
              Tentative result
              {item1Result.band_range
                ? item1Result.band_range[0] === item1Result.band_range[1]
                  ? `: ${item1Result.band_range[0]}`
                  : `: ${item1Result.band_range[0]} to ${item1Result.band_range[1]}`
                : ''}
              {item1Result.confidence_reasons && item1Result.confidence_reasons.length > 0
                ? ` (${item1Result.confidence_reasons[item1Result.confidence_reasons.length - 1]})`
                : ''}
            </p>
          )}
          {item1Result?.role_fit?.note && (
            <p data-testid="item1-role-fit" className="text-sm">
              {item1Result.role_fit.note}
            </p>
          )}
          {item1Result?.signals && item1Result.signals.must_haves_missing.length > 0 && (
            <p data-testid="item1-must-haves" className="text-sm">
              Required items not evidenced on the resume: {item1Result.signals.must_haves_missing.join('; ')}
            </p>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div data-testid="mode-b-results" className={`space-y-5 ${className}`}>
      <section aria-labelledby="mode-b-overview-heading" id="result-overview" className="jump-target space-y-5">
        <div className="px-1">
          <h2 id="mode-b-overview-heading" className="font-display text-2xl sm:text-3xl">
            Your match with this job
          </h2>
          {twoMode && (
            <>
              <p className="mt-2 text-muted-foreground">
                Two readings of the same facts. Pick the one that fits this job.
              </p>
              <p data-testid="header-two-modes" className="sr-only">
                Strict reader: {twoMode.strict} · Non-strict reader: {twoMode.non_strict}.
              </p>
            </>
          )}
        </div>

        {isNewMatch && !twoMode && (
          <Notice
            tone="warn"
            data-testid="readings-unavailable"
            role="status"
            title="The strict and non-strict readings are not available for this match."
          >
            The AI step did not finish (for example the service is busy or has no quota). The score below is the older
            score only and can be less reliable. Try the match again in a few minutes.{' '}
            <Link href="/rules" className="text-link focus-ring">
              Read the guidelines
            </Link>{' '}
            to see what the two readings are.
          </Notice>
        )}

        {twoMode && <TwoModePanel twoMode={twoMode} />}
        {!twoMode && <OldScoreWrap fold={false}>{score}</OldScoreWrap>}
      </section>

      <MatchVisualizer matchResult={matchResult} />

      {item1Result?.gaps && item1Result.gaps.length > 0 && (
        <section data-testid="item1-gaps" className="panel panel-pad">
          <h3 className="panel-title">What would raise {twoMode ? 'the older' : 'this'} score</h3>
          <ul className="mt-2 divide-y divide-border">
            {item1Result.gaps.map((gap, index) => (
              <li key={index} className="py-3 leading-relaxed last:pb-0">
                <span className="font-bold">{gap.requirement}</span>{' '}
                <span className="text-sm text-muted-foreground">(about +{gap.points_if_closed} points)</span>: {gap.tip}
              </li>
            ))}
          </ul>
        </section>
      )}

      {item1Result?.confirm && item1Result.confirm.length > 0 && (
        <section data-testid="item1-confirm" className="panel panel-pad">
          <h3 className="panel-title">Please confirm</h3>
          <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed">
            {item1Result.confirm.map((item, index) => (
              <li key={index}>
                {item.requirement}: {item.reason}
              </li>
            ))}
          </ul>
        </section>
      )}

      {analysis.llmStatus === 'UNAVAILABLE' ? (
        <Notice
          data-testid="llm-unavailable-notice"
          title="AI explanation unavailable, showing deterministic results"
        >
          The comparison above is complete. Only the extra written summary is missing right now.
        </Notice>
      ) : (
        result.summary && (
          <section aria-labelledby="summary-heading" data-testid="mode-b-summary-card" className="panel panel-pad">
            <h3 id="summary-heading" className="panel-title">
              AI summary
            </h3>
            <p className="mt-2 max-w-[70ch] leading-relaxed">{result.summary}</p>
            <p className="mt-2 text-sm text-muted-foreground">Extra reading only. It does not change the result above.</p>
          </section>
        )
      )}

      {((result.gaps && result.gaps.length > 0) ||
        (result.prioritized_improvements && result.prioritized_improvements.length > 0)) && (
        <section
          aria-labelledby="improvements-heading"
          data-testid="improvements-section"
          id="result-fixes"
          className="jump-target panel panel-pad"
        >
          <h3 id="improvements-heading" className="panel-title">
            What to fix first
          </h3>
          {result.prioritized_improvements && result.prioritized_improvements.length > 0 && (
            <div className="mt-2 divide-y divide-border">
              {result.prioritized_improvements.map((imp, idx) => {
                const action = typeof imp === 'string' ? imp : imp.action;
                const priority = typeof imp === 'string' ? idx + 1 : imp.priority;
                const evidence = typeof imp === 'string' ? null : imp.evidence;
                const reason = typeof imp === 'string' ? null : imp.reason;
                return (
                  <div
                    key={`imp-${idx}`}
                    data-testid={`improvement-item-${idx}`}
                    className="grid grid-cols-[2.5rem_1fr] py-4 leading-relaxed [overflow-wrap:anywhere]"
                  >
                    <span className="text-xl font-extrabold text-primary">#{priority}</span>
                    <div className="space-y-1">
                      <p className="font-bold">{action}</p>
                      {reason && <p className="text-sm text-muted-foreground">Why: {reason}</p>}
                      {evidence && <Quote label="Evidence: " text={evidence} />}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {result.gaps && result.gaps.length > 0 && (
            <div className="border-t border-border pt-4">
              <h4 className="font-bold">Detailed experience gaps</h4>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 leading-relaxed">
                {result.gaps.map((gap, gIdx) => (
                  <li key={gIdx} data-testid={`gap-item-${gIdx}`}>
                    {typeof gap === 'string' ? gap : gap.gap}
                    {typeof gap !== 'string' && gap.recommendation && (
                      <span className="text-muted-foreground"> ({gap.recommendation})</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {result.strengths && result.strengths.length > 0 && (
        <section aria-labelledby="strengths-heading" data-testid="strengths-section" className="panel panel-pad">
          <h3 id="strengths-heading" className="panel-title">
            Strengths to keep ({result.strengths.length})
          </h3>
          <div className="mt-2 divide-y divide-border">
            {result.strengths.map((str, idx) => {
              const claim = typeof str === 'string' ? str : str.claim;
              const evidence = typeof str === 'string' ? null : str.evidence;
              return (
                <div
                  key={`strength-${idx}`}
                  data-testid={`strength-item-${idx}`}
                  className="flex gap-3 py-4 leading-relaxed [overflow-wrap:anywhere] last:pb-0"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-agree">
                    <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 space-y-1">
                    <p className="font-bold">{claim}</p>
                    {evidence && <Quote text={evidence} />}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {twoMode && <OldScoreWrap fold>{score}</OldScoreWrap>}

      <details data-testid="how-to-read-helper" className="disclosure panel panel-pad">
        <summary className="focus-ring font-bold">
          How to read these results
          <Plus className="disclosure-icon h-5 w-5" aria-hidden="true" />
        </summary>
        <div className="mt-3 max-w-[70ch] space-y-3 leading-relaxed text-muted-foreground">
          <p>
            The readings and the score compare your resume with the job description. The search details (keywords,
            meaning, passages) show how we found the matching parts and do not change that result. When we are not sure,
            the score is shown as a range or the verdict is held back.
          </p>
          {item1Result?.limitations && item1Result.limitations.length > 0 && (
            <div data-testid="item1-limitations">
              <h4 className="font-bold text-foreground">Limits of the {twoMode ? 'older ' : ''}score</h4>
              <ul className="mt-1.5 list-disc space-y-1 pl-5">
                {item1Result.limitations.map((limitation, index) => (
                  <li key={index}>{limitation}</li>
                ))}
              </ul>
              <p className="mt-2">{item1Result.guidance}</p>
            </div>
          )}
        </div>
      </details>
    </div>
  );
}

function Quote({ text, label = '' }: { text: string; label?: string }) {
  return (
    <blockquote className="text-sm text-muted-foreground">
      {label}&ldquo;{text}&rdquo;
    </blockquote>
  );
}
