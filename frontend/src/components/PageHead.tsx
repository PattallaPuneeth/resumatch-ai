import React from 'react';
import { PaperArt, type ArtName } from '@/components/PaperArt';

interface PageHeadProps {
  title: string;
  children?: React.ReactNode;
  art: ArtName;
}

/** Title of an inner page. A printed sheet stands behind the content below it. */
export function PageHead({ title, children, art }: PageHeadProps) {
  return (
    <header className="relative pb-[5.5rem] lg:min-h-[12.5rem] lg:pb-0 lg:pr-[21rem]">
      <h1 className="font-display max-w-3xl text-[2.6rem] [overflow-wrap:anywhere] sm:text-6xl">{title}</h1>
      {children && <div className="mt-3 max-w-2xl text-lg leading-snug text-muted-foreground sm:mt-4">{children}</div>}
      <div className="pointer-events-none absolute right-1 top-[calc(100%-4.4rem)] origin-top-right scale-[0.66] lg:-top-5 lg:right-3 lg:scale-100">
        <PaperArt name={art} />
      </div>
    </header>
  );
}
