import React from 'react';
import Link from 'next/link';
import { LogoMark } from '@/components/ui/Logo';

const COLUMNS = [
  {
    title: 'Learn',
    links: [
      { href: '/#how-it-works', label: 'How it works' },
      { href: '/rules', label: 'Guidelines' },
      { href: '/#faq', label: 'Questions' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { href: '/privacy', label: 'Privacy' },
      { href: '/terms', label: 'Terms of use' },
    ],
  },
  {
    title: 'Use it',
    links: [
      { href: '/dashboard', label: 'Your resumes' },
      { href: '/analyze', label: 'Check a resume' },
      { href: '/improve', label: 'Improve a resume' },
      { href: '/account', label: 'Account settings' },
    ],
  },
];

export function Footer() {
  return (
    <footer className="bg-deep text-white pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom,0px))]">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.6fr_2fr] ">
        <div>
          <p className="flex items-center gap-2">
            <LogoMark className="h-7 w-7 brightness-[1.9]" />
            <span className="font-display text-2xl">ResuMatch</span>
          </p>
          <p className="mt-4 max-w-xs leading-relaxed text-white/80">
            Check your resume against a job before you apply. Made for job seekers in India.
          </p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-6 sm:grid-cols-3">
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <h2 className="font-bold">{col.title}</h2>
              <ul className="mt-1">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="inline-flex min-h-[44px] items-center rounded text-white/80 underline-offset-4 transition-colors hover:text-white hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <p className="border-t border-white/20 pt-5 text-sm text-white/80 md:col-span-2">
          Results are guidance, not a promise of an interview. Your files stay private to your account.
        </p>
      </div>
    </footer>
  );
}
