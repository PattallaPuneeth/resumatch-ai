import React from 'react';

/** Words taken from the resume, highlighted like on paper. `order` staggers a list of them. */
export function Marked({ children, order = 0 }: { children: React.ReactNode; order?: number }) {
  return (
    <span className="marker marker-soft sweep-once" style={{ '--d': `${Math.min(order, 8) * 90}ms` } as React.CSSProperties}>
      {children}
    </span>
  );
}
