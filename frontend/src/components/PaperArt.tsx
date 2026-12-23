import React from 'react';

/** Printed sheets standing in light, drawn with plain CSS so inner pages stay fast. Decoration only. */

type Mark = 'good' | 'close';
type Line = string | { text: string; mark?: Mark; hidden?: boolean };

function Sheet({ title, lines, className = '' }: { title: string; lines: Line[]; className?: string }) {
  return (
    <div className={`paper-3d w-60 rounded-[2px] bg-gradient-to-br from-white to-[#f1f4f3] px-6 pb-16 pt-6 text-[0.8125rem] leading-[1.95] ${className}`}>
      <p className="hero-type border-b border-foreground/20 pb-2 text-xl leading-tight">{title}</p>
      <div className="mt-2">
        {lines.map((l, i) => {
          const line = typeof l === 'string' ? { text: l } : l;
          const delay = { '--d': `${500 + i * 130}ms` } as React.CSSProperties;
          return (
            <p key={line.text} className="whitespace-nowrap">
              {line.hidden ? (
                <span className="marker marker-ink sweep-once text-transparent" style={delay}>
                  {line.text}
                </span>
              ) : line.mark ? (
                <span className={`marker sweep-once ${line.mark === 'close' ? 'marker-amber' : ''}`} style={delay}>
                  {line.text}
                </span>
              ) : (
                line.text
              )}
            </p>
          );
        })}
      </div>
    </div>
  );
}

const JOB: Line[] = ['Pune. Full time.', { text: 'Java, 2 years', mark: 'good' }, { text: 'Spring Boot', mark: 'good' }, { text: 'PostgreSQL', mark: 'close' }, 'Docker'];
const RESUME: Line[] = [
  'Company A, Pune',
  { text: 'Built services in Java', mark: 'good' },
  { text: 'APIs with Spring Boot', mark: 'good' },
  { text: 'Payments in MySQL', mark: 'close' },
  'B.Tech, Computer Science',
];
const PRIVATE: Line[] = [{ text: 'person.b@example.com', hidden: true }, { text: 'Phone number here', hidden: true }, 'Java Developer', 'Company A, Pune', 'Spring Boot, MySQL'];

export type ArtName = 'resume' | 'pair' | 'private';

export function PaperArt({ name }: { name: ArtName }) {
  return (
    <div className="flex items-start justify-end" aria-hidden="true">
      {name === 'pair' && <Sheet title="Java Developer" lines={JOB} className="paper-3d-left -mr-6" />}
      <Sheet title="Person B" lines={name === 'private' ? PRIVATE : RESUME} />
    </div>
  );
}
