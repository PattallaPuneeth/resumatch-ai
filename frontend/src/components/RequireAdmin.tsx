'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/authContext';
import { RequireLogin } from '@/components/RequireLogin';
import { Skeleton } from '@/components/ui/Skeleton';
import { buttonClass } from '@/components/ui/buttonClass';

export function AdminLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-9 sm:px-6 sm:py-14" role="status">
      <span className="sr-only">Loading admin page...</span>
      <Skeleton className="h-14 w-72 max-w-full" />
      <Skeleton className="mt-8 h-24 !rounded-lg" />
      <Skeleton className="mt-5 h-96 !rounded-lg" />
    </div>
  );
}

function AdminOnly({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (user?.role === 'ADMIN') return children;
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-9 sm:px-6 sm:py-14">
      <div className="panel panel-pad max-w-xl">
        <h1 className="panel-title">Only the admin can open this page</h1>
        <p className="mt-1 text-muted-foreground">You are logged in as {user?.username}.</p>
        <Link href="/dashboard" className={buttonClass('primary', 'md', 'mt-4')}>
          Go to Dashboard
        </Link>
      </div>
    </div>
  );
}

/** Decides what to show. The data itself is guarded on the server, which checks the role on every request. */
export function RequireAdmin({ path, children }: { path: string; children: React.ReactNode }) {
  return (
    <Suspense fallback={<AdminLoading />}>
      <RequireLogin path={path} fallback={<AdminLoading />}>
        <AdminOnly>{children}</AdminOnly>
      </RequireLogin>
    </Suspense>
  );
}
