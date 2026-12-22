'use client';

import React from 'react';
import { Check } from 'lucide-react';

export interface Step {
  id: string;
  name: string;
  description?: string;
  status: 'complete' | 'current' | 'upcoming';
}

interface StepIndicatorProps {
  steps: Step[];
  className?: string;
}

export function StepIndicator({ steps, className = '' }: StepIndicatorProps) {
  return (
    <nav aria-label="Progress" className={`w-full ${className}`}>
      <ol className="flex w-full gap-2">
        {steps.map((step) => (
          <li
            key={step.id}
            aria-current={step.status === 'current' ? 'step' : undefined}
            className={`flex-1 border-t-4 pt-2 text-sm transition-colors duration-300 ${
              step.status === 'upcoming'
                ? 'border-muted text-muted-foreground'
                : step.status === 'current'
                  ? 'border-agree font-bold'
                  : 'border-primary font-medium'
            }`}
          >
            <span className="inline-flex items-center gap-1">
              {step.name}
              {step.status === 'complete' && <Check className="h-4 w-4 text-primary" strokeWidth={3} aria-label="done" />}
            </span>
          </li>
        ))}
      </ol>
    </nav>
  );
}
