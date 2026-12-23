'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/buttonClass';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log safe error telemetry without exposing sensitive information
    console.error('Unhandled application error:', error.message);
  }, [error]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-16 sm:px-6">
      <h1 className="font-display text-5xl sm:text-7xl">Something went wrong</h1>
      <p className="mt-4 max-w-xl text-lg text-muted-foreground">
        This page hit an unexpected error. Your resumes and results are saved. Try the page again, or go back to the
        dashboard.
      </p>
      {error.digest && (
        <p className="mt-3 font-mono text-sm text-muted-foreground">Error digest: {error.digest}</p>
      )}
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Button size="lg" onClick={() => reset()}>
          Try Again
        </Button>
        <Link href="/dashboard" className={buttonClass('secondary', 'lg')}>
          Go to Dashboard
        </Link>
      </div>
    </div>
  );
}
