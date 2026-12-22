import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import RulesPage from '../../app/rules/page';

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

describe('Rules page', () => {
  it('explains both readings and the three bands', () => {
    render(<RulesPage />);
    const page = screen.getByTestId('rules-page');
    expect(page.textContent).toContain('Strict reader');
    expect(page.textContent).toContain('Non-strict reader');
    for (const band of ['No Fit', 'Potential Fit', 'Good Fit']) expect(page.textContent).toContain(band);
    expect(page.textContent).toContain('We do not pick one for you');
  });

  it('describes the years check as a cap, not as counting the matching years', () => {
    render(<RulesPage />);
    expect(screen.getByTestId('rules-page').textContent).toContain('cannot claim more years');
  });

  it('stays an outline: no cut-offs, weights or model names', () => {
    render(<RulesPage />);
    const text = screen.getByTestId('rules-page').textContent ?? '';
    expect(text).not.toMatch(/\d+\s*%|\d+ years|half (as much|the core)|two or more core|BM25|MiniLM|embedding|cross-encoder/i);
  });
});
