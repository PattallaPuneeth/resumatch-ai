import { describe, expect, it } from 'vitest';
import { normalizeAnalysisData } from '../apiClient';

describe('normalizeAnalysisData with malformed stored results', () => {
  it('turns non-list fields into empty lists instead of throwing', () => {
    const out = normalizeAnalysisData({
      summary: { text: 'x' },
      strengths: { claim: 'one object, not a list' },
      gaps: 'none',
      prioritizedImprovements: null,
      matchedSkills: 'python',
      missingSkills: 7,
    });
    expect(out.summary).toBe('');
    expect(out.strengths).toEqual([]);
    expect(out.gaps).toEqual([]);
    expect(out.prioritized_improvements).toEqual([]);
    expect(out.matched_skills).toEqual([]);
    expect(out.missing_skills).toEqual([]);
  });

  it('drops null and non-object entries inside lists and keeps the rest', () => {
    const out = normalizeAnalysisData({
      strengths: [null, 'Clear writing', { claim: 'Python', evidence: 'built pipelines' }, 3],
      gaps: [undefined, { requirement: 'Kubernetes', importance: 'high' }],
      prioritized_improvements: [null, { action: 'Add metrics' }],
      matched_skills: ['python', null, 'sql'],
    });
    expect(out.strengths).toEqual(['Clear writing', { claim: 'Python', evidence: 'built pipelines' }]);
    expect(out.gaps).toEqual([{ gap: 'Kubernetes', severity: 'high', recommendation: undefined }]);
    expect(out.prioritized_improvements).toEqual([
      { priority: 1, action: 'Add metrics', evidence: undefined, reason: undefined },
    ]);
    expect(out.matched_skills).toEqual(['python', 'sql']);
  });

  it('still reads a normal camelCase result', () => {
    const out = normalizeAnalysisData({
      summary: 'Good match',
      strengths: [{ point: 'Leads teams', evidenceQuote: 'led 5 people' }],
      matchScore: 81,
      verdictBand: 'high',
    });
    expect(out.summary).toBe('Good match');
    expect(out.strengths).toEqual([{ claim: 'Leads teams', evidence: 'led 5 people' }]);
    expect(out.match_score).toBe(81);
  });
});
