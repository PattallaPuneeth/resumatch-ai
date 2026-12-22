'use client';

import React from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { BandScale } from '@/components/ui/BandScale';
import { Notice } from '@/components/ui/Notice';
import type { FitBand, TwoModeResult } from '@/lib/apiClient';

const BANDS: FitBand[] = ['No Fit', 'Potential Fit', 'Good Fit'];

type Requirement = TwoModeResult['requirements'][number];

function Reading({
  title,
  hint,
  band,
  reason,
  testId,
  className,
}: {
  title: string;
  hint: string;
  band: FitBand;
  reason?: string;
  testId: string;
  className: string;
}) {
  return (
    <div data-testid={testId} className={`min-w-0 p-5 sm:p-6 ${className}`}>
      <h3 className="font-semibold">{title}</h3>
      <p className="font-display mt-1 text-[2rem] sm:text-[2.35rem]">{band}</p>
      <BandScale band={band} className="mt-3" />
      <p className="mt-4 leading-relaxed">{reason ?? hint}</p>
    </div>
  );
}

/** One square per requirement, filled when the resume shows it. The count is always written beside it. */
function Pips({ shown, total }: { shown: number; total: number }) {
  if (total <= 0 || total > 16) return null;
  return (
    <span className="flex flex-wrap gap-1" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`h-4 w-4 rounded-[4px] ${i < shown ? 'bg-agree' : 'border-2 border-dashed border-input'}`}
        />
      ))}
    </span>
  );
}

const EMPTY_FIT: TwoModeResult['fit'] = {
  core_total: 0,
  core_shown: 0,
  core_only_listed: 0,
  other_total: 0,
  other_shown: 0,
  could_not_confirm: 0,
};

const isBand = (b: unknown): b is FitBand => typeof b === 'string' && (BANDS as string[]).includes(b);

/**
 * Results saved by older versions, or a reply the server could not fully check, can miss
 * fields or carry the wrong type. Fill safe defaults so the page still shows what it can
 * instead of crashing the whole analysis view.
 */
function safeTwoMode(twoMode: TwoModeResult) {
  const requirements = (Array.isArray(twoMode.requirements) ? twoMode.requirements : []).filter(
    (r): r is TwoModeResult['requirements'][number] =>
      Boolean(r) && typeof r === 'object' && typeof r.need === 'string',
  );
  const fit = { ...EMPTY_FIT };
  if (twoMode.fit && typeof twoMode.fit === 'object') {
    for (const k of Object.keys(EMPTY_FIT) as Array<keyof typeof EMPTY_FIT>) {
      const v = twoMode.fit[k];
      if (typeof v === 'number' && Number.isFinite(v)) fit[k] = v;
    }
  }
  const rawEx = twoMode.explanation && typeof twoMode.explanation === 'object' ? twoMode.explanation : null;
  const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v : undefined);
  const ex = rawEx
    ? {
        summary: text(rawEx.summary) ?? '',
        strict_reader: text(rawEx.strict_reader),
        lenient_reader: text(rawEx.lenient_reader),
        one_change: text(rawEx.one_change),
        not_checked: text(rawEx.not_checked),
        tips: Array.isArray(rawEx.tips) ? rawEx.tips.filter((t): t is string => typeof t === 'string') : [],
      }
    : null;
  return {
    strict: isBand(twoMode.strict) ? twoMode.strict : 'No Fit',
    lenient: isBand(twoMode.non_strict) ? twoMode.non_strict : 'No Fit',
    bandsKnown: isBand(twoMode.strict) && isBand(twoMode.non_strict),
    requirements,
    fit,
    ex,
  };
}

