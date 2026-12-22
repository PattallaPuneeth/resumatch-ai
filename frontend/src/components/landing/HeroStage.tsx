'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { buttonClass } from '@/components/ui/buttonClass';
import { BandScale } from '@/components/ui/BandScale';

type Reader = 'strict' | 'both' | 'lenient';

const READERS: Array<{ id: Reader; label: string }> = [
  { id: 'strict', label: 'Strict' },
  { id: 'both', label: 'Both' },
  { id: 'lenient', label: 'Non-strict' },
];

/** The sample resume. `by` says which reader counts the phrase. */
const LINES: Array<Array<string | { text: string; by: 'both' | 'lenient' }>> = [
  ['Built ', { text: 'Node.js APIs', by: 'both' }, ' serving 2M requests a day'],
  ['Designed ', { text: 'PostgreSQL schemas', by: 'both' }, ' and tuned slow queries'],
  ['Shipped every service in ', { text: 'Docker', by: 'both' }],
  ['Moved nightly jobs onto ', { text: 'RabbitMQ queues', by: 'lenient' }],
];

const NOTES: Record<Reader, string> = {
  strict: 'The job also asks for Kafka. RabbitMQ is close, but this reader wants the skill itself.',
  both: 'Green is where both readers agree. Yellow counts for the non-strict reader only.',
  lenient: 'The job also asks for Kafka. RabbitMQ is close and really used, so this reader gives credit.',
};

function inkFor(reader: Reader, by: 'both' | 'lenient') {
  if (reader === 'strict') return by === 'both' ? 'bg-strict' : 'bg-transparent';
  if (reader === 'lenient') return 'bg-lenient';
  return by === 'both' ? 'bg-agree' : 'bg-lenient';
}

/**
 * First screen of the site: the product's mechanism, working. Two fields of ink cover the page,
 * one per reader, and turn green where they overlap. Choosing a reader slides the fields and
 * re-marks the sample resume.
 */
export function HeroStage() {
  const [reader, setReader] = useState<Reader>('both');

  return (
    <section className="relative isolate overflow-hidden" aria-labelledby="hero-heading">
      <div className="absolute inset-0 -z-10 bg-white" aria-hidden="true">
        <div className="hero-ink hero-ink-strict bg-strict" data-reader={reader} />
        <div className="hero-ink hero-ink-lenient bg-lenient" data-reader={reader} />
      </div>

      <div className="mx-auto grid w-full max-w-6xl items-center gap-x-12 gap-y-9 px-4 pb-12 pt-10 sm:px-6 lg:min-h-[min(44rem,calc(100svh-4rem))] lg:grid-cols-[1.08fr_1fr] lg:py-12">
        <div>
          <h1 id="hero-heading" className="font-display text-[2.6rem] sm:text-6xl lg:text-[4.1rem]">
            Know why your resume matches a job, or why it doesn&apos;t.
          </h1>
          <p className="mt-5 max-w-[33rem] text-lg leading-relaxed">
            Two readers go through your resume next to the job post. One is strict, one is flexible. You see both
            answers, and the line that earned each one.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link href="/signup" className={buttonClass('primary', 'lg')}>
              Create Account
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </Link>
            <Link href="/dashboard" className={buttonClass('ghost', 'lg', 'hover:!bg-black/10')}>
              Go to Workspace
            </Link>
          </div>
        </div>

        <div className="w-full justify-self-center rounded-2xl bg-card p-4 shadow-[0_30px_60px_-28px_hsl(158_60%_10%/0.55)] sm:max-w-[31rem] sm:p-6 lg:justify-self-end">
          <div className="flex rounded-xl bg-secondary p-1" role="group" aria-label="Choose a reader for the sample">
            {READERS.map((r) => (
              <button
                key={r.id}
                type="button"
                aria-pressed={reader === r.id}
                onClick={() => setReader(r.id)}
                className={`focus-ring min-h-[44px] flex-1 rounded-lg text-[0.9375rem] font-semibold transition-colors duration-200 ${
                  reader === r.id
                    ? r.id === 'strict'
                      ? 'bg-strict'
                      : r.id === 'lenient'
                        ? 'bg-lenient'
                        : 'bg-agree'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <div className="mt-5">
            <p className="text-lg font-bold leading-tight">Alex Morgan</p>
            <p className="text-sm text-muted-foreground">Backend Engineer, Ledgerly, 2021 to now</p>
            <ul className="mt-3.5 space-y-2.5 text-[0.9375rem] leading-relaxed sm:text-base">
              {LINES.map((line, i) => (
                <li key={i}>
                  {line.map((part, j) =>
                    typeof part === 'string' ? (
                      <React.Fragment key={j}>{part}</React.Fragment>
                    ) : (
                      <span
                        key={j}
                        className={`rounded-[4px] px-1 py-0.5 font-semibold transition-colors duration-500 [box-decoration-break:clone] ${inkFor(reader, part.by)}`}
                      >
                        {part.text}
                      </span>
                    )
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-5 border-t border-border pt-4" aria-live="polite">
            <div className="grid grid-cols-2 gap-4">
              <SampleReading label="Strict reader" band="Potential Fit" dim={reader === 'lenient'} />
              <SampleReading label="Non-strict reader" band="Good Fit" dim={reader === 'strict'} />
            </div>
            <p className="mt-4 min-h-[2.8rem] text-sm leading-relaxed text-muted-foreground">{NOTES[reader]}</p>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Sample resume and job, made up for this page.</p>
        </div>
      </div>
    </section>
  );
}

function SampleReading({ label, band, dim }: { label: string; band: 'Potential Fit' | 'Good Fit'; dim: boolean }) {
  return (
    <div className={`transition-opacity duration-300 ${dim ? 'opacity-40' : ''}`} aria-hidden={dim}>
      <p className="text-sm font-medium">{label}</p>
      <p className="text-xl font-extrabold tracking-tight sm:text-2xl">{band}</p>
      <BandScale band={band} className="mt-2" />
    </div>
  );
}
