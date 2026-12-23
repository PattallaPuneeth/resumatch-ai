import React from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { SampleResult } from '@/components/landing/SampleResult';
import { buttonClass } from '@/components/ui/buttonClass';
import { STEPS } from '@/lib/howItWorks';

const FEATURES = [
  {
    title: 'Check your resume for a job',
    text: 'Paste the job description. We show which skills your resume proves, and which ones are missing.',
    example: 'Java: found in your work at Company A. PostgreSQL: not found.',
  },
  {
    title: 'Find mistakes in your resume',
    text: 'We point out weak lines, and layouts that company software cannot read, like tables and two columns.',
    example: '“Responsible for testing” does not say what you did.',
  },
  {
    title: 'Write better lines',
    text: 'Get a better version of a weak line. We check it against your resume, so nothing false is added.',
    example: '“Responsible for testing” becomes “Tested the payments page”.',
  },
];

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

const H2 = 'text-2xl font-bold sm:text-3xl';
const SHELL = 'mx-auto w-full max-w-6xl px-4 sm:px-6';

export default function HomePage() {
  return (
    <div className="w-full flex-1 bg-card">
      <section aria-labelledby="hero-heading">
        <div className={`${SHELL} grid items-center gap-x-14 gap-y-9 py-10 sm:py-14 lg:grid-cols-[1fr_1.1fr] lg:py-20`}>
          <div>
            <h1 id="hero-heading" className="text-[2.1rem] font-bold leading-tight sm:text-5xl sm:leading-tight">
              Check if your resume fits the job
            </h1>
            <p className="mt-4 max-w-[32rem] text-lg text-muted-foreground">
              Upload your resume and paste the job description. See what matches, what is missing, and what to fix
              before you apply.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link href="/signup" className={buttonClass('primary', 'lg')}>
                Create Account
              </Link>
              <Link href="/dashboard" className={buttonClass('secondary', 'lg')}>
                Go to Workspace
              </Link>
            </div>
          </div>
          <SampleResult />
        </div>
      </section>

      <section aria-labelledby="features-heading" className="border-t border-border">
        <div className={`${SHELL} py-12 sm:py-16`}>
          <h2 id="features-heading" className={H2}>
            What you can do here
          </h2>
          <div className="mt-6 divide-y divide-border">
            {FEATURES.map((f) => (
              <div key={f.title} className="grid gap-x-10 gap-y-2 py-5 md:grid-cols-[1fr_1.4fr_1.2fr]">
                <h3 className="text-lg font-bold leading-snug">{f.title}</h3>
                <p>{f.text}</p>
                <p className="text-muted-foreground">
                  <span className="font-semibold">Example:</span> {f.example}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        id="how-it-works"
        aria-labelledby="steps-heading"
        className="scroll-mt-[var(--header-h)] border-t border-border bg-background"
      >
        <div className={`${SHELL} py-12 sm:py-16`}>
          <h2 id="steps-heading" className={H2}>
            How we calculate
          </h2>
          <ol className="mt-6 max-w-3xl list-decimal space-y-4 pl-6 marker:font-bold">
            {STEPS.map((step) => (
              <li key={step.title} className="pl-2">
                <h3 className="font-bold">{step.title}</h3>
                <p className="text-muted-foreground">{step.detail}</p>
              </li>
            ))}
          </ol>
          <Link href="/rules" className="text-link focus-ring mt-6 inline-block py-2">
            Read the guidelines
          </Link>
        </div>
      </section>

      <section id="faq" aria-labelledby="faq-heading" className="scroll-mt-[var(--header-h)] border-t border-border">
        <div className={`${SHELL} py-12 sm:py-16`}>
          <h2 id="faq-heading" className={H2}>
            Common questions
          </h2>
          <div className="mt-6 max-w-3xl divide-y divide-border border-y border-border">
            {FAQ.map(({ q, a }) => (
              <details key={q} className="disclosure group">
                <summary className="focus-ring py-3 font-semibold">
                  {q}
                  <Plus className="disclosure-icon h-5 w-5 shrink-0" aria-hidden="true" />
                </summary>
                <p className="pb-4 text-muted-foreground">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
