import type { Metadata, Viewport } from 'next';
import { Anek_Latin, Mukta } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/providers';
import { AdminGate, SiteFooter } from '@/components/AdminGate';
import { Navbar } from '@/components/Navbar';

// Self-hosted at build time by next/font: no request to Google from the browser.
// Mukta is a plain, readable face by the Indian foundry Ek Type.
const mukta = Mukta({
  subsets: ['latin'],
  display: 'swap',
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
});

// Headings. Also by Ek Type, made to sit with Mukta.
const anek = Anek_Latin({ subsets: ['latin'], display: 'swap', variable: '--font-hero' });

export const metadata: Metadata = {
  title: 'ResuMatch AI - Resume Matching & Improvement',
  description:
    'See how an applicant tracking system reads your resume, compare it with a job post, and find the skills you are missing.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  themeColor: '#ffffff',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-IN" className={`${mukta.variable} ${anek.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-white"
        >
          Skip to main content
        </a>
        <Providers>
          <Navbar />
          <main id="main-content" tabIndex={-1} className="flex flex-1 flex-col focus:outline-none">
            <AdminGate>{children}</AdminGate>
          </main>
          <SiteFooter />
        </Providers>
      </body>
    </html>
  );
}
