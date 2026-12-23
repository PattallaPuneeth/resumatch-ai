import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ImprovePlan } from '@/components/ImprovePlan';

describe('ImprovePlan', () => {
  it('shows what to do, where, and a fill-in example for each item', () => {
    render(
      <ImprovePlan
        items={[
          {
            need: 'SQL',
            priority: 'must-have',
            status: 'only listed',
            now: 'Your resume names it, but never shows you using it.',
            do: 'Add a line under a project where you really used SQL.',
            where: 'Projects',
            example: 'Used SQL to [what you built].',
          },
        ]}
      />,
    );
    expect(screen.getByText('(must-have, only listed)', { exact: false })).toBeTruthy();
    expect(screen.getByText('Add a line under a project', { exact: false })).toBeTruthy();
    expect(screen.getByText('Used SQL to [what you built].', { exact: false })).toBeTruthy();
  });

  it('shows nothing for an older result without a plan', () => {
    const { container } = render(<ImprovePlan items={undefined} />);
    expect(container.innerHTML).toBe('');
  });
});
