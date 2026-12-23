'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/authContext';
import { Notice } from '@/components/ui/Notice';

/**
 * The user's own choice: may outside AI services see the personal details in their resume?
 * The switch moves only after the server has saved the choice, so it never shows something untrue.
 */
export function AiPrivacyChoice({ className = '' }: { className?: string }) {
  const { user, setSharePersonalInfoWithAi } = useAuth();
  const [isSaving, setIsSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const isOn = user?.sharePersonalInfoWithAi === true;

  const toggle = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setFailed(false);
    try {
      await setSharePersonalInfoWithAi(!isOn);
    } catch {
      setFailed(true);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className={className} data-testid="ai-privacy-choice">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p id="ai-privacy-label" className="font-bold leading-snug">
            Send my personal details to AI
          </p>
          <p id="ai-privacy-state" role="status" className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {isOn
              ? 'On. AI gets your resume text as it is, with your name, phone, email and address.'
              : 'Off. We hide your name, phone, email, links and address before AI reads your resume.'}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={isOn}
          aria-labelledby="ai-privacy-label"
          aria-describedby="ai-privacy-state"
          aria-busy={isSaving}
          onClick={toggle}
          data-testid="ai-privacy-switch"
          className="focus-ring -mr-1 flex h-11 w-14 shrink-0 items-center justify-center rounded-full"
        >
          <span
            aria-hidden="true"
            className={`flex h-7 w-12 items-center rounded-full border-2 px-0.5 transition-colors duration-150 ${
              isOn ? 'border-primary bg-primary' : 'border-input bg-secondary'
            } ${isSaving ? 'opacity-60' : ''}`}
          >
            <span
              className={`h-5 w-5 rounded-full transition-transform duration-150 ${
                isOn ? 'translate-x-[18px] bg-white' : 'bg-muted-foreground'
              }`}
            />
          </span>
        </button>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Your result does not need these details.{' '}
        <Link href="/privacy#ai" className="text-link focus-ring inline-flex min-h-[44px] items-center">
          How this works
        </Link>
      </p>
      {failed && (
        <Notice tone="error" role="alert" className="mt-3">
          We could not save your choice, so nothing has changed. Please try again.
        </Notice>
      )}
    </div>
  );
}
