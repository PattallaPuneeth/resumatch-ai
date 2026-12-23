'use client';

import React, { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { apiClient } from '@/lib/apiClient';
import { Input } from '@/components/ui/Input';

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/\+/g, ' plus ')
    .replace(/#/g, ' sharp ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/**
 * Ready-made searches on job sites used in India. These are plain links that the user opens:
 * nothing is fetched or scraped from those sites.
 */
export function indiaSearchLinks(query: string, location: string) {
  const q = query.trim();
  if (!slug(q)) return [];
  const place = location.trim();
  const remote = /^remote$/i.test(place);
  const city = remote || /^india$/i.test(place) ? '' : place;
  const words = remote ? `${q} remote` : q;
  const linkedIn = new URLSearchParams({ keywords: words, location: city ? `${city}, India` : 'India' });
  const indeed = new URLSearchParams(city ? { q: words, l: city } : { q: words });
  return [
    { site: 'Naukri', href: `https://www.naukri.com/${slug(words)}-jobs${slug(city) ? `-in-${slug(city)}` : ''}` },
    { site: 'Internshala', href: `https://internshala.com/jobs/keywords-${encodeURIComponent(words)}/` },
    { site: 'LinkedIn', href: `https://www.linkedin.com/jobs/search/?${linkedIn}` },
    { site: 'Indeed', href: `https://in.indeed.com/jobs?${indeed}` },
  ];
}

export function IndiaJobSearch({ resumeId, location }: { resumeId: string; location: string }) {
  const [skills, setSkills] = useState<string[]>([]);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const resume = await apiClient.resumes.get(resumeId);
        const names = (resume.parsedResume?.skills ?? []).map((s) => s.name).filter(Boolean);
        const top = Array.from(new Set(names)).slice(0, 8);
        if (cancelled) return;
        setSkills(top);
        setQuery((typed) => typed || top[0] || '');
      } catch {
        // Without the skills the user can still type a role.
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [resumeId]);

  const links = indiaSearchLinks(query, location);

  return (
    <div data-testid="india-job-search" className="mt-5 border-t border-border pt-5">
      <h3 className="font-bold">Search Indian job sites</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Opens the site in a new tab with your search filled in. Uses the location above and does not use up a
        search.
      </p>
      <div className="mt-3 max-w-md">
        <Input
          id="india-search-query"
          label="Job role or skill"
          type="text"
          placeholder="e.g. Java developer"
          maxLength={80}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {skills.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Skills from your resume">
          {skills.map((skill) => (
            <button
              key={skill}
              type="button"
              onClick={() => setQuery(skill)}
              aria-pressed={query === skill}
              className={`chip focus-ring min-h-[44px] ${query === skill ? 'chip-shown' : 'chip-plain'}`}
            >
              {skill}
            </button>
          ))}
        </div>
      )}
      {links.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
          {links.map((link) => (
            <li key={link.site}>
              <a
                href={link.href}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded font-semibold text-primary underline-offset-4 hover:underline"
              >
                <span>{link.site}</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
