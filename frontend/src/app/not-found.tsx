import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { buttonClass } from '@/components/ui/buttonClass';

export const metadata: Metadata = {
  title: 'Page Not Found | ResuMatch AI',
};

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-16 sm:px-6">
      <p className="font-display text-[7rem] leading-none sm:text-[11rem]" aria-hidden="true">
        <span className="inline-block bg-strict px-2 py-3">4</span>
        <span className="inline-block bg-agree px-2 py-3">0</span>
        <span className="inline-block bg-lenient px-2 py-3">4</span>
      </p>
      <h1 className="font-display mt-8 text-3xl sm:text-4xl">Page Not Found</h1>
      <p className="mt-3 max-w-xl text-lg text-muted-foreground">
        Neither reader could find this page. It may have been deleted, moved, or never existed.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link href="/dashboard" className={buttonClass('primary', 'lg')}>
          Go to Dashboard
        </Link>
        <Link href="/analyze" className={buttonClass('secondary', 'lg')}>
          Resume Analysis
        </Link>
      </div>
    </div>
  );
}
