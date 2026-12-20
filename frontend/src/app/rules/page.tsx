import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Rules: strict and non-strict readings - ResuMatch AI',
  description: 'How the strict and non-strict readings decide No Fit, Potential Fit and Good Fit, and how to choose one.',
};

const BANDS = [
  { name: 'No Fit', style: 'border-rose-300 bg-rose-50 text-rose-900', text: 'Too much of what the job needs is missing, or the kind of work is different.' },
  { name: 'Potential Fit', style: 'border-amber-300 bg-amber-50 text-amber-900', text: 'A real chance, but there are gaps to check or to close.' },
  { name: 'Good Fit', style: 'border-emerald-300 bg-emerald-50 text-emerald-900', text: 'The main needs are shown in your resume with only small gaps.' },
];

export default function RulesPage() {
  return (
    <div className="container mx-auto max-w-3xl px-4 py-10 space-y-8" data-testid="rules-page">
      <header className="space-y-2">
        <h1 className="font-display text-3xl font-semibold">Strict and non-strict readings</h1>
        <p className="text-sm text-slate-700">
          Every match shows two answers side by side. They use the same facts from your resume; only the rule for
          turning the facts into a band is different. Read both below, then decide which reading fits the job you are
          applying to. We do not pick one for you.
        </p>
      </header>

      <section aria-labelledby="bands" className="space-y-3">
        <h2 id="bands" className="text-lg font-bold">The three bands</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {BANDS.map((b) => (
            <div key={b.name} className={`rounded-lg border p-3 ${b.style}`}>
              <p className="font-bold">{b.name}</p>
              <p className="text-xs mt-1">{b.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="strict" className="space-y-2">
        <h2 id="strict" className="text-lg font-bold">Strict reader: like a hard screen</h2>
        <p className="text-sm text-slate-700">Choose this when the company is picky, the job lists must-haves, or many people apply.</p>
        <ul className="list-disc pl-5 text-sm space-y-1 text-slate-800">
          <li>A skill only counts when your resume shows it in real work. A word in a skills list is &ldquo;only listed&rdquo; and does not count as shown.</li>
          <li>A close skill (for example one cloud instead of another) does not count.</li>
          <li><strong>No Fit</strong> if: the kind of work is different; the years are far below the ask; two or more core skills are missing (when half the core is missing, or one of the first three is); the main core skill is missing; one core skill is missing and the job&rsquo;s first (main) requirement is only listed; one core skill is missing and your resume has a quality problem (for example template text left in); the last matching job ended more than 5 years ago; or your resume says you do not meet a visa, licence or clearance rule.</li>
          <li><strong>Good Fit</strong> only if every core skill is shown, no non-core skill is missing, and there is no quality problem in the resume.</li>
          <li>Anything in between is <strong>Potential Fit</strong>.</li>
        </ul>
      </section>

      <section aria-labelledby="lenient" className="space-y-2">
        <h2 id="lenient" className="text-lg font-bold">Non-strict reader: like a flexible recruiter</h2>
        <p className="text-sm text-slate-700">Choose this when the company hires people who can learn fast, or the job is open to career changers in the same field.</p>
        <ul className="list-disc pl-5 text-sm space-y-1 text-slate-800">
          <li>A close skill that you really used can stand in for a missing non-core skill.</li>
          <li><strong>No Fit</strong> only if: the kind of work is different; the years are far below the ask; half the core is missing with no close skill and the main core skill is missing; or you do not meet a stated visa, licence or clearance rule.</li>
          <li><strong>Good Fit</strong> if every core skill is shown, at most two small gaps remain, the years are not short, and the last matching job is recent.</li>
          <li>The non-strict answer is never lower than the strict answer.</li>
        </ul>
      </section>

      <section aria-labelledby="how" className="space-y-2">
        <h2 id="how" className="text-lg font-bold">How we check</h2>
        <ul className="list-disc pl-5 text-sm space-y-1 text-slate-800">
          <li>An AI reads the job and your resume and lists the facts with a short quote for each skill.</li>
          <li>Our code checks every quote against your resume. A quote that cannot be found is marked &ldquo;could not confirm&rdquo; and never counts as proof.</li>
          <li>Our code reads the dates in your resume and merges overlapping jobs. The AI may decide which jobs match the job, but it cannot claim more years, or a later end date, than your dates allow.</li>
          <li>Fixed rules (above) turn the facts into the two bands. The same facts always give the same bands.</li>
          <li>We assume location, visa, clearance and licence rules are met unless your resume says otherwise. We cannot check them.</li>
          <li>This is not a promise of an interview or a job.</li>
        </ul>
      </section>

      <p className="text-sm">
        <Link href="/analyze" className="font-semibold text-primary underline">Back to Analyze</Link>
      </p>
    </div>
  );
}
