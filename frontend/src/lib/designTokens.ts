/**
 * ResuMatch AI Design System Tokens
 * Strictly adhering to WCAG 2.1 AA (4.5:1 for normal text, 3:1 for UI components).
 */

export interface ColorToken {
  name: string;
  hex: string;
  description: string;
}

export const designTokens = {
  colors: {
    // Surfaces
    surfaceBase: '#ffffff',
    surfaceSubtle: '#f4f8f6',
    surfaceMuted: '#edf3f0',
    surfaceDark: '#112d21',
    surfaceElevated: '#ffffff',

    // Inks / Text
    inkPrimary: '#11221c',
    inkSecondary: '#384d44',
    inkMuted: '#4e5f58',
    inkOnDark: '#f4f8f6',

    // Brand Accent (Deep Green)
    brandText: '#0a5c38',
    brandUi: '#0a5c38',
    brandBg: '#e3f5d6',
    brandBorder: '#99d66b',

    // Semantic - Danger / Error / Deletion
    dangerText: '#7c1d13',
    dangerUi: '#b12a1b',
    dangerBg: '#ffebe8',
    dangerBorder: '#f7c2ba',

    // Semantic - Warning
    warningText: '#7a3405',
    warningUi: '#c45d08',
    warningBg: '#ffefd6',
    warningBorder: '#f9cb86',

    // Semantic - Info / Neutral
    infoText: '#0b4765',
    infoBg: '#e0f6ff',
    infoBorder: '#9ee4ff',

    // Borders & Dividers
    borderSubtle: '#d7e0db',
    borderUi: '#6c7f77',
    borderDark: '#3d5c50',

    // Focus Ring
    focusRing: '#0a5c38',
  },

  typography: {
    fontFamily: {
      sans: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
      mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
    },
    scale: {
      xs: '0.75rem',    // 12px
      sm: '0.875rem',   // 14px
      base: '1rem',      // 16px
      lg: '1.125rem',   // 18px
      xl: '1.25rem',    // 20px
      '2xl': '1.5rem',  // 24px
      '3xl': '1.875rem',// 30px
      '4xl': '2.25rem', // 36px
    },
    lineHeights: {
      tight: '1.2',
      normal: '1.5',
      relaxed: '1.625',
    },
  },

  radii: {
    sm: '0.25rem',  // 4px
    md: '0.375rem', // 6px
    lg: '0.5rem',   // 8px
    xl: '0.75rem',  // 12px
    '2xl': '1rem',  // 16px
    full: '9999px',
  },

  shadows: {
    subtle: '0 1px 3px 0 rgb(0 0 0 / 0.05), 0 1px 2px -1px rgb(0 0 0 / 0.05)',
    card: '0 4px 6px -1px rgb(0 0 0 / 0.05), 0 2px 4px -2px rgb(0 0 0 / 0.05)',
    elevated: '0 10px 15px -3px rgb(0 0 0 / 0.08), 0 4px 6px -4px rgb(0 0 0 / 0.04)',
    hover: '0 12px 20px -3px rgb(0 0 0 / 0.1), 0 4px 6px -2px rgb(0 0 0 / 0.05)',
  },

  motion: {
    durations: {
      instant: '0ms',
      fast: '120ms',
      normal: '200ms',
      smooth: '320ms',
      slow: '500ms',
    },
    easings: {
      standard: 'cubic-bezier(0.16, 1, 0.3, 1)', // Smooth easeOutCubic/Quart
      anticipate: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      gentle: 'cubic-bezier(0.25, 1, 0.5, 1)',
    },
  },
} as const;

/**
 * Calculates relative luminance for an sRGB hex code per WCAG 2.1 specs.
 */
export function getRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16) / 255;
  const g = parseInt(clean.substring(2, 4), 16) / 255;
  const b = parseInt(clean.substring(4, 6), 16) / 255;

  const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

  const R = toLinear(r);
  const G = toLinear(g);
  const B = toLinear(b);

  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

/**
 * Calculates contrast ratio between two hex colors per WCAG 2.1 specs.
 */
export function getContrastRatio(hex1: string, hex2: string): number {
  const L1 = getRelativeLuminance(hex1);
  const L2 = getRelativeLuminance(hex2);

  const lighter = Math.max(L1, L2);
  const darker = Math.min(L1, L2);

  const ratio = (lighter + 0.05) / (darker + 0.05);
  return Number(ratio.toFixed(2));
}

export const tokens = designTokens;
