import React from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Minus, Plus } from 'lucide-react';
import { HealthDashboard } from '@/components/HealthDashboard';
import { HeroStage } from '@/components/landing/HeroStage';
import { buttonClass } from '@/components/ui/buttonClass';
import { STEPS } from '@/lib/howItWorks';

// Numbers from docs/eval/ML_FAILURE_ANALYSIS.md and docs/PERFORMANCE.md, on synthetic or
// auto-labeled data on one machine.
const METRICS = [
  { value: '99.6%', label: 'of resume pairs ranked in the right order', note: 'held-out set, 252 pairs' },
  { value: '80.6%', label: 'of scores in the right strong / medium / weak band', note: 'same held-out set' },
  { value: '98.2%', label: 'ranking accuracy on realistic, long job posts', note: 'handwritten set' },
  { value: '0', label: 'failed requests under load', note: 'of 180,791 in load tests' },
];

const PRIVACY = [
  'Files live in private storage behind short-lived links.',
  'Personal details are removed before any text reaches an optional AI model.',
  'Deleting your account removes your records and files.',
];

const FAQ = [
  {
    q: 'Why do I get two answers?',
    a: 'Companies read resumes differently. The strict reader acts like a hard first screen, the non-strict reader like a flexible recruiter. Seeing both tells you more than one number can.',
  },
  {
    q: 'How do you calculate the result?',
    a: 'We read your resume and the job, look for proof of each need, and let the two readers weigh the same facts. The guidelines page has the full outline. The exact rules and weights stay private.',
  },
  {
    q: 'Does AI decide my result?',
    a: 'No. AI helps us read the text and write the explanation. Our own checks decide the answer, and the same facts always give the same answer.',
  },
  { q: 'Which files can I upload?', a: 'PDF or Word (.docx), up to 5 MB. Scanned PDFs work too, but take a little longer to read.' },
  {
    q: 'Does a Good Fit mean I will get an interview?',
    a: 'No. It means your resume shows most of what the job asks for. The company still decides.',
  },
  {
    q: 'Can I delete my data?',
    a: 'Yes. You can delete a single resume at any time, or delete your account from Account settings. That removes your records and files.',
  },
];

const JOB_ASKS = [
  { need: 'Node.js', shown: true, proof: 'Built Node.js APIs serving 2M requests a day' },
  { need: 'PostgreSQL', shown: true, proof: 'Designed PostgreSQL schemas and tuned slow queries' },
  { need: 'Docker', shown: true, proof: 'Shipped every service in Docker' },
  { need: 'Kafka', shown: false, proof: 'Not found. Close skill: RabbitMQ' },
];

const H2 = 'font-display text-[2rem] sm:text-[2.75rem]';
const SHELL = 'mx-auto w-full max-w-6xl px-4 sm:px-6';

