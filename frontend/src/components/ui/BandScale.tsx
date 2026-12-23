import React from 'react';
import type { FitBand } from '@/lib/apiClient';

const BANDS: FitBand[] = ['No Fit', 'Potential Fit', 'Good Fit'];

/** Text colour for each answer; the words are always shown too. */
export const BAND_TEXT: Record<FitBand, string> = {
  'No Fit': 'text-destructive',
  'Potential Fit': 'text-highlight-foreground',
  'Good Fit': 'text-primary',
};

/** Where a band sits on the three-step scale. The band name is always written next to it. */
export function BandScale({ band, className = '' }: { band: FitBand; className?: string }) {
  const level = BANDS.indexOf(band);
  return (
    <span className={`flex w-full max-w-[9rem] gap-1 ${BAND_TEXT[band]} ${className}`} aria-hidden="true">
      {BANDS.map((b, i) => (
        <span
          key={b}
          className={`h-2 flex-1 rounded-sm border border-current ${i <= level ? 'bg-current' : 'bg-transparent'}`}
        />
      ))}
    </span>
  );
}
