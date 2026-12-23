import React from 'react';

const LINES = ['w-3/5', 'w-full', 'w-4/5', 'w-full', 'w-2/3'];

/** A small page whose lines are highlighted one after another while an analysis runs. */
export function ReadingSheet() {
  return (
    <div className="sheet w-20 shrink-0 -rotate-3 space-y-2 border border-border p-3 sm:w-24" aria-hidden="true">
      {LINES.map((width, i) => (
        <span key={i} className={`relative block h-2 overflow-hidden rounded-[1px] bg-muted ${width}`}>
          <span className="scan-line absolute inset-0" style={{ '--d': `${i * 0.45}s` } as React.CSSProperties} />
        </span>
      ))}
    </div>
  );
}
