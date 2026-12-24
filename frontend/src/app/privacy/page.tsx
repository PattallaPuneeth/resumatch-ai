import Link from 'next/link';
import type { Metadata } from 'next';
import { LegalPage, type LegalSection } from '@/components/LegalPage';

export const metadata: Metadata = {
  title: 'Privacy - ResuMatch AI',
  description: 'What ResuMatch keeps, what goes to AI services, and how you control your personal details.',
};

// Every line here describes what the code really does. Change this page when the code changes.
const SECTIONS: LegalSection[] = [
  {
    id: 'keep',
    title: 'What we keep',
    body: (
      <ul>
        <li>Your username and your password. The password is stored scrambled, so we cannot read it.</li>
        <li>The resume files you upload, and the text and skills we read from them.</li>
        <li>The job posts you paste, and the results we make for you.</li>
        <li>How many checks you have used this month.</li>
        <li>A security log: sign-ins and account changes, with the time, IP address and browser.</li>
      </ul>
    ),
  },
  {
    id: 'ai',
    title: 'What AI services see',
    body: (
      <>
        <p>
          We use an AI service run by another company, Groq, to read your resume and explain the result. It gets the
          resume text and the job post. You decide if it also gets your personal details.
        </p>
        <p>
          <strong>Off (how every account starts).</strong> Before the text leaves us, we replace your name, phone number,
          email, links, address and date of birth with blanks such as “[phone]”. We do the same for lines like father’s
          name, gender, marital status, Aadhaar and PAN.
        </p>
        <p>
          <strong>On.</strong> The text goes as you wrote it, personal details included. We tell the AI not to use them to
          judge you and not to repeat them.
        </p>
        <p>
          Hiding is done by software. It can miss a detail written in an unusual way, so leave out anything you would not
          want to share, such as Aadhaar or PAN numbers. Company and college names are not hidden, because they are part
          of your work history.
        </p>
        <p>
          You can change the choice any time in <Link href="/account" className="text-link focus-ring">Account settings</Link>.
          It applies to every check that runs after that. It cannot take back text that was already sent.
        </p>
        <p>
          Groq says it does not normally keep the text we send, but it may keep some for up to 30 days to fix problems
          and stop misuse. Its computers may be outside India. We do not train AI on your files ourselves.
        </p>
      </>
    ),
  },
  {
    id: 'jobs',
    title: 'Job suggestions',
    body: (
      <p>
        When you ask for job suggestions, we send a web search service a short search made from job titles, skills and the
        place you typed. We do not send your resume to it.
      </p>
    ),
  },
  {
    id: 'share',
    title: 'Who can see your files',
    body: (
      <ul>
        <li>Other users cannot see your resumes, job posts or results.</li>
        <li>
          The person who runs this site can see your account details: your username, the name, email and phone number
          found in your resumes, your file names, the job titles you added, your scores and your sign-in times. Each time
          they open your details, it is written in the security log.
        </li>
        <li>They can also delete your resumes, job posts or account, block your account, log you out and change your monthly limit.</li>
        <li>The admin page does not show your password, the full text of your resume or the file itself.</li>
        <li>Files are in private storage. A download link works only for a short time.</li>
        <li>We do not show your resume to employers or recruiters.</li>
        <li>There are no ads and no ad tracking on this site.</li>
      </ul>
    ),
  },
  {
    id: 'cookies',
    title: 'Cookies',
    body: <p>We use cookies only to keep you signed in and to protect your account. They last up to 14 days.</p>,
  },
  {
    id: 'delete',
    title: 'Deleting your data',
    body: (
      <>
        <p>
          You can delete one resume, or your whole account, whenever you want. Deleting the account removes your resumes,
          job posts and results.
        </p>
        <p>
          Two things stay after that. The security log stays, so we can look into misuse. Saved AI answers can stay for
          about a day before they clear on their own.
        </p>
      </>
    ),
  },
  {
    id: 'leak',
    title: 'If your data is leaked',
    body: (
      <p>
        No system is perfectly safe. If someone gets your data without permission, we will tell the affected users within
        72 hours of finding out.
      </p>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to this page',
    body: <p>If we change how we handle your data, we will update this page and the date at the top.</p>,
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      testId="privacy-page"
      title="Privacy"
      intro="Your resume is personal. This page says what we keep, what goes out to AI services, and what you can control."
      updated="24 December 2026"
      sections={SECTIONS}
    />
  );
}
