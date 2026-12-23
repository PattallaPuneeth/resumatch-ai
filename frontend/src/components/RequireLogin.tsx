'use client';

import React, { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/authContext';

interface RequireLoginProps {
  /** Page to come back to after login. A picked resume in the address is kept. */
  path: string;
  fallback: React.ReactNode;
  children: React.ReactNode;
}

/** Sends logged-out visitors to log in. The page inside loads data at once, so it mounts only after that check. */
export function RequireLogin({ path, fallback, children }: RequireLoginProps) {
  const router = useRouter();
  const resumeId = useSearchParams().get('resumeId');
  const { isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      const back = resumeId ? `${path}?resumeId=${encodeURIComponent(resumeId)}` : path;
      router.replace(`/login?next=${encodeURIComponent(back)}`);
    }
  }, [isLoading, isAuthenticated, path, resumeId, router]);

  return isAuthenticated ? children : fallback;
}
