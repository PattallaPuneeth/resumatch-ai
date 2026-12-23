'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { useAuth } from '@/lib/authContext';
import { LayoutDashboard, User, LogOut, ScanText, Wand2, BookOpen, Users } from 'lucide-react';
import { LogoMark } from '@/components/ui/Logo';
import { buttonClass } from '@/components/ui/buttonClass';

const NAV_LINKS = [
  { href: '/dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { href: '/analyze', label: 'Analyze', Icon: ScanText },
  { href: '/improve', label: 'Improve', Icon: Wand2 },
  { href: '/rules', label: 'Guidelines', Icon: BookOpen },
  { href: '/account', label: 'Account', Icon: User },
];

/** The admin's menu. Guidelines makes room for it (it is still in the footer), so five tabs fit on a phone. */
const ADMIN_LINKS = [{ href: '/admin', label: 'Admin', Icon: Users }, ...NAV_LINKS.filter((l) => l.href !== '/rules')];

/** What a visitor sees before signing in */
const SITE_LINKS = [
  { href: '/#how-it-works', label: 'How it works' },
  { href: '/rules', label: 'Guidelines' },
  { href: '/#faq', label: 'Questions' },
];

const SPRING = { type: 'spring', stiffness: 520, damping: 42 } as const;

/** Top bar everywhere. On phones a signed-in user moves between screens with the bottom tab bar. */
export function Navbar() {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const links = user?.role === 'ADMIN' ? ADMIN_LINKS : NAV_LINKS;
  const isActive = (href: string) => pathname === href || (href === '/admin' && !!pathname?.startsWith('/admin/'));

  // The footer reserves this height so the tab bar never covers page content
  useEffect(() => {
    const root = document.documentElement;
    const query = window.matchMedia('(max-width: 767px)');
    const apply = () => root.style.setProperty('--tabbar-h', isAuthenticated && query.matches ? '4rem' : '0px');
    apply();
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, [isAuthenticated]);

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-foreground/10 bg-card pt-[env(safe-area-inset-top,0px)]">
        <div className="mx-auto flex h-[var(--header-h)] w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-8">
            <Link href="/" className="focus-ring flex min-h-[44px] items-center gap-2 rounded-lg">
              <LogoMark />
              <span className="font-display text-lg sm:text-xl">ResuMatch</span>
            </Link>

            {isAuthenticated && (
              <nav className="hidden items-center gap-1 md:flex" aria-label="Main Navigation">
                {links.map(({ href, label }) => {
                  const active = isActive(href);
                  return (
                    <Link
                      key={href}
                      href={href}
                      aria-current={active ? 'page' : undefined}
                      className={`focus-ring relative flex min-h-[44px] items-center rounded-lg px-3 text-[0.9375rem] transition-colors ${
                        active ? 'font-bold text-foreground' : 'font-medium text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="nav-ink"
                          className="absolute inset-x-3 bottom-1 h-0.5 bg-primary"
                          transition={SPRING}
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative">{label}</span>
                    </Link>
                  );
                })}
              </nav>
            )}
          </div>

          <div className="flex items-center gap-1 sm:gap-2">
            {!isLoading && !isAuthenticated && (
              <nav aria-label="Site" className="hidden items-center md:flex">
                {SITE_LINKS.map(({ href, label }) => (
                  <Link key={href} href={href} className={buttonClass('ghost', 'sm')}>
                    {label}
                  </Link>
                ))}
              </nav>
            )}
            {/* While the session check runs, show nothing rather than a misleading "Log in" */}
            {isLoading ? (
              <span aria-hidden="true" className="inline-block h-11 w-40" />
            ) : isAuthenticated ? (
              <>
                <span className="hidden max-w-[14rem] truncate text-sm font-medium text-muted-foreground lg:inline">
                  {user?.username}
                </span>
                <button type="button" onClick={handleLogout} className={buttonClass('ghost', 'sm', 'max-[359px]:px-2')}>
                  <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
                  <span>Log out</span>
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className={buttonClass('ghost', 'sm', 'max-[359px]:px-2')}>
                  Log in
                </Link>
                <Link href="/signup" className={buttonClass('primary', 'sm', 'sm:px-4')}>
                  Sign up
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {isAuthenticated && (
        <nav
          aria-label="Mobile Navigation"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card pb-[env(safe-area-inset-bottom,0px)] md:hidden"
        >
          <ul className="mx-auto grid h-16 max-w-md grid-cols-5">
            {links.map(({ href, label, Icon }) => {
              const active = isActive(href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? 'page' : undefined}
                    className={`focus-ring flex h-full select-none flex-col items-center justify-center gap-0.5 rounded-lg text-xs transition-transform duration-100 active:scale-95 ${
                      active ? 'font-bold text-foreground' : 'font-medium text-muted-foreground'
                    }`}
                  >
                    <span className="relative flex h-7 w-14 items-center justify-center">
                      {active && (
                        <motion.span
                          layoutId="tab-ink"
                          className="absolute inset-0 rounded-full bg-accent"
                          transition={SPRING}
                          aria-hidden="true"
                        />
                      )}
                      <Icon className="relative h-5 w-5" aria-hidden="true" />
                    </span>
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </>
  );
}
