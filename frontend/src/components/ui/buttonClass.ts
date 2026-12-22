// No 'use client' here: server components style their links with this too
export type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type Size = 'sm' | 'md' | 'lg';

const BASE =
  'focus-ring inline-flex whitespace-nowrap items-center justify-center rounded-lg font-semibold transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 select-none min-h-[44px] min-w-[44px] motion-reduce:transition-none motion-reduce:active:scale-100';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-primary text-white hover:bg-primary-hover',
  secondary: 'border border-input bg-card text-foreground hover:border-foreground hover:bg-secondary active:bg-secondary',
  ghost: 'text-foreground hover:bg-secondary active:bg-muted',
  danger: 'bg-destructive text-white hover:bg-[hsl(6_74%_32%)] focus-visible:outline-destructive',
};

const SIZES: Record<Size, string> = {
  sm: 'gap-1.5 px-3 py-2 text-sm',
  md: 'gap-2 px-4 py-2.5 text-[0.9375rem]',
  lg: 'gap-2.5 px-6 py-3 text-base min-h-[52px]',
};

/** The button look for links, so a link never has to wrap a button. */
export function buttonClass(variant: Variant = 'primary', size: Size = 'md', extra = '') {
  return `${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${extra}`;
}
