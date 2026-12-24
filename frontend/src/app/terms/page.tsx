import Link from 'next/link';
import type { Metadata } from 'next';
import { LegalPage, type LegalSection } from '@/components/LegalPage';

export const metadata: Metadata = {
  title: 'Terms of use - ResuMatch AI',
  description: 'The simple rules for using ResuMatch: your account, your files, and what our results mean.',
};

const SECTIONS: LegalSection[] = [
  {
    id: 'service',
    title: 'What ResuMatch does',
    body: (
      <p>
        ResuMatch compares a resume with a job post, shows what is missing, and suggests what to improve. By making an
        account you agree to these terms and to our{' '}
        <Link href="/privacy" className="text-link focus-ring">
          Privacy page
        </Link>
        .
      </p>
    ),
  },
  {
    id: 'results',
    title: 'What our results mean',
    body: (
      <ul>
        <li>A result is guidance. It is not a promise of an interview or a job.</li>
        <li>Employers make their own decisions. We do not speak for them.</li>
        <li>We use AI, and AI can make mistakes. Read every suggestion before you use it.</li>
        <li>Put only true things in your resume. You are responsible for what you send to an employer.</li>
        <li>Job suggestions come from other websites. Check a job yourself before you apply or pay anyone.</li>
      </ul>
    ),
  },
  {
    id: 'account',
    title: 'Your account',
    body: (
      <ul>
        <li>Keep your password and recovery codes safe. Without them we cannot let you back in.</li>
        <li>Each account has a monthly limit on checks. You can see yours in Account settings.</li>
        <li>You can delete your account at any time.</li>
      </ul>
    ),
  },
  {
    id: 'files',
    title: 'Your files',
    body: (
      <ul>
        <li>Your resume stays yours. You let us store and read it only to give you the service.</li>
        <li>Upload your own resume, or someone else’s only if they have agreed.</li>
        <li>You choose if AI services may see your personal details. It is off until you turn it on.</li>
      </ul>
    ),
  },
  {
    id: 'fair-use',
    title: 'Fair use',
    body: (
      <>
        <p>Please do not:</p>
        <ul>
          <li>upload viruses or files made to break the site;</li>
          <li>try to open another person’s account or files;</li>
          <li>use robots to send many requests, or get around the limits;</li>
          <li>copy our methods, or resell the service, without our written permission.</li>
        </ul>
        <p>We may stop an account that does these things.</p>
      </>
    ),
  },
  {
    id: 'law',
    title: 'Which law applies',
    body: <p>The laws of India apply to these terms.</p>,
  },
  {
    id: 'service-changes',
    title: 'Changes and breaks',
    body: (
      <p>
        The site may be down at times, and features or limits may change. If we change these terms, we will update this
        page and the date at the top.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      testId="terms-page"
      title="Terms of use"
      intro="The rules for using ResuMatch, in simple words."
      updated="24 December 2026"
      sections={SECTIONS}
    />
  );
}
