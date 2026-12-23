import React from 'react';
import { Skeleton } from '@/components/ui/Skeleton';

export default function ImproveLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-9 sm:px-6 sm:py-14" role="status">
      <span className="sr-only">Loading improve resume page...</span>
      <Skeleton className="h-14 w-96 max-w-full" />
      <Skeleton className="mt-3 h-5 w-80 max-w-full" />
      <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Skeleton className="h-80 !rounded-lg" />
        <Skeleton className="h-64 !rounded-lg" />
      </div>
    </div>
  );
}
