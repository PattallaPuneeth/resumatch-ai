import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { IndiaJobSearch, indiaSearchLinks } from '@/components/IndiaJobSearch';
import { apiClient } from '@/lib/apiClient';

describe('IndiaJobSearch', () => {
  it('builds searches for a city, and leaves "India" out of the city part', () => {
    const pune = indiaSearchLinks('Java Developer', 'Pune');
    expect(pune.map((l) => l.href)).toEqual([
      'https://www.naukri.com/java-developer-jobs-in-pune',
      'https://internshala.com/jobs/keywords-Java%20Developer/',
      'https://www.linkedin.com/jobs/search/?keywords=Java+Developer&location=Pune%2C+India',
      'https://in.indeed.com/jobs?q=Java+Developer&l=Pune',
    ]);
    expect(indiaSearchLinks('C++', 'India')[0].href).toBe('https://www.naukri.com/c-plus-plus-jobs');
    expect(indiaSearchLinks('   ', 'Pune')).toEqual([]);
  });

  it('starts from the resume skills and follows the chosen one', async () => {
    vi.spyOn(apiClient.resumes, 'get').mockResolvedValue({
      parsedResume: { skills: [{ name: 'Python' }, { name: 'SQL' }] },
    } as never);
    render(<IndiaJobSearch resumeId="r1" location="India" />);
    await waitFor(() => expect(screen.getByRole('link', { name: 'Naukri' }).getAttribute('href')).toContain('python'));
    fireEvent.click(screen.getByRole('button', { name: 'SQL' }));
    expect(screen.getByRole('link', { name: 'Naukri' }).getAttribute('href')).toBe('https://www.naukri.com/sql-jobs');
  });
});
