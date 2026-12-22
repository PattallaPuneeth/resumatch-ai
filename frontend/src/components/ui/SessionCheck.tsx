import React from 'react';
import { Loader2 } from 'lucide-react';

/** Shown for the moment it takes to confirm who is signed in. */
export function SessionCheck() {
  return (
    <div className="flex min-h-[50vh] flex-1 flex-col items-center justify-center gap-3" role="status">
      <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
      <span className="text-sm font-medium text-muted-foreground">Verifying session...</span>
    </div>
  );
}
