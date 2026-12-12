import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TwoModePanel } from '@/components/TwoModePanel';
import type { TwoModeResult } from '@/lib/apiClient';

const base: TwoModeResult = {
  source: 'two_mode',
  strict: 'No Fit',
  non_strict: 'Potential Fit',
  why: ['2 core requirements missing'],
  confidence: 'high',
  unverified_quotes: 0,
  runs_used: 1,
  eligibility_note: 'Location, visa and clearance are assumed met.',
  requirements: [
    { need: 'Python', core: true, evidence_level: 'used', quote: 'Built Python pipelines', close_skill: null },
    { need: 'Snowflake', core: true, evidence_level: 'none', quote: null, close_skill: 'Redshift' },
    { need: 'dbt', core: false, evidence_level: 'none', quote: 'claimed', close_skill: null, quote_verified: false },
  ],
  fit: { core_total: 2, core_shown: 1, core_only_listed: 0, other_total: 1, other_shown: 0, could_not_confirm: 1 },
  explanation: {
    summary: 'A strict reader says No Fit; a lenient reader says Potential Fit.',
    strengths: [],
    gaps: [],
    one_change: null,
    tips: [],
  },
};

describe('TwoModePanel', () => {
  it('shows both bands, counts and no percentage', () => {
    render(<TwoModePanel twoMode={base} />);
    expect(screen.getByTestId('band-strict').textContent).toContain('No Fit');
    expect(screen.getByTestId('band-lenient').textContent).toContain('Potential Fit');
    expect(screen.getByTestId('fit-meter').textContent).toContain('Core requirements shown: 1 of 2');
    expect(screen.getByTestId('fit-meter').textContent).not.toContain('%');
  });

  it('labels a failed quote as could not confirm and shows the eligibility line', () => {
    render(<TwoModePanel twoMode={base} />);
    expect(screen.getByTestId('two-mode-not-shown').textContent).toContain('dbt: could not confirm');
    expect(screen.getByTestId('two-mode-not-shown').textContent).toContain('close skill: Redshift');
    expect(screen.getByTestId('two-mode-not-checked').textContent).toContain('assumed met');
  });

  it('says what it cannot count when the job names no requirements', () => {
    render(<TwoModePanel twoMode={{ ...base, requirements: [], fit: { ...base.fit, core_total: 0, other_total: 0 } }} />);
    expect(screen.getByTestId('fit-meter').textContent).toContain('cannot count');
  });
});
