import React from 'react';

/** Sign-in and sign-up: the form on white, the two inks beside it (a slim band on phones). */
export function AuthFrame({ children, aside }: { children: React.ReactNode; aside: React.ReactNode }) {
  return (
    <div className="grid flex-1 bg-card lg:grid-cols-[1fr_1.05fr]">
      <div className="order-2 flex items-start justify-center px-4 py-8 sm:px-6 sm:py-12 lg:order-1 lg:items-center">
        <div className="w-full max-w-md">{children}</div>
      </div>
      <div className="relative isolate order-1 flex h-20 items-end overflow-hidden lg:order-2 lg:h-auto lg:p-12">
        <div className="absolute inset-0 -z-10 bg-white" aria-hidden="true">
          <div className="absolute inset-y-0 left-0 w-[62%] bg-strict mix-blend-multiply" />
          <div className="absolute inset-y-0 right-0 w-[62%] bg-lenient mix-blend-multiply" />
        </div>
        <p className="font-display hidden max-w-[22rem] text-4xl lg:block">{aside}</p>
      </div>
    </div>
  );
}
