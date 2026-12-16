'use client';

import React from 'react';
import Link from 'next/link';
import type { FitBand, TwoModeResult } from '@/lib/apiClient';

const BAND_STYLE: Record<FitBand, string> = {
  'Good Fit': 'bg-emerald-50 text-emerald-800 border-emerald-300',
  'Potential Fit': 'bg-amber-50 text-amber-800 border-amber-300',
  'No Fit': 'bg-rose-50 text-rose-800 border-rose-300',
};

function BandCard({ title, hint, band, testId }: { title: string; hint: string; band: FitBand; testId: string }) {
  return (
    <div data-testid={testId} className={`flex-1 rounded-lg border p-4 ${BAND_STYLE[band]}`}>
      <p className="text-[11px] font-semibold uppercase tracking-wide">{title}</p>
      <p className="text-xl font-extrabold">{band}</p>
      <p className="text-xs mt-1">{hint}</p>
    </div>
  );
}

export function TwoModePanel({ twoMode }: { twoMode: TwoModeResult }) {
  const { strict, non_strict: lenient, fit, explanation: ex, requirements } = twoMode;
  const isShown = (r: TwoModeResult['requirements'][number]) =>
    r.evidence_level === 'owned' || r.evidence_level === 'used' || Boolean(r.accepted_alternative);
  const shown = requirements.filter(isShown);
  const notShown = requirements.filter((r) => !isShown(r));
  const agree = strict === lenient;

  return (
    <section data-testid="two-mode-panel" aria-label="Strict and non-strict reading" className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3">
        <BandCard testId="band-strict" title="Strict reader" band={strict} hint="Every must-have has to be shown in the resume." />
        <BandCard
          testId="band-lenient"
          title="Non-strict reader"
          band={lenient}
          hint="Accepts people who can learn the missing parts quickly."
        />
      </div>
      {agree && <p className="text-xs text-slate-600">Both readers agree.</p>}
      <p data-testid="rules-link" className="text-xs text-slate-700">
        You decide which reading fits this job.{' '}
        <Link href="/rules" className="font-semibold text-primary underline">Read the rules</Link> for when to use each one.
      </p>

      <p data-testid="fit-meter" className="text-sm font-semibold text-foreground">
        {fit.core_total === 0 && fit.other_total === 0
          ? 'The job names no concrete requirements, so we cannot count what is shown.'
          : <>
              {fit.core_total > 0 && <>Core requirements shown: {fit.core_shown} of {fit.core_total}
                {fit.core_only_listed > 0 && <> (plus {fit.core_only_listed} only listed)</>}</>}
              {fit.core_total > 0 && fit.other_total > 0 && ' · '}
              {fit.other_total > 0 && <>Other requirements shown: {fit.other_shown} of {fit.other_total}</>}
            </>}
      </p>
      {twoMode.confidence === 'low' && (
        <p data-testid="two-mode-low-confidence" className="text-xs text-amber-800">
          Low confidence: several resume quotes could not be confirmed, so treat this reading with care.
        </p>
      )}
      {twoMode.confidence === 'medium' && (
        <p className="text-xs text-slate-600">Repeat checks gave slightly different answers.</p>
      )}

      {ex && (
        <div className="space-y-2 text-sm text-slate-800">
          <p data-testid="two-mode-summary">{ex.summary}</p>
          {ex.strict_reader && <p><strong>Strict:</strong> {ex.strict_reader}</p>}
          {ex.lenient_reader && <p><strong>Non-strict:</strong> {ex.lenient_reader}</p>}
        </div>
      )}

      {shown.length > 0 && (
        <div data-testid="two-mode-shown">
          <h3 className="text-sm font-bold">Shown in your resume</h3>
          <ul className="text-sm space-y-1 mt-1">
            {shown.map((r) => (
              <li key={r.need}>
                {r.need}{r.core ? ' (core)' : ''}:{' '}
                {r.evidence_level === 'owned' || r.evidence_level === 'used'
                  ? <span className="italic text-slate-600">&ldquo;{r.quote}&rdquo;</span>
                  : `accepted alternative: ${r.accepted_alternative}`}
              </li>
            ))}
          </ul>
        </div>
      )}

      {notShown.length > 0 && (
        <div data-testid="two-mode-not-shown">
          <h3 className="text-sm font-bold">Not shown</h3>
          <ul className="text-sm space-y-1 mt-1">
            {notShown.map((r) => (
              <li key={r.need}>
                {r.need}{r.core ? ' (core)' : ''}:{' '}
                {r.quote_verified === false
                  ? 'could not confirm'
                  : r.evidence_level === 'mentioned' ? 'only listed, not shown in use' : 'not found'}
                {r.close_skill ? ` (close skill: ${r.close_skill})` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}

      {ex?.one_change && (
        <p data-testid="two-mode-one-change" className="text-sm">
          <strong>One change that could raise your band:</strong> {ex.one_change}
        </p>
      )}
      {ex && ex.tips.length > 0 && (
        <ul className="text-sm list-disc pl-5">
          {ex.tips.slice(0, 3).map((t) => <li key={t}>{t}</li>)}
        </ul>
      )}

      <p data-testid="two-mode-not-checked" className="text-xs text-slate-600">
        What we could not check: {ex?.not_checked ?? twoMode.eligibility_note}
      </p>
      <p className="text-[11px] text-slate-500">Two readings, not a promise of an interview.</p>
    </section>
  );
}
