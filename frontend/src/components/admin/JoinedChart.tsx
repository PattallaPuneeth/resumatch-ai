'use client';

import React, { useState } from 'react';

const day = (date: string) =>
  new Date(`${date}T00:00:00+05:30`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

/** Sign-ups per day. The line above the bars reads out the day under the pointer or finger. */
export function JoinedChart({ joined }: { joined: { date: string; people: number }[] }) {
  const [active, setActive] = useState<number | null>(null);
  const total = joined.reduce((sum, d) => sum + d.people, 0);
  const max = Math.max(1, ...joined.map((d) => d.people));
  const picked = active === null ? null : joined[active];

  return (
    <figure className="min-w-0">
      <figcaption className="flex items-baseline justify-between gap-4 text-white/80">
        <span>{picked ? day(picked.date) : 'Joined in the last 30 days'}</span>
        <strong className="hero-type text-2xl tabular-nums text-white">{(picked ? picked.people : total).toLocaleString('en-IN')}</strong>
      </figcaption>
      <div className="mt-2 flex h-24 touch-pan-y items-stretch border-b border-white/30" aria-hidden="true" onPointerLeave={() => setActive(null)}>
        {joined.map((d, i) => (
          <div key={d.date} className="flex flex-1 items-end px-px" onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)}>
            {d.people > 0 && (
              <div
                className={`mx-auto w-full max-w-3 rounded-t transition-opacity duration-150 ${active === null || active === i ? '' : 'opacity-45'}`}
                style={{ height: `max(3px, ${(d.people / max) * 100}%)`, background: 'hsl(var(--agree))' }}
              />
            )}
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-sm text-white/80" aria-hidden="true">
        <span>{day(joined[0].date)}</span>
        <span>Today</span>
      </div>
      <table className="sr-only">
        <caption>People who joined, by day</caption>
        <tbody>
          {joined
            .filter((d) => d.people > 0)
            .map((d) => (
              <tr key={d.date}>
                <th scope="row">{day(d.date)}</th>
                <td>{d.people}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </figure>
  );
}
