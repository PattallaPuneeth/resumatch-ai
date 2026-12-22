'use client';

import React from 'react';
import type { MatchExplanation } from '@/lib/apiClient';

type Chunk = NonNullable<MatchExplanation['topMatchingChunks']>[number];

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Splits `text` into plain and highlighted parts for the given terms (case-insensitive,
 * whole-word). Returns React nodes only, so resume text is never injected as HTML.
 */
export function highlightTerms(text: string, terms: string[]): React.ReactNode[] {
  const clean = Array.from(
    new Set(terms.map((t) => t.trim()).filter((t) => t.length >= 2))
  ).sort((a, b) => b.length - a.length);
  if (clean.length === 0) return [text];

  const pattern = new RegExp(
    `(?<![\\w])(${clean.map(escapeRegExp).join('|')})(?![\\w])`,
    'gi'
  );
  const nodes: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(pattern)) {
    const start = m.index ?? 0;
    if (start > last) nodes.push(text.slice(last, start));
    nodes.push(
      <mark key={`${start}-${m[0]}`}>
        {m[0]}
      </mark>
    );
    last = start + m[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

const SECTION_LABELS: Record<string, string> = {
  experience: 'Experience',
  skills: 'Skills',
  education: 'Education',
  summary: 'Summary',
  projects: 'Projects',
  certifications: 'Certifications',
};

interface MatchPassagesProps {
  chunks: Chunk[];
  highlight: string[];
  totalEvaluated?: number;
}

/** The resume passages the cross-encoder ranked highest for this job, best first. */
export function MatchPassages({ chunks, highlight, totalEvaluated }: MatchPassagesProps) {
  if (chunks.length === 0) {
    return (
      <p className="mt-2 text-muted-foreground" data-testid="match-passages-empty">
        No resume passages were scored for this match.
      </p>
    );
  }

  return (
    <div data-testid="match-passages">
      <p className="mt-0.5 text-sm text-muted-foreground">
        Most relevant resume passages
        {totalEvaluated ? ` (top ${chunks.length} of ${totalEvaluated} evaluated)` : ''}
      </p>
      <ol className="mt-3 divide-y divide-border">
        {chunks.map((c, i) => {
          const section = c.sectionType
            ? SECTION_LABELS[c.sectionType.toLowerCase()] ?? c.sectionType
            : null;
          return (
            <li key={c.chunkId || i} className="py-4 [overflow-wrap:anywhere] last:pb-0">
              <div className="flex items-baseline justify-between gap-3 text-sm text-muted-foreground">
                <span className="font-bold text-foreground">
                  #{i + 1}
                  {section ? ` · ${section}` : ''}
                </span>
                {typeof c.crossEncoderScore === 'number' && (
                  <span title="How relevant this passage is to the job, 0 to 100">
                    relevance {Math.round(c.crossEncoderScore)}
                  </span>
                )}
              </div>
              <p className="mt-1.5 max-w-[75ch] whitespace-pre-line leading-relaxed">
                {highlightTerms(c.snippet, highlight)}
                {c.snippet.length >= 250 ? '…' : ''}
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
