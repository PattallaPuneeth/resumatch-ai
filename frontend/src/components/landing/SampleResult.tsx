import React from 'react';
import type { FitBand } from '@/lib/apiClient';
import { BAND_TEXT } from '@/components/ui/BandScale';

const PEOPLE: Array<{ name: string; about: string; strict: FitBand; nonStrict: FitBand }> = [
  { name: 'Person A', about: '3 years of Java and Spring Boot at work', strict: 'Good Fit', nonStrict: 'Good Fit' },
  {
    name: 'Person B',
    about: 'Same skills, but used MySQL and not PostgreSQL',
    strict: 'Potential Fit',
    nonStrict: 'Good Fit',
  },
  { name: 'Person C', about: 'Sales experience, no software work', strict: 'No Fit', nonStrict: 'No Fit' },
];

const COLS = 'sm:grid-cols-[minmax(0,1fr)_7.5rem_7.5rem]';

/** Three made-up people against one job, so a visitor sees what the result looks like. */
export function SampleResult() {
  return (
    <figure className="w-full rounded-lg border border-border bg-card">
      <div className="border-b border-border p-4 sm:px-5">
        <p className="text-sm text-muted-foreground">Job</p>
        <p className="text-lg font-bold leading-snug">Java Developer, Pune</p>
        <p className="text-sm text-muted-foreground">Needs Java, Spring Boot, PostgreSQL. 2 years or more.</p>
      </div>
      <div
        className={`hidden gap-3 border-b border-border bg-secondary px-5 py-2 text-sm font-semibold sm:grid ${COLS}`}
        aria-hidden="true"
      >
        <span>Resume</span>
        <span>Strict</span>
        <span>Non-strict</span>
      </div>
      <ul className="divide-y divide-border">
        {PEOPLE.map((p) => (
          <li key={p.name} className={`grid grid-cols-2 gap-x-3 gap-y-2 p-4 sm:items-center sm:px-5 ${COLS}`}>
            <div className="col-span-2 sm:col-span-1">
              <p className="font-bold">{p.name}</p>
              <p className="text-sm text-muted-foreground">{p.about}</p>
            </div>
            <Answer label="Strict" band={p.strict} />
            <Answer label="Non-strict" band={p.nonStrict} />
          </li>
        ))}
      </ul>
      <figcaption className="border-t border-border px-4 py-3 text-sm text-muted-foreground sm:px-5">
        This is only an example. The people and the job are not real.
      </figcaption>
    </figure>
  );
}

function Answer({ label, band }: { label: string; band: FitBand }) {
  return (
    <p>
      <span className="block text-sm text-muted-foreground sm:sr-only">{label}: </span>
      <span className={`font-bold ${BAND_TEXT[band]}`}>{band}</span>
    </p>
  );
}
