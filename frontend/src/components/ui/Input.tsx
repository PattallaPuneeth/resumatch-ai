'use client';

import React, { forwardRef, useId } from 'react';

interface FieldText {
  label?: React.ReactNode;
  error?: string;
  hint?: React.ReactNode;
}

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement>, FieldText {}
export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement>, FieldText {}

function useField(id: string | undefined, { error, hint }: FieldText) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  return {
    fieldId,
    describedBy: error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined,
    className: error ? 'field min-h-[44px] !border-destructive' : 'field min-h-[44px]',
  };
}

function FieldFrame({ fieldId, label, error, hint, children }: FieldText & { fieldId: string; children: React.ReactNode }) {
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={fieldId} className="field-label">
          {label}
        </label>
      )}
      {children}
      {hint && !error && (
        <div id={`${fieldId}-hint`} className="mt-1.5 text-sm text-muted-foreground">
          {hint}
        </div>
      )}
      {error && (
        <p id={`${fieldId}-error`} role="alert" className="mt-1.5 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, id, className = '', ...props }, ref) => {
    const field = useField(id, { error, hint });
    return (
      <FieldFrame fieldId={field.fieldId} label={label} error={error} hint={hint}>
        <input
          ref={ref}
          id={field.fieldId}
          aria-invalid={!!error}
          aria-describedby={field.describedBy}
          className={`${field.className} ${className}`}
          {...props}
        />
      </FieldFrame>
    );
  }
);
Input.displayName = 'Input';

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, hint, id, className = '', ...props }, ref) => {
    const field = useField(id, { error, hint });
    return (
      <FieldFrame fieldId={field.fieldId} label={label} error={error} hint={hint}>
        <textarea
          ref={ref}
          id={field.fieldId}
          aria-invalid={!!error}
          aria-describedby={field.describedBy}
          className={`${field.className} ${className}`}
          {...props}
        />
      </FieldFrame>
    );
  }
);
Textarea.displayName = 'Textarea';
