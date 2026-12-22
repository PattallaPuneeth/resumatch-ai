'use client';

import React from 'react';
import { ImprovementsResponse } from '@/lib/apiClient';
import { Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';

interface ModeAResultsProps {
  data: ImprovementsResponse;
  className?: string;
  onFixBullet?: (bullet: string) => void;
}

function findingLabel(type: string, message: string): string {
  const t = type?.toUpperCase() || '';
  const m = message?.toLowerCase() || '';
  if (t === 'NO_ACTION_VERB' || m.includes('action verb')) return 'Action Verb Needed';
  if (t === 'MISSING_SECTION' || m.includes('missing standard')) return 'Format Warning';
  if (t === 'WEAK_PHRASE' || m.includes('weak phrase')) return 'Weak Phrase';
  if (t === 'OVERLY_LONG_BULLET' || m.includes('long')) return 'Length Warning';
  if (t === 'NO_METRIC_OR_NUMBER' || m.includes('metric') || m.includes('number') || m.includes('quantif')) {
    return 'Impact / Metric Needed';
  }
  if (t === 'REPEATED_OPENING_VERB' || m.includes('repeat')) return 'Repetition';
  return 'Format Warning';
}

export function ModeAResults({ data, className = '', onFixBullet }: ModeAResultsProps) {
  return (
    <div data-testid="mode-a-results" className={`space-y-5 ${className}`}>
      <h2 className="font-display px-1 text-2xl sm:text-3xl">Your resume check</h2>

      {data.llmStatus === 'UNAVAILABLE' ? (
        <Notice data-testid="llm-unavailable-notice" title="AI explanation unavailable, showing deterministic results">
          Only the written summary is missing right now. Your findings and role suggestions below are complete.
        </Notice>
      ) : (
        data.explanation && (
          <section
            aria-labelledby="ai-summary-heading"
            data-testid="mode-a-llm-explanation"
            className="rounded-2xl bg-agree p-5 sm:p-6"
          >
            <h3 id="ai-summary-heading" className="panel-title">
              Summary and next steps
            </h3>
            <p className="mt-2 max-w-[70ch] text-[1.0625rem] leading-relaxed">{data.explanation.summary}</p>
            {data.explanation.prioritizedNextSteps && data.explanation.prioritizedNextSteps.length > 0 && (
              <ol className="mt-4 max-w-[70ch] list-decimal space-y-1.5 pl-5 font-medium leading-relaxed marker:font-bold">
                {data.explanation.prioritizedNextSteps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            )}
          </section>
        )
      )}

      {data.contentFindings && data.contentFindings.length > 0 && (
        <section
          aria-labelledby="content-findings-heading"
          data-testid="content-findings-section"
          id="result-findings"
          className="jump-target panel panel-pad"
        >
          <h3 id="content-findings-heading" className="panel-title">
            Lines to fix ({data.contentFindings.length})
          </h3>
          <div className="mt-2 divide-y divide-border">
            {data.contentFindings.map((finding, idx) => (
              <div
                key={`finding-${idx}`}
                data-testid={`content-finding-${idx}`}
                className="flex flex-col gap-3 py-4 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-6"
              >
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <span className="chip chip-warn">{findingLabel(finding.type, finding.message)}</span>
                  <p className="mt-1.5 font-bold">{finding.message}</p>
                  {finding.quote && (
                    <p className="mt-1 whitespace-pre-wrap leading-relaxed text-muted-foreground">
                      &ldquo;{finding.quote}&rdquo;
                    </p>
                  )}
                  {finding.endChar > finding.startChar && (
                    <span
                      data-testid={`content-finding-span-${idx}`}
                      className="mt-1 block text-sm text-muted-foreground"
                      title={`Offset characters ${finding.startChar} to ${finding.endChar} in canonical resume text`}
                    >
                      chars {finding.startChar}–{finding.endChar}
                    </span>
                  )}
                </div>
                {finding.quote && onFixBullet && (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="shrink-0 self-start"
                    onClick={() => onFixBullet(finding.quote)}
                    leftIcon={<Wand2 className="h-4 w-4" />}
                  >
                    Fix with AI
                  </Button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {data.suggestedRoles && data.suggestedRoles.length > 0 && (
        <section
          aria-labelledby="suggested-roles-heading"
          data-testid="suggested-roles-section"
          id="result-roles"
          className="jump-target panel panel-pad"
        >
          <h3 id="suggested-roles-heading" className="panel-title">
            Roles that fit your experience ({data.suggestedRoles.length})
          </h3>
          <div className="mt-2 divide-y divide-border">
            {data.suggestedRoles.map((role, idx) => (
              <div
                key={role.title}
                data-testid={`suggested-role-${idx}`}
                className="flex items-start justify-between gap-4 py-4 last:pb-0"
              >
                <div className="min-w-0">
                  <h4 className="font-bold">{role.title}</h4>
                  {role.matchedSkills && role.matchedSkills.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <span className="sr-only">Matched skills:</span>
                      {role.matchedSkills.slice(0, 4).map((s) => (
                        <span key={s} className="chip chip-shown">
                          {s}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <span
                  data-testid={`role-score-${idx}`}
                  title="How close this role is to your resume"
                  className="text-lg font-extrabold"
                >
                  {role.similarityScore}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
