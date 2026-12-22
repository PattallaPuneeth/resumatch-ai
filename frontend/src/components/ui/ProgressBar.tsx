'use client';

import React from 'react';

export interface ProgressBarProps {
  value: number;
  max?: number;
  /** Always the accessible name; also shown above the bar unless hideLabel is set */
  label?: string;
  hideLabel?: boolean;
  className?: string;
  variant?: 'brand' | 'warning' | 'danger';
}

const FILL = { brand: 'bg-primary', warning: 'bg-highlight-strong', danger: 'bg-destructive' };

export function ProgressBar({ value, max = 100, label, hideLabel = false, className = '', variant = 'brand' }: ProgressBarProps) {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));
  return (
    <div className={`w-full ${className}`}>
      {label && !hideLabel && (
        <div className="mb-1.5 flex justify-between text-sm font-medium">
          <span>{label}</span>
          <span>{Math.round(percentage)}%</span>
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-label={label || 'Progress'}
        className="h-2 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className={`h-full origin-left rounded-full transition-transform duration-500 ease-out motion-reduce:transition-none ${FILL[variant]}`}
          style={{ transform: `scaleX(${percentage / 100})` }}
        />
      </div>
    </div>
  );
}
