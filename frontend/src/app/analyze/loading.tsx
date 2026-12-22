import React from 'react';
import { Skeleton } from '@/components/ui/Skeleton';

export default function AnalyzeLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10" role="status">
      <span className="sr-only">Loading analyze workspace...</span>
      <Skeleton className="h-10 w-72 max-w-full" />
      <Skeleton className="mt-3 h-5 w-80 max-w-full" />
      <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Skeleton className="h-80 !rounded-2xl" />
        <Skeleton className="h-64 !rounded-2xl" />
      </div>
    </div>
  );
}
