import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowRight, Check } from 'lucide-react';
import { BandScale } from '@/components/ui/BandScale';
import { buttonClass } from '@/components/ui/buttonClass';
import type { FitBand } from '@/lib/apiClient';
import { STEPS } from '@/lib/howItWorks';

export const metadata: Metadata = {
  title: 'Guidelines: how we calculate your match - ResuMatch AI',
  description: 'An outline of how ResuMatch compares a resume with a job, what the two readers look for, and how to get the best result.',
};

// Outline only. Do not add weights, cut-offs or the exact band conditions here: they are confidential.
const FACTORS = [
  { name: 'Core skills', text: 'The skills the job cannot do without.' },
  { name: 'Proof', text: 'Skills shown in real work, not only in a list.' },
  { name: 'Experience', text: 'How your years and level compare with the job.' },
  { name: 'Type of work', text: 'Whether you have done this kind of job, and how recently.' },
  { name: 'Close skills', text: 'Similar tools you have really used.' },
  { name: 'Clarity', text: 'A finished resume that is easy to read.' },
];

const BANDS: Array<{ name: FitBand; text: string }> = [
  { name: 'No Fit', text: 'Too much of what the job needs is missing, or the kind of work is different.' },
  { name: 'Potential Fit', text: 'A real chance, but there are gaps to check or to close.' },
  { name: 'Good Fit', text: 'The main needs are shown in your resume with only small gaps.' },
];

const TIPS = [
  'Upload a PDF or Word file with real text in it. Scans work, but they are harder to read.',
  'Paste the whole job post, not only the title or a short summary.',
  'Show each skill inside a work line: what you built or did with it.',
  'Give clear start and end dates for every job.',
  'Add numbers where you have them, and only what is true.',
];

const PROMISES = [
  'The same facts always give the same two answers.',
  'Every quote is checked against your resume. If we cannot find it, we say “could not confirm” and it never counts as proof.',
  'AI helps us read and explain. It cannot claim more years than the dates in your resume allow.',
  'We assume location, visa, clearance and licence needs are met unless your resume says otherwise. We cannot check them.',
  'A result is guidance. It is not a promise of an interview or a job.',
];

const CONTENTS = [
  ['steps', 'The steps'],
  ['factors', 'What we look at'],
  ['readers', 'The two readers'],
  ['bands', 'The three answers'],
  ['tips', 'Get the best result'],
  ['promises', 'What you can count on'],
];

const H2 = 'font-display text-2xl sm:text-3xl';
const SECTION = 'scroll-mt-[calc(var(--header-h)+1.5rem)]';

export default function RulesPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-14" data-testid="rules-page">
      <header className="max-w-3xl">
        <h1 className="font-display text-4xl sm:text-5xl">How we calculate your match</h1>
        <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
          This is the outline: what we look at, and in what order. Our exact rules and weights are our own work, so we
          keep those private.
        </p>
      </header>

      <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-x-14 sm:mt-14 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label="On this page" className="hidden lg:block">
          <ul className="sticky top-[calc(var(--header-h)+1.5rem)]">
            {CONTENTS.map(([id, label]) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  className="focus-ring -ml-3 flex min-h-[44px] items-center rounded-lg px-3 font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="space-y-14 sm:space-y-20">
          <section aria-labelledby="steps" className={SECTION}>
            <h2 id="steps" className={`${H2} ${SECTION}`}>
              The steps
            </h2>
            <ol className="mt-5 divide-y divide-border border-y border-border">
              {STEPS.map((step, i) => (
                <li key={step.title} className="grid grid-cols-[2.5rem_1fr] py-4 sm:grid-cols-[3.5rem_1fr]">
                  <span className="font-display text-2xl text-primary" aria-hidden="true">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="text-lg font-bold tracking-tight">{step.title}</h3>
                    <p className="mt-0.5 leading-relaxed text-muted-foreground">{step.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="factors">
            <h2 id="factors" className={`${H2} ${SECTION}`}>
              What we look at
            </h2>
            <dl className="mt-5 grid gap-x-10 gap-y-5 sm:grid-cols-2">
              {FACTORS.map((f) => (
                <div key={f.name}>
                  <dt className="text-lg font-bold tracking-tight">{f.name}</dt>
                  <dd className="leading-relaxed text-muted-foreground">{f.text}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="readers">
            <h2 id="readers" className={`${H2} ${SECTION}`}>
              The two readers
            </h2>
            <p className="mt-3 max-w-[65ch] leading-relaxed text-muted-foreground">
              Every match shows two answers side by side. Both use the same facts from your resume. Decide which reading
              fits the job you are applying to. We do not pick one for you.
            </p>
            <div className="mt-5 grid overflow-hidden rounded-2xl md:grid-cols-[1fr_2.5rem_1fr]">
              <div className="bg-strict p-5 sm:p-6">
                <h3 className="text-xl font-bold tracking-tight">Strict reader</h3>
                <p className="mt-2 leading-relaxed">
                  Works like a hard first screen. Wants the main skills clearly shown in your work and leaves little room
                  for gaps.
                </p>
                <p className="mt-4 font-semibold leading-relaxed">
                  Use it when the company is picky, the job lists must-haves, or many people apply.
                </p>
              </div>
              <div className="h-7 bg-agree md:h-auto" aria-hidden="true" />
              <div className="bg-lenient p-5 sm:p-6">
                <h3 className="text-xl font-bold tracking-tight">Non-strict reader</h3>
                <p className="mt-2 leading-relaxed">
                  Works like a flexible recruiter. Gives some credit for close skills you have used, and allows small gaps
                  you could learn.
                </p>
                <p className="mt-4 font-semibold leading-relaxed">
                  Use it when the company hires fast learners, or is open to career changers in the same field.
                </p>
              </div>
            </div>
          </section>

          <section aria-labelledby="bands">
            <h2 id="bands" className={`${H2} ${SECTION}`}>
              The three answers
            </h2>
            <div className="mt-5 grid gap-6 sm:grid-cols-3">
              {BANDS.map((b) => (
                <div key={b.name}>
                  <h3 className="text-xl font-extrabold tracking-tight">{b.name}</h3>
                  <BandScale band={b.name} className="mt-2" />
                  <p className="mt-3 leading-relaxed text-muted-foreground">{b.text}</p>
                </div>
              ))}
            </div>
          </section>

          <section aria-labelledby="tips">
            <h2 id="tips" className={`${H2} ${SECTION}`}>
              Get the best result
            </h2>
            <ul className="mt-5 max-w-[65ch] space-y-3">
              {TIPS.map((tip) => (
                <li key={tip} className="flex gap-3 leading-relaxed">
                  <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-agree">
                    <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                  </span>
                  {tip}
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="promises">
            <h2 id="promises" className={`${H2} ${SECTION}`}>
              What you can count on
            </h2>
            <ul className="mt-5 max-w-[65ch] list-disc space-y-3 pl-5 leading-relaxed marker:text-primary">
              {PROMISES.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
            <Link href="/analyze" className={buttonClass('primary', 'lg', 'mt-8')}>
              Check a resume
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
