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
      <h1 className="font-display text-3xl sm:text-4xl">Page Not Found</h1>
      <p className="mt-3 max-w-xl text-lg text-muted-foreground">
        This page may have been deleted or moved. Please check the link.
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
