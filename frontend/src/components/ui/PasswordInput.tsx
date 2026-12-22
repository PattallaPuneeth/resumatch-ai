'use client';

import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input, type InputProps } from './Input';

/** A password field you can check before sending: typing blind on a phone is where sign-ins fail. */
export function PasswordInput({ label, hint, id, ...props }: Omit<InputProps, 'type'> & { id: string }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <div className="relative">
        <Input
          {...props}
          id={id}
          type={visible ? 'text' : 'password'}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="pr-12"
          aria-describedby={hint ? `${id}-note` : undefined}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide characters' : 'Show characters'}
          aria-pressed={visible}
          className="focus-ring absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      {hint && (
        <p id={`${id}-note`} className="mt-1.5 text-sm text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}
