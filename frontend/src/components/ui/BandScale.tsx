import React from 'react';
import type { FitBand } from '@/lib/apiClient';

const BANDS: FitBand[] = ['No Fit', 'Potential Fit', 'Good Fit'];

/** Where a band sits on the three-step scale. The band name is always written next to it. */
export function BandScale({ band, className = '' }: { band: FitBand; className?: string }) {
  const level = BANDS.indexOf(band);
  return (
    <span className={`flex w-full max-w-[13rem] gap-1 ${className}`} aria-hidden="true">
      {BANDS.map((b, i) => (
        <span
          key={b}
          className={`h-2 flex-1 rounded-sm border-[1.5px] border-foreground ${i <= level ? 'bg-foreground' : 'bg-transparent'}`}
        />
      ))}
    </span>
  );
}
