'use client';

import React, { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Footer } from '@/components/Footer';
import { useAuth } from '@/lib/authContext';

const USER_PAGES = ['/dashboard', '/analyze', '/improve', '/account', '/upload'];

/** The admin account has no resumes of its own, so the user pages send it back to the admin page. */
export function AdminGate({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const away = user?.role === 'ADMIN' && USER_PAGES.some((p) => pathname === p || pathname?.startsWith(`${p}/`));

  useEffect(() => {
    if (away) router.replace('/admin');
  }, [away, router]);

  return away ? null : children;
}

export function SiteFooter() {
  const { user } = useAuth();
  return user?.role === 'ADMIN' ? null : <Footer />;
}
