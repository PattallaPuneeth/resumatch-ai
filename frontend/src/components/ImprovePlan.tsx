import React from 'react';
import type { TwoModeResult } from '@/lib/apiClient';

type Fix = NonNullable<TwoModeResult['improve']>[number];

const STATUS: Record<string, string> = {
  missing: 'Not in your resume',
  'only listed': 'Only listed',
  'close skill': 'You have something close',
  unclear: 'Not clear',
  years: 'Years',
};

/** One fix for each requirement the resume does not show, must-haves first. */
export function ImprovePlan({ items }: { items: TwoModeResult['improve'] }) {
  // Older saved results have no plan.
  const fixes = (Array.isArray(items) ? items : []).filter(
    (f): f is Fix => Boolean(f) && typeof f.need === 'string' && typeof f.do === 'string',
  );
  if (fixes.length === 0) return null;
  return (
    <div data-testid="improve-plan" className="panel panel-pad">
      <h3 className="text-lg font-bold">How to improve your resume for this job</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Start at the top. Add only what is true about you.
      </p>
      <ol className="mt-2 divide-y divide-border">
        {fixes.map((f, i) => (
          <li key={`${i}-${f.need}`} className="max-w-[70ch] py-4 [overflow-wrap:anywhere]">
            <p className="font-bold">
              {i + 1}. {f.need}
              <span className="font-medium text-muted-foreground">
                {' '}
                ({f.priority}
                {STATUS[f.status] ? `, ${STATUS[f.status].toLowerCase()}` : ''})
              </span>
            </p>
            <p className="mt-1.5 text-muted-foreground">Now: {f.now}</p>
            <p className="mt-1.5 leading-relaxed">Do this: {f.do}</p>
            <p className="mt-1.5 text-sm text-muted-foreground">Where: {f.where}</p>
            {f.example && (
              <p className="mt-2 rounded-md border border-border px-3 py-2 text-sm">
                Example line (fill in the blanks): {f.example}
              </p>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
