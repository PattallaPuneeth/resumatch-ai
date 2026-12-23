import React from 'react';

/** A small printed page with the person's initial, so a long list is easier to scan. Decoration only. */
export function PaperTile({ label, big = false }: { label: string; big?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`relative flex shrink-0 flex-col rounded-[2px] bg-gradient-to-br from-white to-[#eef2f0] shadow-[0_1px_2px_rgb(13_42_36/0.22),0_6px_12px_-6px_rgb(13_42_36/0.45)] ${
        big ? 'h-24 w-[4.5rem] -rotate-3 gap-1.5 p-3' : 'h-11 w-[2.1rem] gap-[3px] p-1.5'
      }`}
    >
      <span className={`hero-type leading-none text-primary ${big ? 'text-3xl' : 'text-base'}`}>{label.charAt(0).toUpperCase()}</span>
      <span className="mt-auto h-0.5 w-full bg-foreground/20" />
      <span className="h-0.5 w-full bg-foreground/20" />
      <span className="h-0.5 w-2/3 bg-foreground/20" />
    </span>
  );
}
