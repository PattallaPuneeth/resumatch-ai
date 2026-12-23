/**
 * Auth validation and security utilities (Phase 8A)
 */

export interface PolicyCheckResult {
  valid: boolean;
  error?: string;
}

/**
 * Validates username against policy:
 * - 3 to 32 characters
 * - Alphanumeric, underscores, dashes, periods
 */
export function validateUsername(username: string): PolicyCheckResult {
  if (!username || typeof username !== 'string') {
    return { valid: false, error: 'Username is required' };
  }
  const trimmed = username.trim();
  if (trimmed.length < 3 || trimmed.length > 32) {
    return { valid: false, error: 'Username must be between 3 and 32 characters' };
  }
  if (!/^[a-zA-Z0-9_.-]+$/.test(trimmed)) {
    return {
      valid: false,
      error: 'Username can only contain letters, numbers, underscores, dashes, and periods',
    };
  }
  return { valid: true };
}

/**
 * Validates password against policy:
 * - 12 to 128 characters
 * - Must not contain username
 */
export function validatePassword(password: string, username?: string): PolicyCheckResult {
  if (!password || typeof password !== 'string') {
    return { valid: false, error: 'Password is required' };
  }
  if (password.length < 12 || password.length > 128) {
    return { valid: false, error: 'Password must be between 12 and 128 characters' };
  }
  if (username && username.trim().length >= 3) {
    if (password.toLowerCase().includes(username.trim().toLowerCase())) {
      return { valid: false, error: 'Password must not contain the username' };
    }
  }
  return { valid: true };
}

/**
 * Open-redirect defense:
 * Ensures redirect URL is a relative same-origin path:
 * - Must start with a single '/'
 * - Must NOT start with '//' (protocol-relative URL)
 * - Must NOT start with '/\\'
 * - Must NOT contain protocol schemes ('http:', 'https:', 'javascript:', 'data:')
 */
export function sanitizeNextRedirect(rawNext: string | null | undefined, fallback = '/dashboard'): string {
  if (!rawNext || typeof rawNext !== 'string') {
    return fallback;
  }
  const trimmed = rawNext.trim();

  // Reject empty or non-relative paths
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return fallback;
  }

  // Reject control characters and backslashes anywhere. Browsers drop tabs and
  // newlines from URLs and read "\\" as "/", so "/\t/evil.com" or "/\n/evil.com"
  // would otherwise become the protocol-relative "//evil.com".
  if (/[\u0000-\u001f\u007f\\]/.test(trimmed)) {
    return fallback;
  }

  // Reject paths containing colons before a question mark (e.g. /javascript:alert)
  const pathPart = trimmed.split('?')[0];
  if (pathPart.includes(':')) {
    return fallback;
  }

  // Final check: resolved against a placeholder origin, the target must stay on it.
  const base = 'https://same-origin.invalid';
  try {
    if (new URL(trimmed, base).origin !== base) {
      return fallback;
    }
  } catch {
    return fallback;
  }

  return trimmed;
}

/**
 * Where to go after login or sign-up. The remembered page may belong to the account that just logged out
 * on this device, so an admin page is only for the admin, and the admin has no user pages.
 */
export function pageAfterLogin(rawNext: string | null | undefined, role?: string): string {
  const isAdmin = role === 'ADMIN';
  const home = isAdmin ? '/admin' : '/dashboard';
  const next = sanitizeNextRedirect(rawNext, home);
  return /^\/admin(?=[/?#]|$)/.test(next) === isAdmin ? next : home;
}