export default function HomePage() {
  return (
    <div className="w-full flex-1">
      <HeroStage />

      {/* What it does, each shown with a piece of the real thing */}
      <section aria-labelledby="features-heading" className="bg-card">
        <div className={`${SHELL} py-16 sm:py-24`}>
          <div className="max-w-2xl">
            <h2 id="features-heading" className={H2}>
              Three questions, answered honestly
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              Will a parser read my resume? Does it fit this job? What should I change?
            </p>
          </div>

          <div className="mt-10 grid gap-4 lg:grid-cols-[1.25fr_1fr] lg:grid-rows-2">
            <article className="flex flex-col rounded-3xl bg-strict p-5 sm:p-8 lg:row-span-2">
              <h3 className="text-2xl font-bold tracking-tight">See what the job wants</h3>
              <p className="mt-2 max-w-[30rem] leading-relaxed">
                Must-haves and nice-to-haves are read separately. For each one you see the line that proves it, or that
                it is missing.
              </p>
              <ul className="mt-8 divide-y divide-border rounded-2xl bg-card px-4 sm:px-5 lg:mt-auto">
                {JOB_ASKS.map((r) => (
                  <li key={r.need} className="flex items-start gap-3 py-4">
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                        r.shown ? 'bg-agree' : 'border-2 border-dashed border-input'
                      }`}
                    >
                      {r.shown ? (
                        <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
                      ) : (
                        <Minus className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                      )}
                    </span>
                    <div>
                      <p className="font-bold">{r.need}</p>
                      <p className="text-sm text-muted-foreground">{r.proof}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </article>

            <article className="rounded-3xl bg-secondary p-5 sm:p-8">
              <h3 className="text-2xl font-bold tracking-tight">Clear resume tips</h3>
              <p className="mt-2 leading-relaxed text-muted-foreground">
                Find the layout problems that break applicant-tracking parsers: columns, tables, text in headers,
                scanned pages.
              </p>
              <div className="mt-6 rounded-2xl bg-card p-4">
                <p className="font-bold">Weak phrase hides what you did</p>
                <p className="mt-1.5 leading-relaxed">
                  <span className="rounded bg-highlight px-1 py-0.5 text-highlight-foreground">Responsible for</span>{' '}
                  moving services to Docker
                </p>
              </div>
            </article>

            <article className="rounded-3xl bg-lenient p-5 sm:p-8">
              <h3 className="text-2xl font-bold tracking-tight">Improve with care</h3>
              <p className="mt-2 leading-relaxed">
                Optional AI suggestions rewrite weak bullets. Every rewrite is checked against your own resume text
                before you see it.
              </p>
              <p className="mt-6 rounded-2xl bg-card p-4 leading-relaxed">
                <del className="text-muted-foreground decoration-destructive decoration-2">Responsible for moving</del>{' '}
                <ins className="rounded bg-agree/60 px-1 py-0.5 font-semibold no-underline">Moved</ins> services to
                Docker
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* Pipeline: a real sequence, so the steps are numbered */}
      <section id="how-it-works" aria-labelledby="pipeline-heading" className="scroll-mt-[var(--header-h)] bg-[hsl(156_46%_12%)] text-white">
        <div className={`${SHELL} grid gap-10 py-16 sm:py-24 lg:grid-cols-[1fr_1.35fr]`}>
          <div className="lg:sticky lg:top-28 lg:self-start">
            <h2 id="pipeline-heading" className={H2}>
              How we calculate
            </h2>
            <p className="mt-4 max-w-md text-lg text-white/80">
              The same five steps for every resume and every job.
            </p>
            <Link
              href="/rules"
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded font-semibold text-agree underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Read the guidelines
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <ol className="divide-y divide-white/20">
            {STEPS.map((stage, i) => (
              <li key={stage.title} className="grid grid-cols-[2.5rem_1fr] gap-x-3 py-5 first:pt-0 last:pb-0 sm:grid-cols-[3.5rem_1fr]">
                <span className="font-display text-2xl text-agree sm:text-3xl" aria-hidden="true">
                  {i + 1}
                </span>
                <div>
                  <h3 className="text-xl font-bold tracking-tight">{stage.title}</h3>
                  <p className="mt-1 leading-relaxed text-white/80">{stage.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Measured results */}
      <section id="results" aria-labelledby="metrics-heading" className="scroll-mt-[var(--header-h)]">
        <div className={`${SHELL} py-16 sm:py-24`}>
          <h2 id="metrics-heading" className={H2}>
            What we measured
          </h2>
          <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
            From our own accuracy and load tests, run on synthetic or auto-labeled data.
          </p>
          <dl className="mt-10 border-t-2 border-foreground">
            {METRICS.map((m) => (
              <div
                key={m.label}
                className="grid grid-cols-[6.5rem_1fr] items-baseline gap-x-4 border-b border-border py-4 sm:grid-cols-[11rem_1fr_auto]"
              >
                <dt className="col-start-2 row-start-1 text-base font-medium sm:text-lg">{m.label}</dt>
                <dd className="font-display col-start-1 row-start-1 text-[1.75rem] sm:text-4xl">{m.value}</dd>
                <dd className="col-start-2 text-sm text-muted-foreground sm:col-start-3">{m.note}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section id="faq" aria-labelledby="faq-heading" className="scroll-mt-[var(--header-h)] bg-card">
        <div className={`${SHELL} grid gap-x-10 gap-y-8 py-16 sm:py-24 lg:grid-cols-[1fr_1.6fr]`}>
          <h2 id="faq-heading" className={H2}>
            Questions people ask
          </h2>
          <div className="divide-y divide-border border-y border-border">
            {FAQ.map(({ q, a }) => (
              <details key={q} className="disclosure group">
                <summary className="focus-ring py-4 text-lg font-bold tracking-tight">
                  {q}
                  <Plus className="disclosure-icon h-5 w-5 shrink-0" aria-hidden="true" />
                </summary>
                <p className="max-w-[60ch] pb-5 leading-relaxed text-muted-foreground">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Privacy and the close */}
      <section id="privacy" aria-labelledby="privacy-heading" className="scroll-mt-[var(--header-h)] bg-agree">
        <div className={`${SHELL} grid gap-10 py-16 sm:py-24 lg:grid-cols-2`}>
          <div>
            <h2 id="privacy-heading" className={H2}>
              Your resume stays yours
            </h2>
            <p className="mt-4 max-w-md text-lg">No model training on your files. Every query is scoped to your account.</p>
            <Link href="/signup" className={buttonClass('primary', 'lg', 'mt-8')}>
              Read my resume
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </Link>
          </div>
          <ul className="divide-y divide-foreground/20 self-center text-lg font-medium">
            {PRIVACY.map((text) => (
              <li key={text} className="flex gap-3 py-4 first:pt-0 last:pb-0">
                <Check className="mt-1 h-5 w-5 shrink-0" strokeWidth={3} aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="diagnostics-heading">
        <div className={`${SHELL} py-10`}>
          <HealthDashboard />
        </div>
      </section>
    </div>
  );
}
