import React from 'react';

/** Sign-in and sign-up: one sheet on the table, with another lying under it. */
export function AuthFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 items-start justify-center overflow-hidden px-4 py-9 sm:px-6 sm:py-16">
      <div className="relative w-full max-w-md">
        <div className="sheet absolute inset-0 translate-x-2 translate-y-1 rotate-[2.5deg] sm:translate-x-5 sm:rotate-[5deg]" aria-hidden="true" />
        <div className="sheet relative px-5 py-8 sm:p-10">{children}</div>
      </div>
    </div>
  );
}
