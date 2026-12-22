'use client';

import React from 'react';
import type { MatchExplanation } from '@/lib/apiClient';

const STATUS_TEXT = {
  meets: { label: 'Meets the experience asked for', tone: 'chip-shown' },
  close: { label: 'A little short on experience', tone: 'chip-warn' },
  below: { label: 'Well short of the experience asked for', tone: 'chip-warn' },
} as const;

function years(n: number): string {
  if (n < 1) return 'under a year';
  const rounded = Math.round(n);
  return `about ${rounded} year${rounded === 1 ? '' : 's'}`;
}

/** Experience asked for vs shown on the resume. Shown for context; it does not change the score. */
export function SeniorityFit({ seniority }: { seniority?: MatchExplanation['seniority'] }) {
  if (!seniority || seniority.status === 'unknown' || seniority.requiredYears === null) return null;
  const status = STATUS_TEXT[seniority.status];
  return (
    <div className="mt-6 border-t border-border pt-4" data-testid="seniority-fit">
      <h4 className="text-sm font-semibold">Experience</h4>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-2">
        <span>
          Job asks for {seniority.requiredYears}+ years
          {seniority.jobLevel ? ` (${seniority.jobLevel} role)` : ''}; your resume shows {years(seniority.resumeYears)}.
        </span>
        <span className={`chip ${status.tone}`}>{status.label}</span>
      </div>
      <p className="mt-1.5 text-sm text-muted-foreground">Shown for context. It does not change the match score.</p>
    </div>
  );
}