export function TwoModePanel({ twoMode }: { twoMode: TwoModeResult }) {
  const { strict, lenient, bandsKnown, fit, ex, requirements } = safeTwoMode(twoMode);
  if (!bandsKnown) {
    return (
      <section data-testid="two-mode-panel" aria-label="Strict and non-strict reading">
        <p data-testid="two-mode-unreadable" className="panel panel-pad">
          This reading could not be shown. Please run the analysis again.
        </p>
      </section>
    );
  }
  const isShown = (r: Requirement) =>
    r.evidence_level === 'owned' || r.evidence_level === 'used' || Boolean(r.accepted_alternative);
  const shown = requirements.filter(isShown);
  const notShown = requirements.filter((r) => !isShown(r));
  const distance = Math.abs(BANDS.indexOf(strict) - BANDS.indexOf(lenient));

  return (
    <section data-testid="two-mode-panel" aria-label="Strict and non-strict reading" className="space-y-5">
      {/* Two inks. How much they overlap is how much the two readers agree. */}
      <div
        className={`grid overflow-hidden rounded-2xl ${
          distance === 0
            ? 'md:grid-cols-[1fr_minmax(8rem,0.42fr)_1fr]'
            : distance === 1
              ? 'md:grid-cols-[1fr_2.5rem_1fr]'
              : 'md:grid-cols-2'
        }`}
      >
        <Reading
          testId="band-strict"
          title="Strict reader"
          band={strict}
          hint="Every must-have has to be shown in the resume."
          reason={ex?.strict_reader}
          className="ink-from-left bg-strict"
        />
        {distance === 0 && (
          <p className="flex items-center justify-center bg-agree px-4 py-4 text-center text-lg font-bold leading-snug">
            Both readers agree
          </p>
        )}
        {distance === 1 && <div className="h-7 bg-agree md:h-auto" aria-hidden="true" />}
        <Reading
          testId="band-lenient"
          title="Non-strict reader"
          band={lenient}
          hint="Accepts people who can learn the missing parts quickly."
          reason={ex?.lenient_reader}
          className="ink-from-right bg-lenient"
        />
      </div>

      <div className="panel panel-pad space-y-5">
        <div data-testid="fit-meter">
          {fit.core_total === 0 && fit.other_total === 0 ? (
            <p>The job names no concrete requirements, so we cannot count what is shown.</p>
          ) : (
            <div className="flex flex-wrap gap-x-10 gap-y-4">
              {fit.core_total > 0 && (
                <div className="space-y-2">
                  <p className="font-bold">
                    Core requirements shown: {fit.core_shown} of {fit.core_total}
                    {fit.core_only_listed > 0 && (
                      <span className="font-normal text-muted-foreground"> (plus {fit.core_only_listed} only listed)</span>
                    )}
                  </p>
                  <Pips shown={fit.core_shown} total={fit.core_total} />
                </div>
              )}
              {fit.other_total > 0 && (
                <div className="space-y-2">
                  <p className="font-bold">
                    Other requirements shown: {fit.other_shown} of {fit.other_total}
                  </p>
                  <Pips shown={fit.other_shown} total={fit.other_total} />
                </div>
              )}
            </div>
          )}
        </div>

        {ex?.summary && (
          <p data-testid="two-mode-summary" className="max-w-[70ch] text-[1.0625rem] leading-relaxed">
            {ex.summary}
          </p>
        )}

        {twoMode.confidence === 'low' && (
          <Notice tone="warn" data-testid="two-mode-low-confidence">
            Low confidence: several resume quotes could not be confirmed, so treat this reading with care.
          </Notice>
        )}
        {twoMode.confidence === 'medium' && (
          <p className="text-sm text-muted-foreground">Repeat checks gave slightly different answers.</p>
        )}

        <p data-testid="rules-link" className="text-sm text-muted-foreground">
          You decide which reading fits this job.{' '}
          <Link href="/rules" className="text-link focus-ring">
            Read the guidelines
          </Link>{' '}
          for when to use each one.
        </p>
      </div>

      {ex?.one_change && (
        <div data-testid="two-mode-one-change" className="rounded-2xl bg-agree p-5 sm:p-6">
          <h3 className="text-lg font-bold tracking-tight">One change that could raise your band</h3>
          <p className="mt-1.5 max-w-[70ch] text-[1.0625rem] leading-relaxed">{ex.one_change}</p>
        </div>
      )}

      {requirements.length > 0 && (
        <div className="panel grid gap-x-10 gap-y-8 p-5 sm:p-6 md:grid-cols-2">
          {notShown.length > 0 && (
            <RequirementList title="Not shown" testId="two-mode-not-shown" items={notShown} shown={false} />
          )}
          {shown.length > 0 && (
            <RequirementList title="Shown in your resume" testId="two-mode-shown" items={shown} shown />
          )}
        </div>
      )}

      {ex && ex.tips.length > 0 && (
        <div className="panel panel-pad">
          <h3 className="panel-title">Tips for this job</h3>
          <ul className="mt-3 max-w-[70ch] list-disc space-y-2 pl-5 leading-relaxed marker:text-primary">
            {ex.tips.slice(0, 3).map((t, i) => (
              <li key={`${i}-${t}`}>{t}</li>
            ))}
          </ul>
        </div>
      )}

      <p data-testid="two-mode-not-checked" className="px-1 text-sm leading-relaxed text-muted-foreground">
        What we could not check: {ex?.not_checked ?? twoMode.eligibility_note} Two readings, not a promise of an interview.
      </p>
    </section>
  );
}

function RequirementList({
  title,
  testId,
  items,
  shown,
}: {
  title: string;
  testId: string;
  items: Requirement[];
  shown: boolean;
}) {
  return (
    <div data-testid={testId} className="min-w-0">
      <h3 className="panel-title">{title}</h3>
      <ul className="mt-2 divide-y divide-border">
        {items.map((r, i) => (
          <li key={`${i}-${r.need}`} className="flex gap-3 py-3 [overflow-wrap:anywhere]">
            <span
              aria-hidden="true"
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                shown ? 'bg-agree' : 'border-2 border-dashed border-input'
              }`}
            >
              {shown && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
            </span>
            <div className="min-w-0">
              <span className="font-bold">
                {r.need}
                {r.core ? <span className="font-medium text-muted-foreground"> (core)</span> : ''}:
              </span>{' '}
              {shown ? (
                r.evidence_level === 'owned' || r.evidence_level === 'used' ? (
                  <span className="text-muted-foreground">&ldquo;{r.quote}&rdquo;</span>
                ) : (
                  <span>{`accepted alternative: ${r.accepted_alternative}`}</span>
                )
              ) : (
                <span className="text-muted-foreground">
                  {(r.quote_verified === false
                    ? 'could not confirm'
                    : r.evidence_level === 'mentioned'
                      ? 'only listed, not shown in use'
                      : 'not found') + (r.close_skill ? ` (close skill: ${r.close_skill})` : '')}
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
