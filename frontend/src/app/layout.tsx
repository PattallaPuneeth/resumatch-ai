import type { Metadata, Viewport } from 'next';
import { Mona_Sans } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/providers';
import { Footer } from '@/components/Footer';
import { Navbar } from '@/components/Navbar';

// Self-hosted at build time by next/font: no request to Google from the browser.
// One variable face for everything; headings use its wide cut (see .font-display).
const monaSans = Mona_Sans({ subsets: ['latin'], display: 'swap', axes: ['wdth'], variable: '--font-sans' });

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
  themeColor: '#f4f8f6',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={monaSans.variable}>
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
            {children}
          </main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
