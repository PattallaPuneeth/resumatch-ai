import { createHash, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';

/**
 * Constant-time check of the X-Internal-Token header against INTERNAL_API_TOKEN.
 * Both sides are hashed first so the comparison never leaks the token length,
 * and a repeated header (string[]) or an empty value is always rejected.
 */
export function isValidInternalToken(header: string | string[] | undefined): boolean {
  const expected = env.INTERNAL_API_TOKEN;
  if (typeof header !== 'string' || header.length === 0 || !expected) {
    return false;
  }
  const given = createHash('sha256').update(header, 'utf8').digest();
  const wanted = createHash('sha256').update(expected, 'utf8').digest();
  return timingSafeEqual(given, wanted);
}
