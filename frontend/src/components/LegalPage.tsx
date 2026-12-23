import React from 'react';
import { PageHead } from '@/components/PageHead';

export interface LegalSection {
  id: string;
  title: string;
  body: React.ReactNode;
}

interface LegalPageProps {
  title: string;
  intro: string;
  updated: string;
  sections: LegalSection[];
  testId: string;
}

const OFFSET = 'scroll-mt-[calc(var(--header-h)+1.5rem)]';

/** Shared layout of the Privacy and Terms pages. */
export function LegalPage({ title, intro, updated, sections, testId }: LegalPageProps) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-16" data-testid={testId}>
      <PageHead title={title} art="private">
        <p>{intro}</p>
        <p className="mt-3 text-sm">Last updated: {updated}</p>
      </PageHead>

      <div className="relative grid grid-cols-[minmax(0,1fr)] gap-x-14 lg:mt-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label="On this page" className="hidden lg:block">
          <ul className="sticky top-[calc(var(--header-h)+1.5rem)]">
            {sections.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="focus-ring -ml-3 flex min-h-[44px] items-center rounded-lg px-3 font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                >
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="sheet space-y-10 p-5 sm:space-y-12 sm:p-10 [&>section]:max-w-3xl">
          {sections.map((s) => (
            <section key={s.id} aria-labelledby={s.id}>
              <h2 id={s.id} className={`font-display text-2xl ${OFFSET}`}>
                {s.title}
              </h2>
              <div className="mt-3 space-y-3 leading-relaxed [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
                {s.body}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
