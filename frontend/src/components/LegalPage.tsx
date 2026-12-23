import React from 'react';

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
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-14" data-testid={testId}>
      <header className="max-w-3xl">
        <h1 className="font-display text-3xl sm:text-4xl">{title}</h1>
        <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{intro}</p>
        <p className="mt-3 text-sm text-muted-foreground">Last updated: {updated}</p>
      </header>

      <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-x-14 sm:mt-14 lg:grid-cols-[13rem_minmax(0,1fr)]">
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

        <div className="max-w-3xl space-y-10 sm:space-y-12">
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
