import React from 'react';

/** Sign-in and sign-up: one plain box in the middle of the page. */
export function AuthFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 items-start justify-center bg-card sm:bg-background sm:px-6 sm:py-14">
      <div className="w-full max-w-md bg-card px-4 py-8 sm:rounded-lg sm:border sm:border-border sm:p-8">{children}</div>
    </div>
  );
}
