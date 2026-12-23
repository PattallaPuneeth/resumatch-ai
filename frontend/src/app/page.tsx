import React from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { PaperHero } from '@/components/landing/PaperHero';
import { buttonClass } from '@/components/ui/buttonClass';
import { STEPS } from '@/lib/howItWorks';

const FAQ = [
  {
    q: 'Why do I get two answers?',
    a: 'Some companies are strict and some are flexible. The strict answer is for companies that want every main skill. The non-strict answer is for companies that accept a close skill.',
  },
  {
    q: 'How do you calculate the result?',
    a: 'We read your resume and the job, and look for proof of each skill. The guidelines page explains the steps. We keep the exact rules private.',
  },
  {
    q: 'Does AI decide my result?',
    a: 'No. AI helps us read the text and write the explanation. Our own checks decide the answer.',
  },
  { q: 'Which files can I upload?', a: 'PDF or Word (.docx), up to 5 MB. Scanned PDFs also work, but take a little longer.' },
  {
    q: 'If I get Good Fit, will I get an interview?',
    a: 'Not always. It means your resume shows most of what the job asks for. The company decides.',
  },
  {
    q: 'Is my resume safe?',
    a: 'Your files are private to your account. We hide your name, phone, email and address before AI reads your resume, unless you choose to send them. You can change this in Account settings.',
  },
  {
    q: 'Can I delete my data?',
    a: 'Yes. You can delete one resume, or your full account from Account settings. That removes your records and files.',
  },
];

const H2 = 'hero-type text-[2.5rem] leading-none sm:text-6xl lg:text-7xl';
const H3 = 'hero-type text-[1.9rem] leading-[1.04] sm:text-4xl lg:text-5xl';
const SHELL = 'mx-auto w-full max-w-6xl px-4 sm:px-6';
const ROW = 'grid items-center gap-x-16 gap-y-7 lg:grid-cols-2';
const SHEET = 'sheet sheet-scroll p-6 text-[1.0625rem] leading-snug sm:p-9 sm:text-xl sm:leading-snug';

export default function HomePage() {
  return (
    <div className="w-full flex-1">
      <PaperHero />

      <section aria-labelledby="features-heading" className="overflow-hidden bg-background">
        <div className={`${SHELL} py-20 sm:py-32`}>
          <h2 id="features-heading" className={H2}>
            What you can do here
          </h2>

          <div className="mt-14 space-y-20 sm:mt-20 sm:space-y-32">
            <div className={ROW}>
              <div>
                <h3 className={H3}>Check your resume for a job</h3>
                <p className="mt-4 max-w-md text-lg text-muted-foreground">
                  Paste the job description. We show which skills your resume proves, and which ones are missing.
                </p>
              </div>
              <div className={`${SHEET} rotate-1 [--from:7deg]`}>
                <p className="font-bold">The job needs</p>
                <ul className="mt-3 space-y-3">
                  <li>
                    <span className="marker marker-scroll">Java</span>
                    <span className="block text-base text-muted-foreground">Found in your work at Company A</span>
                  </li>
                  <li>
                    <span className="marker marker-amber marker-scroll">PostgreSQL</span>
                    <span className="block text-base text-muted-foreground">Not found</span>
                  </li>
                </ul>
              </div>
            </div>

            <div className={ROW}>
              <div className="lg:order-2">
                <h3 className={H3}>Find mistakes in your resume</h3>
                <p className="mt-4 max-w-md text-lg text-muted-foreground">
                  We point out weak lines, and layouts that company software cannot read, like tables and two columns.
                </p>
              </div>
              <div className={`${SHEET} -rotate-2 [--from:-8deg]`}>
                <p className="font-bold">Software Engineer, Company A</p>
                <ul className="mt-3 list-disc space-y-3 pl-5">
                  <li>Built billing services in Java</li>
                  <li>
                    <span className="marker marker-amber marker-scroll">Responsible for testing</span>
                    <span className="mt-1.5 block text-base font-semibold text-highlight-foreground">
                      This does not say what you did.
                    </span>
                  </li>
                </ul>
              </div>
            </div>

            <div className={ROW}>
              <div>
                <h3 className={H3}>Write better lines</h3>
                <p className="mt-4 max-w-md text-lg text-muted-foreground">
                  Get a better version of a weak line. We check it against your resume, so nothing false is added.
                </p>
              </div>
              <div className={`${SHEET} rotate-1 [--from:6deg]`}>
                <p className="text-base text-muted-foreground">Before</p>
                <p className="line-through decoration-destructive decoration-2">Responsible for testing</p>
                <p className="mt-5 text-base text-muted-foreground">After</p>
                <p className="hero-type text-2xl sm:text-[2rem]">
                  <span className="marker marker-scroll">Tested the payments page</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        id="how-it-works"
        aria-labelledby="steps-heading"
        className="scroll-mt-[var(--header-h)] bg-deep text-white"
      >
        <div className={`${SHELL} grid gap-x-16 gap-y-10 py-20 sm:py-32 lg:grid-cols-[1fr_1.35fr]`}>
          <div className="self-start lg:sticky lg:top-32">
            <h2 id="steps-heading" className={H2}>
              How we calculate
            </h2>
            <Link
              href="/rules"
              className={buttonClass('secondary', 'lg', 'mt-8 border-transparent focus-visible:outline-white')}
            >
              Read the guidelines
            </Link>
          </div>
          <ol>
            {STEPS.map((step, i) => (
              <li
                key={step.title}
                className="grid grid-cols-[2.75rem_1fr] border-t border-white/25 py-7 last:border-b sm:grid-cols-[4.5rem_1fr] sm:py-9"
              >
                <span className="hero-type text-3xl text-agree sm:text-5xl" aria-hidden="true">
                  {i + 1}
                </span>
                <div>
                  <h3 className="hero-type text-[1.7rem] leading-tight sm:text-4xl">{step.title}</h3>
                  <p className="mt-2 max-w-md text-lg text-white/85">{step.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="faq" aria-labelledby="faq-heading" className="scroll-mt-[var(--header-h)] bg-card">
        <div className={`${SHELL} grid gap-x-16 gap-y-8 py-20 sm:py-32 lg:grid-cols-[1fr_1.35fr]`}>
          <h2 id="faq-heading" className={`${H2} self-start lg:sticky lg:top-32`}>
            Common questions
          </h2>
          <div className="divide-y divide-foreground/20 border-y border-foreground/20">
            {FAQ.map(({ q, a }) => (
              <details key={q} className="disclosure group">
                <summary className="focus-ring py-5 text-lg font-semibold leading-snug sm:text-xl">
                  {q}
                  <Plus className="disclosure-icon h-6 w-6 shrink-0" aria-hidden="true" />
                </summary>
                <p className="max-w-[60ch] pb-6 text-lg text-muted-foreground">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="start-heading" className="bg-[radial-gradient(ellipse_at_50%_0%,#fbfcfc_0%,#e3e8e7_60%,#ccd4d3_100%)]">
        <div className={`${SHELL} py-24 sm:py-36`}>
          <h2 id="start-heading" className="hero-type max-w-4xl text-[2.9rem] leading-[0.98] sm:text-7xl lg:text-[5.5rem]">
            Check before <span className="marker marker-scroll">you apply</span>
          </h2>
          <Link href="/signup" className={buttonClass('primary', 'lg', 'mt-9')}>
            Create Account
          </Link>
        </div>
      </section>
    </div>
  );
}
