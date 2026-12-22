'use client';

import React from 'react';
import { MatchResult } from '@/lib/apiClient';
import { Check } from 'lucide-react';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { MatchPassages } from './MatchPassages';
import { SeniorityFit } from './SeniorityFit';

interface MatchVisualizerProps {
  matchResult: MatchResult | null;
  className?: string;
}

export function MatchVisualizer({ matchResult, className = '' }: MatchVisualizerProps) {
  if (!matchResult) {
    return null;
  }

  const breakdown = matchResult.explanation?.scoringBreakdown || {};
  const skillGap = matchResult.explanation?.skillGap || {
    matched: [],
    missing: [],
    partial: [],
  };

  // Convert scores to 0-100 percentage display values strictly for visual presentation
  // Note: We always display the raw/exact number as text as required by Rule 4.
  const bm25Raw = breakdown.bm25TopScore ?? matchResult.bm25Score;
  const vectorRaw = breakdown.vectorSimilarity ?? matchResult.vectorScore;
  const crossEncoderRaw = breakdown.crossEncoderScore ?? matchResult.crossEncoderScore;
  const skillCoverageRaw = breakdown.skillCoverage;
  const finalScoreRaw = matchResult.retrievalScore ?? matchResult.finalScore ?? null;

  const clampPercent = (val: number | undefined | null): number => {
    if (val === undefined || val === null || isNaN(val)) return 0;
    // Normalized 0..1 scale maps to 0..100; if already > 1.0 (e.g. 85.5), clamp directly
    const normalized = val > 1.0 ? val : val * 100;
    return Math.max(0, Math.min(100, normalized));
  };

  const show = (v: number | undefined | null) => (v === undefined || v === null ? 'N/A' : String(v));
  const bars = [
    { id: 'bm25', name: 'Shared keywords', raw: bm25Raw, note: 'Words and skills that appear in both (0 to 1).' },
    {
      id: 'vector',
      name: 'Similar meaning',
      raw: vectorRaw,
      note: 'How close your best passage is to the job in meaning, even with different words (0 to 1).',
    },
    {
      id: 'cross-encoder',
      name: "Fit to the job's requirements",
      raw: crossEncoderRaw,
      note: 'How well your experience answers what the job asks for (0 to 100).',
    },
    ...(skillCoverageRaw !== undefined
      ? [
          {
            id: 'skill-coverage',
            name: 'Required skills found',
            raw: skillCoverageRaw,
            note: "Share of the job's required skills found in your resume (0 to 1).",
          },
        ]
      : []),
  ];
  const hasPreferred = (skillGap.preferred_matched?.length ?? 0) > 0 || (skillGap.preferred_missing?.length ?? 0) > 0;

  return (
    <div data-testid="match-visualizer" className={`space-y-5 ${className}`}>
      <section id="result-skills" aria-labelledby="skills-heading" className="jump-target panel panel-pad">
        <h3 id="skills-heading" className="panel-title">
          Keywords and skills
        </h3>
        <div className="mt-4 grid gap-6 md:grid-cols-2">
          {skillGap.missing && skillGap.missing.length > 0 ? (
            <SkillGroup title="Missing from your resume" testId="missing-keywords-list">
              {skillGap.missing.map((skill) => (
                <span key={skill} className="chip chip-missing">
                  {skill}
                </span>
              ))}
            </SkillGroup>
          ) : (
            <p className="flex items-start gap-2">
              <Check className="mt-1 h-4 w-4 shrink-0 text-primary" strokeWidth={3} aria-hidden="true" />
              No missing required skills identified for this job description.
            </p>
          )}

          {skillGap.matched && skillGap.matched.length > 0 && (
            <SkillGroup title="Found in your resume" testId="matched-skills-list">
              {skillGap.matched.map((skill) => (
                <span key={skill} className="chip chip-shown">
                  {skill}
                </span>
              ))}
            </SkillGroup>
          )}

          {skillGap.partial && skillGap.partial.length > 0 && (
            <SkillGroup title="Partly matched" testId="partial-skills-list">
              {skillGap.partial.map((skill) => (
                <span key={skill} className="chip chip-warn">
                  {skill}
                </span>
              ))}
            </SkillGroup>
          )}

          {hasPreferred && (
            <div data-testid="preferred-skills">
              <SkillGroup title="Nice to have (count less)">
                {(skillGap.preferred_matched ?? []).map((skill) => (
                  <span key={`pm-${skill}`} className="chip chip-shown">
                    ✓ {skill}
                  </span>
                ))}
                {(skillGap.preferred_missing ?? []).map((skill) => (
                  <span key={`px-${skill}`} className="chip chip-plain">
                    {skill}
                  </span>
                ))}
              </SkillGroup>
            </div>
          )}
        </div>
        <SeniorityFit seniority={matchResult.explanation?.seniority} />
      </section>

      <section id="result-passages" aria-labelledby="passages-heading" className="jump-target panel panel-pad">
        <h3 id="passages-heading" className="panel-title">
          The parts of your resume that matched
        </h3>
        <MatchPassages
          chunks={matchResult.explanation?.topMatchingChunks ?? []}
          highlight={[
            ...(skillGap.matched ?? []),
            ...(skillGap.partial ?? []),
            ...(skillGap.preferred_matched ?? []),
          ]}
          totalEvaluated={matchResult.explanation?.totalChunksEvaluated}
        />
      </section>

      <section aria-labelledby="search-heading" className="panel panel-pad">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h3 id="search-heading" className="panel-title">
            How we found the matches
          </h3>
          <span data-testid="visualizer-final-score" className="text-sm text-muted-foreground">
            Search rank: <span className="font-bold text-foreground">{finalScoreRaw ?? 'N/A'}</span>
          </span>
        </div>
        <div className="mt-4 grid gap-x-10 gap-y-5 md:grid-cols-2">
          {bars.map((bar) => (
            <div key={bar.id} data-testid={`score-bar-${bar.id}`}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-semibold">{bar.name}</span>
                <span className="font-bold">{show(bar.raw)}</span>
              </div>
              <ProgressBar value={clampPercent(bar.raw)} label={bar.name} hideLabel className="mt-1.5" />
              <p className="mt-1.5 text-sm text-muted-foreground">{bar.note}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function SkillGroup({ title, testId, children }: { title: string; testId?: string; children: React.ReactNode }) {
  return (
    <div>
      <h4 className="text-sm font-semibold">{title}</h4>
      <div className="mt-2 flex flex-wrap gap-1.5" data-testid={testId}>
        {children}
      </div>
    </div>
  );
}
